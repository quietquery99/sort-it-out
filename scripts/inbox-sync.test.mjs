import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import api from './inbox-sync.cjs'

const team=[{name:'Example',email:'example@example.org',role:'owner'}]
const privateAccess=[{type:'user',emailAddress:team[0].email,role:'owner'}]
test('Public, unexpected and lost Google grants stop inbox transfers',()=>{
  api.verifyAccess(privateAccess,team)
  for(const list of [[],[...privateAccess,{type:'anyone',role:'reader'}],[{...privateAccess[0],emailAddress:'other@example.org'}]])
    assert.throws(()=>api.verifyAccess(list,team))
})
test('User input stays plain text and cannot define a reply address or a formula',()=>{
  const row=api.encode({id:20,status:'pending',name:'=1+1',details:'Reply to · other@example.org',reply_email:'a+b@example.org'})
  assert.deepEqual(row.values[4],{userEnteredValue:{stringValue:'=1+1'}})
  assert.equal(row.values[7].textFormatRuns[0].format.link.uri,'mailto:a%2Bb@example.org?subject=Sort%20It%20SI-000020')
})
test('Unknown, duplicate tickets and bad statuses are rejected before any database write',()=>{
  const data=[{id:51,status:'pending'}], line=['SI-000051','New','Unassigned']
  for(const grid of [[line,line],[['SI-000052','New']],[['SI-000051','Fake']],[['SI-000051','Closed','Other']]])
    assert.throws(()=>api.plan(data,grid,team))
})
test('Migration retains pending rows. Repeated sync, sorting and reassignment preserve notes and submission content',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec("CREATE TABLE submissions(id INTEGER PRIMARY KEY, status TEXT, details TEXT); INSERT INTO submissions VALUES(1,'pending','original'),(2,'pending','second')")
  db.exec(readFileSync('scripts/inbox-migration.sql','utf8'))
  const grid=[[],[],api.columns],meta={sheetId:5,gridProperties:{rowCount:20}}
  const apply=()=>api.sync({
    access:()=>api.verifyAccess(privateAccess,team),
    sql:(sql,p)=>db.prepare(sql).all(...p),
    read:range=>{
      const [,a,r,b,s]=range.match(/^([A-Z])(\d+):([A-Z])(\d+)$/)
      return {meta,rows:grid.slice(+r-1,+s).map(v=>v.slice(a.charCodeAt(0)-65,b.charCodeAt(0)-64))}
    },
    write:requests=>{
      const {start,rows}=requests[0].updateCells
      assert.equal(start.rowIndex,grid.length)
      grid.push(...rows.map(r=>r.values.map(c=>c.userEnteredValue.stringValue)))
    }
  },{sheetId:5,team})
  assert.equal((await apply()).added,2)
  assert.equal((await apply()).added,0)
  ;[grid[3],grid[4]]=[grid[4],grid[3]]
  grid[3][1]='Resolved'
  grid[3][2]='Example'
  grid[3][6]="Confirmed today's schedule"
  db.exec("INSERT INTO submissions(id,status) VALUES(3,'pending')")
  const count=await apply()
  assert.equal(count.added,1)
  assert.equal(count.updated,1)
  assert.equal((await apply()).updated,0)
  const row=db.prepare('SELECT * FROM submissions WHERE id=2').get()
  assert.deepEqual([row.status,row.assignee,row.review_note,row.details],['resolved','Example',grid[3][6],'second'])
  assert.equal(db.prepare('SELECT status FROM submissions WHERE id=1').get().status,'pending')
})
