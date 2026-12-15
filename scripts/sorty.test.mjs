import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'
import { bestVoice, speechLocale, speechPlayer } from '../src/lib/sortySpeech.js'
import { detectLanguage, prompts } from '../src/lib/sortyLanguage.js'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

let server, worker, search, places, guideItems, guidance, db
before(async () => {
  server = await createServer({ mode: 'guide-preview', server: { middlewareMode: true, hmr: false, ws: false } })
  worker = (await server.ssrLoadModule('/worker/index.js')).default
  search = await server.ssrLoadModule('/src/lib/sortySearch.js')
  places = await server.ssrLoadModule('/src/lib/sortyPlaces.js')
  guideItems = (await server.ssrLoadModule('/src/data/disposal.js')).guideItems
  guidance = (await server.ssrLoadModule('/worker/sorty.js')).guidance
  db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
})
after(() => { db?.close(); return server?.close() })

const DB = {
  prepare(sql) {
    const statement = db.prepare(sql)
    return { bind: (...args) => ({
      first: async () => statement.get(...args),
      run: async () => statement.run(...args),
    }) }
  },
}
const item = name => guideItems.find(i => i.name === name)
const model = '@cf/google/gemma-4-26b-a4b-it'
const reply = content => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 200, completion_tokens: 20 } })
async function post(path, body, run, status = 200) {
  const response = await worker.fetch(new Request('https://test.local/api/' + path, {
    method: 'POST', ...(body instanceof Uint8Array
      ? { headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(body.length) }, body }
      : { body: JSON.stringify(body) }),
  }), { AI: { run }, DB })
  assert.equal(response.status, status)
  return response.json()
}

test('every published guide item can be looked up, with its own rules', () => {
  assert.equal(guideItems.length, 349)
  for (const i of guideItems) {
    assert.deepEqual(search.guideMatches(guideItems, i.name).map(m => m.id), [i.id])
    assert.ok(guidance(i, '', i.name).length > 0, i.name)
  }
})

test('Gemma receives guide context and a follow-up can change the method or item', async () => {
  const calls = []
  const run = async (name, args) => {
    calls.push([name, args.messages, args.chat_template_kwargs])
    return reply('Check the guide.')
  }
  const a = await post('chat', { q: 'Where can I recycle my laptop near 11201?' }, run)
  assert.deepEqual(a.ids, [item('Laptop').id])
  assert.ok(!a.fallback && a.nearby)
  assert.equal(a.method, 'recycle')
  assert.match(calls[0][1][1].content, /Electronics recycling/)
  assert.doesNotMatch(calls[0][1][1].content, /11201/)
  const prev = { previousId: a.ids[0], previousMethod: a.method }
  const b = await post('chat', { ...prev, q: 'Can I donate it?' }, run)
  assert.deepEqual(b.ids, a.ids)
  assert.equal(b.method, 'donate')
  const c = await post('chat', { ...prev, q: 'Is a pizza box compostable?' }, run)
  assert.deepEqual(c.ids, [item('Pizza box').id])
  assert.equal(c.method, 'compost')
  assert.equal(calls.length, 3)
  assert.ok(calls.every(([name, , template]) => name === model && template.enable_thinking === false))
})

test('Chinese follow-ups retain the last item, and replies stay in Chinese', async () => {
  const prev = { language: 'Chinese', previousId: item('Laptop').id }
  const result = await post('chat', { ...prev, q: '有没有附近的回收点？' }, async () => ({ response: '可以送到电子产品回收点。' }))
  assert.deepEqual(result.ids, [prev.previousId])
  assert.ok(result.nearby && !result.fallback)
  for (const answer of [undefined, 'You can bring this to a 回收点']) {
    const bad = await post('chat', { ...prev, q: '笔记本电脑' }, async () => ({ response: answer }))
    assert.ok(bad.fallback)
    assert.deepEqual(bad.ids, [prev.previousId])
    assert.match(bad.answer, /指南/)
  }
})

