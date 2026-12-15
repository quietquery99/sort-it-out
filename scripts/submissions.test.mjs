import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { submissions } from '../worker/submissions.js'

const post = (data, DB) => submissions(new Request('https://local.test/api/submissions', {
  method: 'POST', body: JSON.stringify(data)
}), { DB })

test('Suggestions and corrections are queued separately with the original place or occurrence', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url),'utf8'))
  const DB = { prepare: sql => ({bind: (...args) => ({run: () => {
    const result = db.prepare(sql).run(...args)
    return {success:true, meta: {changes:result.changes,last_row_id:result.lastInsertRowid}}
  }})}) }
  const messages = [
    {kind:'New drop-off location', name:'Example', address:'Brooklyn', details:'Walk-in visits'},
    {kind:'Place correction', name:'Example', address:'Brooklyn', ref:'branch-21', details:'Closed'},
    {kind:'New event', name:'Swap', address:'Online', day:'2027-03-05', time:'10:00', source:'https://example.org'},
    {kind:'Event correction', name:'Swap', day:'2027-03-05', ref:'swap-05', details:'Cancelled'},
    {kind:'Website issue', name:'Map', details:'Incorrect link'},
    {kind:'Contact the team', name:'Question', details:'Can we partner?', email:'contact@example.org'}
  ]
  for (const [i,data] of messages.entries()) assert.deepEqual(await (await post(data, DB)).json(), {ok:true,stored:true,ticket:'SI-00000'+(i+1)})
  const rows = db.prepare('SELECT * FROM submissions ORDER BY id').all()
  assert.deepEqual(rows.map(r => r.kind),messages.map(r => r.kind))
  assert.ok(rows.every(r => r.status==='pending'))
  assert.equal(rows[5].reply_email, messages[5].email)
  assert.ok(!rows[5].details.includes(messages[5].email))
  for (const [i,row] of rows.entries()) for (const v of ['ref','day','time','source','details'])
    if (messages[i][v]) assert.ok(row.details.includes(messages[i][v]),v)
})

test('Drafts for NYC311, spam, invalid dates and incomplete corrections never reach the queue', async () => {
  for (const data of [{kind:'NYC311'}, {kind:'Website issue', website:'spam'}, {kind:'Event correction', details:'  '},
    {kind:'New event', address:'Online', day:'2027-02-30'}, {kind:'New event', address:'Online'},
    {kind:'Place correction',source:'file:///local.txt'}, {kind:'Contact the team',email:'invalid'},
    {kind:'New drop-off location',address:'  '}, {kind:'Website issue',name:'   '}]) {
    const res = await post({name:'Test', details:'Example', ...data})
    assert.equal(res.status,400,JSON.stringify(data))
  }
})

test('Unavailable storage, SQL errors and zero inserts cannot produce a success message', async () => {
  for (const db of [undefined, {prepare(){throw Error('offline')}}, {prepare:()=>({bind:()=>({run:()=>({success:true,meta:{changes:0}})})})}]) {
    const res = await post({kind:'Contact the team', name:'Question', details:'Test'},db)
    assert.equal(res.status,503)
    assert.ok(!(await res.json()).stored)
  }
})
