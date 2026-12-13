import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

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
  assert.equal(guideItems.length, 348)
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
  assert.match(calls[0][1][1].content, /Electronics Recycling/)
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
  assert.match(call.args.messages[0].content, /348 /)
  assert.match(call.args.messages[1].content[1].image_url.url, /^data:image\/jpeg;base64,/)
  assert.deepEqual(result, { ids: [item('Laptop').id] })
  for (const s of ['0', '349', '1,999', 'made up']) {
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