test('the current question overrides the previous reply and legacy browser language', async () => {
  const laptop = item('Laptop').id
  for (const [q, language, target, answer] of [
    ['我的 laptop 怎么回收？', 'zh', '简体中文', '请送到回收点。'],
    ['¿Dónde puedo reciclar mi laptop?', 'es', 'Spanish', 'Lleva tu portátil a un centro de reciclaje.'],
    ['Can I donate it?', 'en', 'English', 'Check the donation guide.'],
    ['Où puis-je recycler mon laptop ?', 'fr', 'French', 'Vérifiez le guide.'],
    ['Где сдать laptop?', 'ru', 'Russian', 'Откройте справочник.'],
    ['この laptop はどこに持って行く？', 'ja', 'Japanese', 'ガイドをご覧ください。'],
  ]) {
    let system
    const result = await post('chat', { q, previousId: laptop, language: 'English', previousLanguage: 'bn' },
      async (_, args) => { system = args.messages[0].content; return reply(answer) })
    assert.ok(system.includes('Reply only in ' + target))
    assert.equal(result.language, language)
    assert.equal(result.answer, answer)
    assert.deepEqual(result.ids, [laptop])
    if (language === 'es') assert.ok(result.nearby && result.method === 'recycle')
  }
})

test('photo choices, ZIPs and bare guide labels keep the prior language, new languages can be inferred inline', async () => {
  const id = item('Laptop').id
  for (const input of [{ q: 'Laptop', selectedId: id }, { q: '11201', previousId: id }, { q: 'Laptop' }]) {
    const result = await post('chat', { ...input, previousLanguage: 'zh' }, async () => reply('请送到回收点。'))
    assert.equal(result.language, 'zh')
    if (input.q === 'Laptop') {
      assert.equal(result.overview.heading, '请送到回收点。请勿放进普通垃圾桶或路边回收桶。')
      assert.equal(result.overview.rows.length, 8)
    } else assert.equal(result.answer, '请送到回收点。')
  }
  const answer = await post('chat', { q: 'Hoe lever ik mijn laptop in?' }, async () => reply('[nl] Raadpleeg de gids.'))
  assert.equal(answer.language, 'nl')
  assert.equal(answer.overview.heading, 'Raadpleeg de gids.')
  assert.equal(detectLanguage('কোথায় দিতে পারি?'), 'bn')
  assert.equal(detectLanguage('Kote mwen kapab resikle li?'), 'ht')
  assert.equal(detectLanguage('וווּ קען איך עס געבן?'), 'yi')
})

test('ambiguous and unavailable answers use the input language without a language selector', async () => {
  const question = await post('chat', { q: '电池怎么处理？' })
  assert.ok(question.choose)
  assert.equal(question.answer, prompts('zh').choose)
  const unavailable = await post('chat', { q: '¿Dónde puedo reciclar mi laptop?' }, async () => ({}))
  assert.equal(unavailable.answer, prompts('es').unavailable)
  const unknown = await post('chat', { q: 'Bonjour' }, async () => reply('0'))
  assert.equal(unknown.answer, prompts('fr').unknown)
})

test('translated choices retain catalog IDs and reject partial or duplicate translations', async () => {
  const q = '电池怎么处理？'
  const translations = ['充电电池', '锂离子电池', '碱性电池', '纽扣电池', '汽车电池', '电动自行车电池']
  const choices = await post('chat', { q }, async () => reply(JSON.stringify(translations)))
  assert.equal(choices.labels[item('Rechargeable battery').id], '充电电池')
  assert.deepEqual(Object.keys(choices.labels), choices.ids)
  for (const labels of [['仅一项'], translations.map(() => '电池')]) {
    const fallback = await post('chat', { q }, async () => reply(JSON.stringify(labels)))
    assert.equal(fallback.labels, undefined)
    assert.deepEqual(fallback.ids, choices.ids)
  }
})

