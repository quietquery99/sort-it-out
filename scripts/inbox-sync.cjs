// Runs only in an authorized workspace. Never bundle the team roster or read credentials into the site.
const columns = ['Ticket','Status','Assigned to','Type','Subject','Message','Team notes','Reply email','Location','Received · NY']
const states = { pending:'New', in_progress:'In progress', waiting:'Waiting', resolved:'Resolved', closed:'Closed' }
const ticket = id => 'SI-' + String(id).padStart(6,'0')
const check = (ok, reason) => { if (!ok) throw Error(reason) }

function verifyAccess(permissions, team) {
  check(team.length && permissions?.length === team.length && team.every(person =>
    permissions.some(p => p.type === 'user' && p.role === person.role && p.emailAddress === person.email)),
  'Inbox access changed. Verify the private team before syncing.')
}

function plan(records, cells, team) {
  const byId = new Map(records.map(row => [ticket(row.id),row]))
  const changes = []
  let end = 3
  for (const [i, values] of cells.entries()) {
    if (values.every(v => !v)) continue
    end = i + 4
    const [key, label, owner,,,, note = ''] = values
    const row = byId.get(key)
    check(row, 'Unknown or duplicate ticket at row ' + end)
    byId.delete(key)
    const status = Object.keys(states).find(k => states[k] === label)
    const assignee = owner === 'Unassigned' ? '' : owner
    check(status && (!assignee || team.some(t => t.name === assignee)) && note.length <= 4000, 'Invalid team fields at row ' + end)
    if (row.status !== status || (row.assignee || '') !== assignee || (row.review_note || '') !== note)
      changes.push([status,assignee,note,String(row.id)])
  }
  return {changes, missing:[...byId.values()], end}
}

// Values from visitors are always literal text, including strings beginning with "=".
function encode(row) {
  check(states[row.status], 'Unknown database status')
  const values = [ticket(row.id), states[row.status], row.assignee || 'Unassigned', row.kind, row.name,
    row.details, row.review_note, row.reply_email, row.address, row.received]
  return {values: values.map((s,i) => {
    const cell = {userEnteredValue:{stringValue:s || ''}}
    if (i === 7 && s && /^[a-z0-9._+%-]+@[a-z0-9.-]+$/i.test(s)) {
      cell.textFormatRuns = [{startIndex:0,format:{link:{uri:'mailto:'+encodeURIComponent(s).replace('%40','@')+'?subject=Sort%20It%20'+ticket(row.id)}}}]
    }
    return cell
  })}
}

