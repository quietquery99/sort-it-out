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
    if (args.source_lang) return { translated_text: args.target_lang === 'en' ? 'Where does a laptop go?' : '中文回答' }
    models.push(model)
    return { response: args.response_format ? { id: 'laptop' } : 'Example answer.' }
  }
  const chat = await post('chat', { language: 'Chinese', q: '旧笔记本电脑怎么办？' }, run)
  assert.equal(chat.answer, '中文回答')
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