test('all supported interface languages have a complete set of controls', () => {
  const ui = JSON.parse(readFileSync(new URL('../src/lib/sortyUI.json', import.meta.url), 'utf8'))
  for (const [lang, labels] of Object.entries(ui)) {
    assert.deepEqual(Object.keys(labels), Object.keys(ui.en), lang)
    assert.ok(Object.values(labels).every(v => v.trim()))
    if (lang !== 'en') assert.notEqual(labels.replay, ui.en.replay)
  }
})

test('voice priority, delayed loading, cancellation and replay use each reply language', () => {
  const en = { name: 'Default', lang: 'en-US', default: true }
  const zh = { name: 'Natural', lang: 'zh-CN' }
  const voices = [en, { name: 'Standard', lang: 'zh-CN' }, zh]
  assert.equal(bestVoice(voices, 'zh-CN'), zh)
  assert.equal(bestVoice(voices, 'fr-CA'), undefined)
  assert.equal(speechLocale('es', 'es-MX'), 'es-MX')
  let available = [], canceled = 0
  const spoken = []
  const synth = Object.assign(new EventTarget(), {
    getVoices: () => available, speak: u => spoken.push(u), cancel: () => { canceled++ },
  })
  const player = speechPlayer(synth, class { constructor(text) { this.text = text } }, 'en-US')
  player.play('旧消息', 'zh', assert.fail)
  player.stop()
  player.play('新消息', 'zh', assert.fail)
  available = voices
  synth.dispatchEvent(new Event('voiceschanged'))
  assert.equal(spoken.length, 1)
  assert.equal(spoken[0].voice, zh)
  assert.equal(spoken[0].text, '新消息')
  player.play('Next', 'en', assert.fail)
  assert.equal(canceled, 1)
  assert.equal(spoken[1].voice, en)
  player.stop()
  assert.equal(canceled, 2)
  player.play('Overview\nDonate\nRecycle', 'en', assert.fail)
  spoken.at(-1).onend()
  assert.deepEqual(spoken.slice(-2).map(u => u.text), ['Overview', 'Donate'])
  const stale = spoken.at(-1).onend
  player.stop()
  stale()
  assert.equal(spoken.at(-1).text, 'Donate')
})

test('unclear items require a choice, including a laptop battery rather than a laptop', async () => {
  for (const q of ['coffee cup', 'laptop battery', 'where do batteries go?']) {
    const r = await post('chat', { q })
    assert.ok(r.choose && r.ids.length > 1 && !r.ids.includes(item('Laptop').id))
    const selected = await post('chat', { q, selectedId: r.ids[0] }, async () => reply('Check the guide.'))
    assert.deepEqual(selected.ids, [r.ids[0]])
  }
})

test('nearby results follow the requested method and sort unique public locations by distance', () => {
  const id = item('Laptop').id
  const recycling = places.placeOptions(id, 'recycle')
  const donation = places.placeOptions(id, 'donate')
  assert.ok(recycling.length && donation.length)
  assert.ok(recycling.every(p => !p.site.closed && !p.site.programOnly && !/donat/i.test(p.title)))
  assert.ok(donation.every(p => /donat/i.test(p.title)))
  const { lat, lng } = recycling.at(-1).site
  const nearby = places.nearest([...recycling, ...recycling], [lat, lng])
  assert.equal(new Set(nearby.map(p => p.key)).size, 3)
  assert.equal(nearby[0].miles, 0)
  assert.ok(nearby[1].miles <= nearby[2].miles)
  assert.deepEqual(places.placeOptions(id, 'compost'), [])
  assert.deepEqual(places.placeOptions('invalid', ''), [])
})

