// npm run waste [-- monthly.json requests.json]. Keep the district snapshot atomic.
import { readFile, writeFile } from 'node:fs/promises'

const DATASET = 'ebb7-mvp5'
const PREFIX = { 1: 'MN', 2: 'BX', 3: 'BK', 4: 'QN', 5: 'SI' }

// DSNY supplies hundredths of a ton. Sum those integers before converting back to tons.
const hundredths = value => Math.round(Number(value || 0) * 100)

async function fetchRows() {
  const headers = process.env.SOCRATA_APP_TOKEN ? { 'X-App-Token': process.env.SOCRATA_APP_TOKEN } : {}
  // The newest ~2 years of NYC is plenty to find each district's latest month.
  const query = new URLSearchParams({ $order: 'month DESC', $limit: 1800 })
  const res = await fetch(`https://data.cityofnewyork.us/resource/${DATASET}.json?${query}`, { headers })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// One row -> { code: 'BK01', month: '2026-10', refuse, paper, mgp, organics, total }, or null.
function convert(row) {
  const cd = parseInt(row.communitydistrict, 10)
  const m = String(row.month ?? '').match(/(\d{4})\D+(\d{1,2})/)
  if (!cd || !m || !PREFIX[row.borough_id]) return null
  const refuse = hundredths(row.refusetonscollected), paper = hundredths(row.papertonscollected), mgp = hundredths(row.mgptonscollected)
  const organics = ['resorganicstons','schoolorganictons','otherorganicstons','leavesorganictons','xmastreetons']
    .reduce((sum, k) => sum + hundredths(row[k]), 0)
  if (![refuse,paper,mgp,organics].every(Number.isSafeInteger)) throw Error('Invalid DSNY tonnage')
  return {
    code: `${PREFIX[row.borough_id]}${String(cd).padStart(2, '0')}`, month: `${m[1]}-${m[2].padStart(2, '0')}`,
    refuse: refuse / 100, paper: paper / 100, mgp: mgp / 100, organics: organics / 100,
    total: (refuse + paper + mgp + organics) / 100,
  }
}

const source = 'DSNY Monthly Tonnage, NYC Open Data'
let rows
try {
  rows = process.argv[2] ? JSON.parse(await readFile(process.argv[2], 'utf8')) : await fetchRows()
} catch (e) {
  console.error(`\nStopped: couldn't read ${source}. ${e.message}\nNothing was changed.`)
  process.exit(1)
}

// Keep each district's most recent month, plus its last 24 months of totals, oldest first.
const MONTHS = 24
const districts = {}, byMonth = {}
for (const row of rows) {
  const r = convert(row)
  if (!r) continue
  const { code, ...rest } = r
  if (!districts[code] || rest.month > districts[code].month) districts[code] = rest
  ;(byMonth[code] ??= {})[rest.month] = rest
}
for (const [code, d] of Object.entries(districts)) {
  d.history = Object.entries(byMonth[code]).sort(([a], [b]) => a.localeCompare(b)).slice(-MONTHS)
    .map(([, row]) => ({ ...row }))
}
if (Object.keys(districts).length !== 59 || Object.values(districts).some(d => d.history.length !== MONTHS)) {
  console.error(`\nStopped: ${source} needs 24 months for all 59 districts. Nothing was changed.`)
  process.exit(1)
}

const month = Object.values(districts)[0].month
const offset = n => {
  const date = new Date(month + '-01T00:00:00Z')
  date.setUTCMonth(date.getUTCMonth() + n)
  return date.toISOString().slice(0, 7)
}
for (const d of Object.values(districts)) {
  if (!d.history.every((h,i) => h.month === offset(i - 23))) throw Error('Missing or misaligned DSNY month')
  d.requests = {}
}
const start = offset(-11), end = offset(1)
const params = new URLSearchParams({
  $select:'community_board,complaint_type,count(distinct unique_key) as n',
  $where: `created_date >= '${start}-01T00:00:00' and created_date < '${end}-01T00:00:00' and agency='DSNY'`,
  $group:'community_board,complaint_type', $limit:12000,
})
const requests = process.argv[3] ? JSON.parse(await readFile(process.argv[3], 'utf8'))
  : await (await fetch('https://data.cityofnewyork.us/resource/erm2-nwe9.json?' + params)).json()
const boroughs = {MANHATTAN:'MN', BRONX:'BX', BROOKLYN:'BK', QUEENS:'QN', 'STATEN ISLAND':'SI'}
let unassigned = 0
for (const row of requests) {
  const [,id,b] = /^(\d\d) (.+)$/.exec(row.community_board) || []
  const d = districts[boroughs[b] + id]
  if (d && Number(row.n) > 0) d.requests[row.complaint_type] = Number(row.n)
  else unassigned += Number(row.n)
}
if (Object.values(districts).some(d => !Object.keys(d.requests).length)) throw Error('Incomplete 311 data')
const sorted = Object.fromEntries(Object.entries(districts).sort(([a], [b]) => a.localeCompare(b)))
const updated = new Date().toISOString().slice(0, 10)
await writeFile('src/data/waste.generated.json', JSON.stringify({ source, updated, start, unassigned, districts: sorted }) + '\n')
const latest = Object.values(sorted).map(d => d.month).sort().at(-1)
console.log(`${source}: ${Object.keys(sorted).length} NYC districts, latest month ${latest}`)
console.log('Wrote src/data/waste.generated.json')