const updateSql = "UPDATE submissions SET status=?,assignee=NULLIF(?,''),review_note=NULLIF(?,''),reviewed_at=datetime('now') WHERE id=? RETURNING id"
async function sync({read, write, sql, access}, {team, sheetId}) {
  await access()
  const records = []
  for (;;) {
    const page = await sql("SELECT id,status,assignee,review_note FROM submissions WHERE id > ? ORDER BY id LIMIT 250",
      [String(records.at(-1)?.id || 0)])
    records.push(...page)
    if (page.length < 250) break
  }
  const sheet = await read('A3:J3')
  check(sheet.meta.sheetId === sheetId && columns.every((c,i) => sheet.rows[0]?.[i] === c), 'Check inbox tab and headers')
  const height = sheet.meta.gridProperties.rowCount
  const rows = []
  for (let i=4; i<=height; i+=250) {
    const last = Math.min(i+249,height)
    const block = await read('A'+i+':C'+last)
    const notes = await read('G'+i+':G'+last)
    check(block.meta.sheetId===sheetId && notes.meta.sheetId===sheetId,'Unexpected inbox tab')
    for (let j=0;j<=last-i;j++) {
      const line = block.rows[j] || []
      line[6] = notes.rows[j]?.[0] || ''
      rows.push(line)
    }
  }
  const {changes,missing,end} = plan(records,rows,team)
  const room = height - end
  check(missing.length <= room, 'Extend Feedback Inbox rows before syncing')
  for (let i=0;i<missing.length;i+=40) {
    const ids = missing.slice(i,i+40).map(r=>String(r.id))
    const data = await sql('SELECT * FROM submissions WHERE id IN (' + ids.map(()=>'?').join(',') + ') ORDER BY id',ids)
    check(data.length === ids.length,'Submission set changed')
    const start = end+i+1, last=start+ids.length-1
    const target = 'A'+start+':J'+last
    const prior = await read(target)
    check(prior.meta.sheetId===sheetId && prior.rows.every(v=>v.every(x=>!x)), 'Inbox moved, retry sync')
    await access()
    await write([{updateCells:{start:{sheetId,rowIndex:start-1,columnIndex:0},rows:data.map(encode),
      fields:'userEnteredValue,textFormatRuns'}},
      {autoResizeDimensions:{dimensions:{sheetId,dimension:'ROWS',startIndex:start-1,endIndex:last}}}])
    const saved = await read(target)
    check(data.every((r,j)=>saved.rows[j]?.[0]===ticket(r.id)), 'Verify appended tickets')
  }
  if (changes.length) {
    const checkRows = await read('A4:C'+end)
    check(checkRows.meta.sheetId===sheetId && rows.slice(0,end-3).every((r,i)=>
      [0,1,2].every(j=>(checkRows.rows[i]?.[j]||'')===(r[j]||''))), 'The sheet changed during sync, retry')
  }
  for (const args of changes) {
    const saved = await sql(updateSql,args)
    check(String(saved[0]?.id)===args[3],'Review update failed')
  }
  return {total:records.length,added:missing.length,updated:changes.length,remaining:room-missing.length}
}

async function run(tools, config) {
  const {spreadsheetId, databaseId, team} = config
  const drive = async (action,args) => {
    const r = await tools['mcp__codex_apps__google_drive_'+action](args)
    check(!r.isError && r.structuredContent, 'Google connector failed at '+action)
    return r.structuredContent
  }
  const sql = async (statement, params) => {
    check(/^[0-9a-f-]{36}$/.test(databaseId),'Invalid database')
    const body = JSON.stringify({sql:statement,params})
    const r = await tools.mcp__cloudflare__execute({truncate:false, code:
      'async () => (await cloudflare.request({method:"POST",path:"/accounts/"+accountId+"/d1/database/'+databaseId+'/query",body:'+body+'})).result[0].results'})
    check(!r.isError,'Cloudflare query failed')
    const records = JSON.parse(r.content[0].text)
    // D1 UTC timestamps are displayed in New York local time, including DST.
    for (const row of records) if (row.created_at) {
      row.received = new Date(row.created_at.replace(' ','T')+'Z').toLocaleString('en-US',{
        timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})
    }
    return records
  }
  const read = async range => {
    const res = await drive('get_spreadsheet_cells',{spreadsheet_id:spreadsheetId,
      ranges:["'Feedback Inbox'!"+range], cell_fields:'userEnteredValue,formattedValue,dataValidation,chipRuns'})
    const sheet=res.sheets[0]
    const rows=(sheet.data[0].rowData || []).map(r=>(r.values||[]).map(v=>{
      check(!v.userEnteredValue?.formulaValue,'Remove formulas from ticket data')
      return v.userEnteredValue?.stringValue ?? v.formattedValue ?? ''
    }))
    return {meta:sheet.properties,rows}
  }
  const access = async () => {
    const file=await drive('get_file_metadata',{fileId:spreadsheetId,
      fields:'id,permissions(type,role,emailAddress)',includePermissionsForView:'published'})
    verifyAccess(file.permissions,team)
  }
  const write = requests => drive('batch_update_spreadsheet',{spreadsheet_id:spreadsheetId,requests})
  return sync({read,write,sql,access},config)
}
module.exports = {sync,run,plan,encode,verifyAccess,columns,updateSql}