test('photos accept only bounded JPEGs and return only catalog candidates', async () => {
  const jpeg = Uint8Array.of(255, 216, 255, 224, 255, 217)
  await post('identify', { url: 'https://test.local' }, null, 415)
  await post('identify', Uint8Array.of(1, 2, 3), null, 400)
  await post('identify', new Uint8Array(600001), null, 413)
  let call
  const result = await post('identify', jpeg, async (name, args) => {
    call = { name, args }
    return reply(String(guideItems.indexOf(item('Laptop')) + 1))
  })
  assert.equal(call.name, model)
  assert.equal(call.args.chat_template_kwargs.enable_thinking, false)
  assert.match(call.args.messages[0].content, new RegExp(guideItems.length + ' '))
  assert.match(call.args.messages[1].content[1].image_url.url, /^data:image\/jpeg;base64,/)
  assert.deepEqual(result, { ids: [item('Laptop').id] })
  for (const s of ['0', String(guideItems.length + 1), '1,999', 'made up']) {
    assert.deepEqual(await post('identify', jpeg, async () => reply(s)), { ids: [] })
  }
})

test('unavailable inference and exhausted daily reservations preserve the guide', async () => {
  const q = 'Is a pizza box compostable?'
  for (const run of [async () => ({}), async () => ({ choices: [{ finish_reason: 'length', message: { content: 'incomplete' } }] }), async () => { throw Error('test outage') }]) {
    const result = await post('chat', { q }, run)
    assert.equal(result.fallback, true)
    assert.deepEqual(result.ids, [item('Pizza box').id])
    assert.match(result.answer, /guide/)
  }
  db.exec('UPDATE sorty_daily SET units = 8000')
  let used = false
  const capped = await post('chat', { q }, () => { used = true })
  assert.ok(!used && capped.fallback)
  assert.deepEqual(capped.ids, [item('Pizza box').id])
  db.exec('DELETE FROM sorty_daily')
})

test('lookup and district briefs retain their existing model', async () => {
  const models = []
  const run = async (name, args) => {
    models.push(name)
    return { response: args.response_format ? { id: 'laptop' } : 'Example answer.' }
  }
  await post('ask', { q: 'my laptop' }, run)
  await post('brief', { language: 'English', districtId: 'bk01' }, run)
  assert.equal(models.length, 2)
  assert.equal(models[0], models[1])
  assert.notEqual(models[0], model)
})

test('a broad question exposes every guide option even if Gemma returns just one', async () => {
  const { guideOptions } = await server.ssrLoadModule('/src/lib/guideOptions.js')
  for (const i of guideItems) {
    const expected = guideOptions(i)
    const result = await post('chat', { q: 'What are my options?', selectedId: i.id }, async () => reply('Overview\nDONATE|Donate|Check first.'))
    assert.deepEqual(result.overview.rows.map(r => r.id), expected.map(r => r.id), i.name)
    assert.deepEqual(result.overview.rows.map(r => r.label), expected.map(r => r.rule?.status === 'prohibited' ? 'Do not use ' + r.label : r.label), i.name)
    assert.ok(result.overview.rows.every(r => r.detail && result.answer.includes(r.label)))
    assert.equal(result.overview.rows.filter(r => r.restricted).length,
      expected.filter(r => r.rule?.status === 'prohibited' || r.donation?.eligibility_display_key === 'not_standard').length)
  }
})

