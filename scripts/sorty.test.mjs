import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

let server, worker
before(async () => {
  server = await createServer({ mode: 'guide-preview', server: { middlewareMode: true, hmr: false, ws: false } })
  worker = (await server.ssrLoadModule('/worker/index.js')).default
})
after(() => server?.close())

async function post(path, body, run) {
  const response = await worker.fetch(new Request('https://test.local/api/' + path, {
    method: 'POST', body: JSON.stringify(body),
  }), { AI: { run } })
  assert.equal(response.status, 200)
  return response.json()
}

test('Sorty translates questions and answers using the same available model as lookup and district briefs', async () => {
  const models = []
  const run = async (model, args) => {
    if (args.source_lang) return { translated_text: 'Where can I get my laptop?' }
    models.push(model)
    if (args.response_format?.json_schema.properties.answerZh) {
      assert.match(args.messages[1].content, /旧笔记本电脑怎么办/)
      return { response: { answerEn: 'Use a collection site.', answerZh: ': 请送到回收点。' } }
    }
    return { response: args.response_format ? { id: 'laptop' } : 'Example answer.' }
  }
  const chat = await post('chat', { language: 'Chinese', q: '旧笔记本电脑怎么办？' }, run)
  assert.equal(chat.answer, '请送到回收点。')
  assert.equal(chat.answerEn, 'Use a collection site.')
  assert.deepEqual(chat.ids, ['laptop'])
  assert.equal(chat.fallback, false)
  await post('ask', { q: 'my laptop' }, run)
  await post('brief', { language: 'English', districtId: 'bk01' }, run)
  assert.equal(models.length, 3)
  assert.equal(new Set(models).size, 1)
  assert.ok(!models[0].includes('llama-3.1-8b-instruct'))
})

test('empty and failed responses leave a usable guide match and never invent rules', async () => {
  for (const run of [async () => ({}), async () => { throw Error('test outage') }]) {
    const result = await post('chat', { q: 'Is a pizza box compostable?' }, run)
    assert.equal(result.fallback, true)
    assert.deepEqual(result.ids, ['pizza'])
    assert.match(result.answer, /guide/)
  }
})
test('invalid bilingual output gives a Chinese retry message and an item link', async () => {
  for (const answerZh of [undefined, 'You can bring this to a 回收点']) {
    const result = await post('chat', { language: 'Chinese', q: '笔记本电脑' }, async (_, args) =>
      args.source_lang ? { translated_text: 'laptop' } : { response: JSON.stringify({ answerZh, answerEn: 'Incomplete' }) })
    assert.equal(result.fallback, true)
    assert.deepEqual(result.ids, ['laptop'])
    assert.match(result.answer, /指南/)
  }
})
