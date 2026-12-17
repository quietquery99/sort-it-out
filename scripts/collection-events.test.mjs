import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'

let server, zones
before(async () => {
  server = await createServer({ mode: 'guide-preview', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  zones = await server.ssrLoadModule('/src/data/zones.js')
})
after(async () => server.close())

test('collection days cover the five boroughs, with no invented missing or conflicting days', () => {
  const { districts, areas, pickupDays, nextDate, nyToday } = zones
  assert.equal(Object.keys(districts).length, 59)
  assert.equal(zones.boroughs.length, 5)
  const rows = Object.values(areas)
  assert.equal(rows.length, 610)
  assert.equal(new Set(rows.map(r => r.code)).size, 59)
  for (const row of rows) {
    assert.ok(districts[row.code])
    assert.ok(row.trash.length)
    assert.deepEqual(pickupDays(row, 'compost'), row.recycling)
    assert.ok(pickupDays(row, 'bulk').every(day => row.trash.includes(day) && !row.recycling.includes(day)))
    for (const day of [...row.trash, ...row.recycling, ...row.bulk]) assert.ok(day >= 1 && day <= 6)
  }
  assert.equal(rows.filter(r => pickupDays(r, 'bulk').length).length, 585)
  assert.equal(rows.filter(r => pickupDays(r, 'recycling').length).length, 609)
  assert.deepEqual(pickupDays(areas['4043A'], 'compost'), [])
  assert.deepEqual(pickupDays(areas['3061E'], 'bulk'), [])
  assert.equal(nextDate([]), null)
  const sat = nyToday(new Date('2026-12-13T03:00:00Z'))
  assert.equal(sat.getDate(), 12)
  assert.equal(nextDate([3, 1], sat).getDate(), 14)
  assert.equal(nextDate([6], sat).getDate(), 19)
})

test('block boundaries match NYC addresses, respect holes and reject ambiguity', async () => {
  const { decodeAreas, areaAt } = await server.ssrLoadModule('/src/lib/collectionAreas.js')
  const data = JSON.parse(await readFile('src/data/collection-boundaries.generated.json', 'utf8'))
  assert.deepEqual(Object.keys(data), Object.keys(zones.areas))
  const polygons = decodeAreas(data)
  assert.equal(areaAt(polygons, [40.7484, -73.9857]), '1051A')
  assert.equal(areaAt(polygons, [40.675529, -73.949746]), '3082A')
  assert.equal(areaAt(polygons, [41, -75]), null)
  const box = (min, max) => [[min,min], [min,max], [max,max], [max,min], [min,min]]
  const p = { west: 0, east: 4, south: 0, north: 4, id: 'A', rings: [box(0,4), box(1,3)] }
  assert.equal(areaAt([p], [2,2]), null)
  assert.equal(areaAt([p, { ...p, id: 'B' }], [0.5,0.5]), null)
})

test('only eligible guide rules show schedules, real appointments are retained', async () => {
  const { guideItems } = await server.ssrLoadModule('/src/data/disposal.js')
  const { optionLinks } = await server.ssrLoadModule('/src/lib/guideOptions.js')
  let appointments = 0
  for (const rule of guideItems.flatMap(i => i.rules)) {
    const links = JSON.stringify(optionLinks({ rule }))
    assert.doesNotMatch(links, /Check Collection Schedule/)
    const streams = zones.ruleStreams(rule)
    if (rule.status === 'prohibited') assert.deepEqual(streams, [])
    if (rule.collection?.[0] === 'Check Collection Schedule') assert.ok(streams.length)
    if (rule.collection?.[0] === 'Schedule an Appointment') {
      assert.deepEqual(streams, [])
      assert.match(links, /Schedule an Appointment/)
      appointments++
    }
  }
  assert.equal(appointments, 5)
})

test('only published dates appear, with organizer links and no duplicate sessions', async () => {
  const { datedEvents, safeEvents } = await server.ssrLoadModule('/src/data/eventCalendar.js')
  assert.equal(new Set(datedEvents.map(e => e.id)).size, datedEvents.length)
  const calendar = JSON.parse(await readFile('src/data/les-events.generated.json', 'utf8'))
  const hours = calendar.filter(group => group.siteSlug)
  const events = calendar.filter(group => !group.siteSlug)
  assert.equal(new Set(hours.map(group => group.siteSlug)).size, 5)
  assert.ok(hours.every(group => datedEvents.every(event => !event.website.includes('/' + group.siteSlug + '/'))))
  assert.equal(datedEvents.filter(e => e.layer === 'ecycle').length, 9)
  assert.equal(datedEvents.filter(e => e.id.startsWith('les-')).length, events.flatMap(group => group.dates).length)
  assert.ok(datedEvents.some(e => e.layer === 'workshop' && e.name.includes('Composting with Worms')))
  assert.equal(new Set(datedEvents.map(e => e.website + e.date)).size, datedEvents.length)
  assert.equal(new Set(safeEvents.map(e => e.borough)).size, 5)
  assert.ok(safeEvents.every(e => e.date <= '2026-10-24'))
  for (const e of datedEvents) {
    assert.match(e.website, /^https:\/\/[^{}]+$/)
    assert.ok(e.start < e.end)
    assert.ok(e.online || (e.address && e.borough))
  }
  const waste = JSON.parse(await readFile('src/data/waste.generated.json', 'utf8'))
  assert.deepEqual(Object.keys(waste.districts), Object.keys(zones.districts))
  for (const district of Object.values(waste.districts)) assert.equal(district.history.length, 24)
})

test('one coat drive spans the dates in the home announcement', async () => {
  const { calendarEvents, onDate } = await server.ssrLoadModule('/src/data/eventCalendar.js')
  const { COAT_DRIVE } = await server.ssrLoadModule('/src/data/coatDrive.js')
  const drives = calendarEvents.filter(e => e.layer === 'coat')
  assert.equal(drives.length, 1)
  const [drive] = drives
  assert.equal(drive.website, COAT_DRIVE.url)
  for (const day of [COAT_DRIVE.start, '2026-12-17', COAT_DRIVE.end]) assert.ok(onDate(drive, day))
  for (const day of ['2026-09-30', '2027-03-01']) assert.equal(onDate(drive, day), false)
})