test('old computers get one overview with shared methods and shared repair services', async () => {
  const run = async () => reply('旧电脑不能扔进普通垃圾桶。\nDONATE|捐赠|先清除个人数据。\nINVALID|虚构|不存在。')
  const first = await post('chat', { q: '我的旧电脑怎么处理？' }, run)
  assert.deepEqual(first.ids, [item('Laptop').id, item('Desktop computer').id])
  assert.equal(first.subjectId, 'computers')
  assert.deepEqual(first.overview.rows.map(r => r.label), ['电子产品回收', '捐赠', '厂商回收', 'SAFE 回收活动', '楼宇电子废品收运', 'Apple 设备回收', '维修', 'uBreakiFix 门店回收 (笔记本电脑)'])
  assert.match(first.answer, /清除个人数据/)
  assert.doesNotMatch(first.answer, /虚构/)
  const english = await post('chat', { q: 'What should I do with my old computer?' }, async () => reply('Here are your options.'))
  assert.deepEqual(english.ids, first.ids)
  assert.deepEqual(search.guideMatches(guideItems, 'What should I do with my old PC?').map(i => i.id), first.ids)
  assert.match(english.answer, /Manufacturer take-back/)
  const prev = { previousId: first.subjectId, previousLanguage: 'zh' }
  for (const [q, method] of [['捐赠的具体流程呢？', 'donate'],
    ['我想知道怎么捐赠', 'donate'], ['我想听听捐赠的步骤', 'donate'], ['可以详细说说回收的具体流程吗', 'recycle'],
    ['我想知道回收的具体流程', 'recycle'], ['厂商回收呢？', 'take-back']]) {
    const next = await post('chat', { q, ...prev }, run)
    assert.equal(next.subjectId, first.subjectId)
    assert.equal(next.method, method)
    assert.equal(next.overview, undefined)
  }
  const desktop = await post('chat', { q: '我的台式电脑怎么处理？', ...prev, previousMethod: 'donate' }, run)
  assert.deepEqual(desktop.ids, [item('Desktop computer').id])
  assert.equal(desktop.overview.rows.length, 7)
  assert.match(desktop.answer, /维修/)
  assert.doesNotMatch(desktop.answer, /uBreakiFix 门店回收/)
  const clicked = await post('chat', { q: '捐赠', selectedId: first.subjectId, previousLanguage: 'zh', ruleId: first.overview.rows[1].id },
    async (_, args) => {
      assert.match(args.messages[0].content, /Explain only Donate /)
      assert.doesNotMatch(args.messages[1].content, /Manufacturer take-back/i)
      assert.match(args.messages[1].content, /personal data/)
      return reply('先确认对方接收，再清除个人数据。')
    })
  assert.equal(clicked.method, 'donate')
  assert.equal(clicked.fallback, false)
  assert.equal(clicked.overview, undefined)
})

test('method keys keep shuffled summaries, omissions and unrelated text from moving to another route', async () => {
  const pizza = await post('chat', { q: '我的披萨盒怎么处理？' }, async () => reply(
    '看油污程度。\nCURBSIDE_COMPOSTING|堆肥|很油且没有涂层时。\nPAPER_RECYCLING|纸|轻微污渍。\n3|错误|无效内容。'))
  assert.equal(pizza.overview.rows[0].detail, '轻微污渍。')
  assert.equal(pizza.overview.rows[1].detail, '很油且没有涂层时。')
  assert.doesNotMatch(pizza.answer, /无效内容/)
  const sofa = await post('chat', { q: '我的旧沙发怎么处理？' }, async () => reply(
    '旧沙发。\nBULK_COLLECTION|大件|Big Reuse 只收新沙发。'))
  assert.match(sofa.overview.rows[1].detail, /Big Reuse/)
  assert.match(sofa.overview.rows[2].detail, /回收日/)
  assert.doesNotMatch(sofa.overview.rows[2].detail, /Big Reuse/)
})

test('prohibited options are warnings and rule requests are validated against the selected item', async () => {
  const q = '充电电池怎么处理？'
  const r = await post('chat', { q }, async () => reply('可以厂商回收。'))
  assert.doesNotMatch(r.answer, /厂商回收/)
  assert.deepEqual(r.overview.rows.map(row => row.restricted), [false, false, true, true])
  for (const row of r.overview.rows.slice(2)) {
    assert.match(row.label, /禁止/)
    await post('chat', { q, selectedId: r.ids[0], ruleId: row.id }, null, 400)
  }
  await post('chat', { q, selectedId: item('Laptop').id, ruleId: r.overview.rows[0].id }, null, 400)
})
