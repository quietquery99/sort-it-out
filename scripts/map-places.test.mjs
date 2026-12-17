import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'
import { compostVenue, venues, smartBin } from '../src/data/compostVenues.js'
import { placePins, pinSlices } from '../src/lib/placePins.js'

const json = name => JSON.parse(readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'))
const { shops } = json('shop-directory.generated.json')
const textiles = json('textiles-directory.generated.json')
let server, map, facets, directory, rows, disposal, contacts, branches
const query = filters => map.filterMap(rows, filters).results
const keys = places => new Set(places.map(place => place.key))

before(async () => {
  server = await createServer({ mode: 'guide-preview', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  const mod = name => server.ssrLoadModule('/src/data/' + name + '.js')
  map = await mod('mapPlaces')
  facets = await mod('mapFacets')
  directory = (await mod('methodPlaces')).methodDirectory
  disposal = await mod('disposal')
  contacts = (await mod('donationLocations')).donationDirectory
  branches = (await mod('branchServices')).branchDirectory(disposal.guideItems)
  rows = map.mapDirectory(shops, textiles)
})
after(() => server?.close())

test('the most common pin color excludes contact-only listings', () => {
  const drives = query({ method: 'programs' })
  const program = drives.find(row => !row.mapped)
  const repair = query({ method: 'repair' }).find(row => row.mapped)
  const markets = query({ method: 'compost', venue: 'market' })
  assert.equal(map.mostCommonPinColor(drives), map.methodColors.programs)
  assert.equal(map.mostCommonPinColor([program]), undefined)
  assert.equal(map.mostCommonPinColor([program, repair]), map.methodColors.repair)
  assert.equal(map.mostCommonPinColor([repair, ...markets]), venues.market.color)
  assert.equal(map.mostCommonPinColor([...markets, repair]), venues.market.color)
  assert.equal(map.mostCommonPinColor(query({ method: 'compost' })), map.methodColors.compost)
  assert.equal(map.mostCommonPinColor(query({ method: 'give' })), map.methodColors.give)
})

test('donation and resale use one pink symbol for pins, clusters and the map key', () => {
  const donation = query({ method: 'give' }).find(row => row.mapped && row.services[0].method === 'donate')
  const resale = query({ method: 'give' }).find(row => row.mapped && row.services[0].method === 'reuse')
  assert.equal(map.mapSymbol(donation).color, '#b33674')
  assert.equal(map.mapSymbol(resale), map.mapSymbol(donation))
  assert.equal(map.mapSymbol(resale).label, 'Donate or resell')
  assert.equal(pinSlices([donation, resale], map.mapSymbol).background, '#b33674')
  assert.ok(query({ method: 'give' }).every(row => map.mapSymbol(row).color === '#b33674'))
})

test('a single letter offers up to six items, preferring names and word starts', () => {
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    const options = disposal.suggestItems(disposal.guideItems, letter)
    assert.ok(options.length > 0 && options.length <= 6, letter)
    assert.equal(new Set(options.map(item => item.id)).size, options.length)
  }
  assert.deepEqual(disposal.suggestItems(disposal.guideItems, '  '), [])
  assert.equal(disposal.suggestItems(disposal.guideItems, 'p')[0].name[0], 'P')
})

test('the combined map represents every source ID without duplicating a shared branch', () => {
  const merged = rows.filter(row => row.shop && !row.site.records)
  assert.equal(merged.length, 67)
  for (const name of ['Mr. Fixsmith - Greenpoint', 'iFixScreens Williamsburg']) {
    const row = merged.find(row => row.site.name === name)
    assert.ok(Math.abs(row.shop.lat - row.site.lat) < 0.001 && Math.abs(row.shop.lng - row.site.lng) < 0.001)
  }
  assert.equal(merged.filter(row => row.shop.records.includes('dsny:' + row.site.dsnyObjectId)).length, 28)
  assert.equal(keys(rows).size, rows.length)
  const newElectronics = rows.filter(r => r.key.startsWith('ewaste:'))
  const newTextiles = rows.filter(r => r.key.startsWith('textile:'))
  const scraps = query({ method: 'compost', category: 'Community drop-offs' })
  assert.equal(scraps.length, 141)
  assert.equal(rows.filter(row => row.scrapId).length, 185)
  const closed = rows.filter(r=>r.shop && r.site.closed && r.site.reviewSource)
  assert.equal(closed.length, 12)
  assert.equal(closed.filter(r=>r.site.reviewSource.startsWith('https://www.gamestop.com/')).length,6)
  const ended = closed.filter(r=>r.site.eventEnded)
  assert.equal(ended.length,5)
  assert.ok(ended.every(r=>r.site.eventEnded<r.site.checked && r.site.reviewSource.includes('nationalrarities.com/pages/buying-events/')))
  assert.ok(closed.some(r=>r.site.address==='407 GRAHAM AVE' && r.site.reviewSource.startsWith('https://greenpointers.com/')))
  const visible = keys(query({}))
  assert.ok(closed.every(r=>!visible.has(r.key)))
  const aliases = rows.filter(r=>r.aliasOf)
  assert.equal(aliases.length, 1)
  for (const pin of aliases) assert.ok(query({source:'osm'}).some(r=>r.key===pin.aliasOf && r.services.some(s=>s.records?.includes(pin.key))))
  const imported = [...query({ source: 'shop' }), ...closed, ...aliases]
  const shopOnly = imported.filter(row => row.key === row.shop.records[0])
  assert.equal(rows.length, scraps.length + directory().places.length + shopOnly.length + newElectronics.length + newTextiles.length)
  assert.equal(rows.filter(row => !row.mapped && !row.site.programOnly).length, 20)
  assert.equal(rows.filter(row => !row.mapped && row.site.programOnly).length, 3)
  assert.equal(imported.length, 4893)
  assert.deepEqual(imported.flatMap(row => row.shop.records).sort(), shops.flatMap(shop => shop.records).sort())
  assert.deepEqual(keys(query({ source: 'donation' })), new Set(contacts.map(site => site.id)))
  assert.deepEqual(keys(query({ source: 'facility' })), new Set([
    ...Object.values(disposal.catalog.facilities).filter(s => s.type !== 'Medical Waste Drop-Off Location').map(s => s.id),
    ...Object.values(json('medical.generated.json')).flat().map(s => s.id),
  ]))
  assert.deepEqual(new Set(rows.map(r => String(r.site.dsnyObjectId)).filter(id => id !== 'undefined')),
    new Set(json('donatenyc.generated.json').map(site => String(site.dsnyObjectId))))
  assert.equal(rows.some(r => r.site.sample), false)
  for (const branch of branches) {
    assert.ok(rows.some(row => row.key === branch.id || row.scrapId === branch.id || (branch.layer === 'safe' &&
      row.site.type === 'Special Waste Drop-Off Site' && row.site.lat === branch.lat && row.site.lng === branch.lng)))
  }
})

test('every disposal method retains the guide records and all categories are reachable', () => {
  for (const { id } of map.mapMethods) {
    const selection = map.filterMap(rows, { method: id })
    assert.deepEqual(keys(rows.filter(row => row.services.some(s => s.guideMethod === id))),
      keys(directory(id).places))
    const covered = new Set()
    for (const [category, total] of selection.categories) {
      if (!category) continue
      const entries = query({ method: id, category })
      assert.equal(entries.length, total)
      for (const { key, services } of entries) {
        assert.ok(services.every(s => s.method === id && s.category === category))
        covered.add(key)
      }
    }
    assert.deepEqual(covered, keys(selection.results))
  }
  assert.equal(query({ method: 'donate', category: 'Food' }).length, 355)
  assert.equal(query({ method: 'compost' }).length, 531)
  assert.equal(query({ method: 'take-back', category: 'Paint' }).length, 66)
  assert.equal(query({ method: 'take-back', category: 'Medication' }).length, 138)
  assert.equal(query({ method: 'recycle', category: 'Textiles' }).filter(r => r.mapped).length, 219)
  assert.equal(query({ method: 'repair', category: 'Wheelchairs' }).some(r => r.mapped), false)
  assert.equal(query({ method: 'disposal', category: 'Batteries', material: 'Rechargeable battery' }).length, 5)
})

test('shop shortcuts retain all open listings and support borough and search', () => {
  for (const [type, size] of [['all', 4880], ['repair', 1186], ['thrift', 132], ['resale', 3909]]) {
    const results = query(map.mapPreset({ shops: type }))
    assert.equal(results.length, size)
    assert.ok(results.every(r => r.services.every(s => s.source === 'shop')))
  }
  const matches = query({ method: 'repair', category: 'Shoes', borough: 'Brooklyn', query: '11217' })
  assert.ok(matches.length && matches.every(row => row.site.borough === 'Brooklyn' && row.site.zip === '11217'))
  assert.equal(query({ method: 'repair', category: 'Shoes', query: 'nonexistent000000' }).length, 0)
  assert.equal(query(map.mapPreset({ layer: 'coat' })).length, contacts.filter(s => s.layer === 'coat').length)
  assert.ok(query({ method: 'reuse', category: 'Thrift & consignment' }).every(r => r.services.every(s => s.method === 'reuse')))
})

test('DSNY directory tags keep clothing separate from fabric and never imply confirmed item acceptance', () => {
  const entries = query({ source: 'textiles' })
  assert.equal(entries.length, 502)
  assert.equal(entries.filter(r => !r.key.startsWith('textile:')).length, 94)
  const services = entries.flatMap(row => row.services)
  assert.deepEqual(new Set(services.map(s => s.site.id)), new Set(textiles.map(site => site.id)))
  assert.equal(new Set(services.map(s => s.intake)).size, 504)
  assert.ok(services.every(s => !s.ruleId && !s.itemId && s.method && s.category === 'Textiles'))
  const contacts = material => query({ source: 'textiles', category: 'Textiles', material })
  assert.equal(contacts('Clothing').length, 358)
  assert.equal(contacts('Fabric').length, 17)
  assert.ok(contacts('Fabric').every(row => row.services.every(s => /fabric/i.test(s.intake.accepts))))
  assert.ok(!contacts('Clothing').some(r => r.site.name === 'Teaching Beyond the Square'))
  assert.ok(query({ category: 'Textiles', material: 'Fabric' }).some(r => r.site.name === 'FABSCRAP'))
  assert.ok(!query({ category: 'Textiles', material: 'Clothing' }).some(r => r.site.name === 'FABSCRAP'))
})

test('item links remain limited to the exact service, excluding unverified shops', () => {
  const laptop = disposal.guideItems.find(item => item.name === 'Laptop')
  const rule = laptop.rules.find(r => r.method === 'Repair')
  const matches = query({ method: 'repair', scope: (_, s) => s.itemId === laptop.id && s.ruleId === rule.id })
  assert.equal(matches.length, 2)
  assert.deepEqual(keys(matches), new Set(disposal.matchingFacilities(laptop.id, rule.id).map(s => s.id)))
  assert.ok(matches.every(r => r.services.every(s => s.source === 'program')))
  const fallback = map.mapDirectory([])
  assert.deepEqual(keys(fallback.filter(r => !r.key.startsWith('ewaste:') && r.site.layer !== 'compost')), keys(directory().places))
  assert.equal(map.filterMap(fallback, { source: 'scraps' }).results.length, 136)
  assert.equal(map.filterMap(fallback, { source: 'electronics' }).results.length, 98)
})

test('DSNY sites and city electronics contacts have distinct map actions and preserve guide links', () => {
  const special = query({ method: 'disposal' })
  assert.equal(special.length, 5)
  assert.ok(special.every(r => r.site.type === 'Special Waste Drop-Off Site'))
  assert.equal(map.mapMethods.find(m => m.id === 'disposal').label, 'DSNY special waste drop-off')
  assert.ok(query({ method: 'recycle' }).every(r => !keys(special).has(r.key)))
  const ewaste = query({ method: 'recycle', category: 'Electronics', source:'electronics' })
  assert.equal(query({ method:'recycle', category:'Electronics',source:'operator' }).length,2)
  assert.equal(ewaste.length, 98)
  assert.equal(new Set(ewaste.flatMap(r => r.electronics.records)).size, 99)
  assert.equal(ewaste.filter(r => !r.key.startsWith('ewaste:')).length, 54)
  assert.ok(ewaste.every(r => r.mapped && r.services.every(s => !s.itemId && s.source === 'electronics')))
  assert.equal(ewaste.filter(r => r.electronics.address === '1280 Lexington Ave').length, 2)
  const laptop = query({ method: 'disposal', category: 'Electronics', material: 'Laptop' })
  assert.deepEqual(keys(laptop), keys(special))
  assert.ok(laptop.every(row => row.services.every(s => s.guideMethod === 'recycle')))
  for (const category of ['Furniture', 'Electronics', 'Textiles']) {
    assert.equal(query({ category }).length, map.filterMap(rows).categories.get(category))
  }
})

test('item locations distinguish direct acceptance, general contacts and appointment-only programs', () => {
  const item = name => disposal.guideItems.find(i => i.name === name)
  const places = name => query({ scope: (_, s) => s.itemId === item(name).id && !s.directory })
  const sofa = item('Sofa')
  assert.ok(sofa.methods.includes('donate') && sofa.methods.includes('collection'))
  assert.deepEqual(places('Sofa').map(r => r.site.name), ['BigReuse'])
  assert.match(places('Sofa')[0].services[0].site.notes.join(' '), /new sofas only/)
  assert.ok(sofa.rules.some(r => r.action?.[0].includes('ruthsrefuge') && !r.sites))
  assert.equal(query({ method: 'donate', category: 'Furniture' }).length, 166)
  assert.equal(query({ method: 'donate', category: 'Furniture', query: 'couch' }).length, 1)
  assert.equal(places('Fabric').length, 6)
  assert.equal(places('Clothing').filter(r => r.site.type === 'Textile Drop-Off Site').length, 5)
  assert.equal(places('Clothing').some(r => r.site.name === 'FABSCRAP'), false)
  assert.equal(places('Fabric').filter(r => r.site.borough === 'Bronx').length, 1)
  for (const name of ['Desktop computer', 'Alkaline battery', 'Short fluorescent tube']) {
    assert.equal(places(name).filter(r => r.site.type === 'Special Waste Drop-Off Site').length, 5)
  }
  assert.equal(places('Rug').length, 0)
})

test('single-letter autocomplete returns selectable names without unrelated substring hits', () => {
  for (const query of ['s', 'P', ' l ']) {
    const hits = disposal.suggestItems(disposal.guideItems, query)
    assert.equal(hits.length, 6)
    assert.ok(hits.every(i => i.name.toLowerCase().startsWith(query.trim().toLowerCase())))
  }
  assert.deepEqual(disposal.suggestItems(disposal.guideItems, ' '), [])
})

test('compost filters split the map into community sites and smart bins without overlap', () => {
  const all = query({ method: 'compost' })
  assert.deepEqual(map.compostTypes, ['Community drop-offs', 'Smart composting bins'])
  const [community, smart] = map.compostTypes.map(category => query({ method: 'compost', category }))
  assert.equal(community.length, 141)
  assert.equal(smart.length, 390)
  assert.equal(community.length + smart.length, all.length)
  assert.deepEqual(keys([...community, ...smart]), keys(all))
  const bySource = ['scraps', 'les-compost'].flatMap(source => query({ method: 'compost', source }))
  assert.deepEqual(keys(bySource), keys(community))
  assert.deepEqual(keys(query({ method: 'compost', source: 'facility' })), keys(smart))
  const organizerSites = community.filter(row => row.site.siteSlug)
  assert.equal(organizerSites.length, 5)
  assert.equal(new Set(organizerSites.map(row => row.site.siteSlug)).size, 5)
  for (const { site, services, mapped } of organizerSites) {
    assert.ok(mapped && site.hours && site.address)
    assert.match(site.website, /^https:\/\/www\.lesecologycenter\.org\/calendar\//)
    assert.deepEqual(services[0].datasets, ['les-compost'])
  }
  assert.deepEqual(keys(query({ method: 'compost', query: 'community' })), keys(community))
})

test('compost markers use nine distinct colors legible under white labels', () => {
  const colors = [smartBin, ...Object.values(venues)].map(v => v.color)
  assert.equal(new Set(colors).size, colors.length)
  assert.equal(map.methodColors.compost, smartBin.color)
  for (const color of colors) {
    const [r, g, b] = color.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255)
      .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    assert.ok(1.05 / (luminance + 0.05) >= 4.5, color)
  }
})

test('compost locations stay directly selectable with independent counts and pin colors', () => {
  const filters = { section: 'Food and yard', method: 'compost' }
  const all = map.filterMap(rows, filters)
  const bins = map.filterMap(rows, { ...filters, category: 'Smart composting bins' })
  assert.equal(bins.results.length, 390)
  assert.deepEqual(bins.venueCounts, all.venueCounts)
  assert.equal(all.venueCounts.size, Object.keys(venues).length)
  assert.equal(all.results.length, bins.results.length + [...all.venueCounts.values()].reduce((a, b) => a + b, 0))
  for (const [venue, symbol] of Object.entries(venues)) {
    const selected = map.filterMap(rows, { ...filters, category: 'Community drop-offs', venue })
    assert.deepEqual(selected.venueCounts, all.venueCounts)
    assert.equal(selected.categories.get('Smart composting bins'), bins.results.length)
    assert.equal(selected.results.length, all.venueCounts.get(venue))
    for (const row of selected.results) assert.deepEqual(map.mapSymbol(row), symbol)
  }
  const onlyBins = map.filterMap(rows, { ...filters, source: 'bins' })
  assert.equal(onlyBins.venueCounts.size, 0)
  assert.equal(onlyBins.results.length, bins.results.length)
})

test('all smart bin services belong to Food and yard, including older plant waste links', () => {
  const compost = map.filterMap(rows, { method: 'compost' })
  assert.equal(compost.sections.get('Food and yard'), 531)
  assert.equal(compost.sections.get('Other waste') || 0, 0)
  assert.equal(query({ method: 'compost', section: 'Other waste' }).length, 0)
  const bins = query({ category: smartBin.label })
  assert.equal(bins.length, 390)
  for (const row of bins) for (const s of row.services) for (const i of s.items) {
    assert.deepEqual(i.sections, ['Food and yard'])
  }
  assert.deepEqual(keys(query({ material: 'Plant waste' })), keys(bins))
  assert.deepEqual(keys(query(map.restoreFoodFilter({ section: 'Other waste', topic: 'Plant waste' }))), keys(bins))
  assert.equal(query(map.restoreFoodFilter({ section: 'Other waste', method: 'compost' })).length, 531)
})

test('Other waste remains in the guide but is absent from the map filters', () => {
  const other = query({ section: 'Other waste' })
  assert.ok(disposal.categoryGroups.has('Other waste'))
  assert.ok(!map.mapSections.includes('Other waste'))
  assert.equal(other.length, 0)
  assert.ok(!map.filterMap(rows).sections.has('Other waste'))
  for (const [method, total] of [['', 913], ['compost', 531], ['give', 374], ['goods', 8]]) {
    const filtered = map.filterMap(rows, { section: 'Food and yard', method })
    assert.equal(filtered.sections.get('Other waste') || 0, 0)
    assert.equal(filtered.results.length, total)
  }
})

test('former Other waste topics merge into one subcategory per destination without losing branches', () => {
  const household = map.filterMap(rows, { section: 'Household goods' })
  const special = map.filterMap(rows, { section: 'Special waste' })
  assert.equal(household.results.length, 1465)
  assert.equal(special.results.length, 450)
  for (const [topic, total] of [
    ['Bicycles', 74], ['Books & media', 193], ['Household furniture', 172],
    ['Plastic bags & film', 69], ['Sports equipment', 104], ['Light bulbs', 5], ['Motor oil & fluids', 5],
  ]) {
    const section = ['Light bulbs', 'Motor oil & fluids'].includes(topic) ? 'Special waste' : 'Household goods'
    const listing = map.restoreMapFilter({ section: 'Other waste', topic })
    assert.deepEqual(listing, { section, topic })
    assert.equal((section === 'Household goods' ? household : special).topics.get(topic), total)
    const expected = rows.filter(r => r.services.some(s => s.items.some(i => i.detail === topic)))
    const matches = query(listing)
    assert.equal(matches.length, total)
    assert.equal(keys(matches).size, total)
    assert.deepEqual(keys(matches), keys(expected))
  }
  for (const label of ['Plant waste', 'Light bulbs', 'Motor oil & fluids']) {
    assert.ok(!household.topics.has(label))
  }
  assert.equal(query(map.restoreMapFilter({ section: 'Other waste', topic: 'Plant waste' })).length, 390)
  assert.equal(map.restoreMapFilter({ section: 'Other waste' }).section, 'Household goods')
  assert.equal(map.restoreMapFilter({ section: 'Other waste', method: 'disposal' }).section, 'Special waste')
})

test('community venues partition the community sites without assigning Smart Bin permissions', () => {
  const filters = { method: 'compost', category: 'Community drop-offs' }
  const { results, venueCounts } = map.filterMap(rows, filters)
  const combined = Object.keys(venues).flatMap(venue => {
    const group = query({ ...filters, venue })
    assert.equal(group.length, venueCounts.get(venue))
    assert.ok(group.every(r => r.site.venue === venue && r.site.layer === 'compost'))
    return group
  })
  assert.equal(combined.length, results.length)
  assert.deepEqual(keys(combined), keys(results))
  assert.equal(compostVenue('Carroll Gardens Greenmarket'), 'market')
  assert.equal(compostVenue('Kew Gardens Food Scrap Drop-off'), 'neighborhood')
  assert.equal(compostVenue('Farmers Garden'), 'garden')
  assert.equal(compostVenue('The Garden at Preston'), 'garden')
  assert.equal(compostVenue('St. James Compost'), 'faith')
  assert.equal(compostVenue('PS 90 Coney Island'), 'school')
  assert.equal(query({ ...filters, venue: 'market', borough: 'Brooklyn' }).some(r => r.site.name === 'Fort Greene Greenmarket'), true)
  assert.equal(query({ ...filters, venue: 'school', material: 'Pizza box' }).length, 0)
  assert.equal(results.filter(r => r.site.closed).length, 1)
})

test('two to nine nearby pins stay separate, ten cluster, and zoom reveals individual places', () => {
  const points = Array.from({ length: 10 }, (_, x) => [{ x }])
  const project = ({ x }) => ({ x, y: 0 })
  for (const n of [2, 3, 9]) {
    const pins = placePins(points.slice(0, n), project)
    assert.equal(pins.length, n)
    assert.ok(pins.every(p => p.rows.length === 1))
  }
  assert.equal(placePins(points, project)[0].rows.length, 10)
  assert.equal(placePins(points, ({ x }) => ({ x: 100 * x, y: 0 })).length, 10)
  const shared = placePins([points.slice(0, 3).flat()], project)
  assert.equal(new Set(shared.map(pin => pin.offset.join())).size, 3)
  const mixed = pinSlices(points.flat(), row => row.x < 7 ? venues.garden : venues.market)
  assert.deepEqual(mixed.slices.map(([, n]) => n), [7, 3])
  assert.ok(mixed.background.includes('70%'))
  assert.equal(pinSlices(points.flat(), () => venues.school).background, venues.school.color)
})

test('all four eligible Smart Bin rules point to the same 390 DSNY bins without repeated pins', () => {
  const bins = query({ method: 'compost', category: 'Smart composting bins' })
  assert.equal(query({ method: 'compost', material: 'Food scraps' }).length, 531)
  assert.equal(query({ source: 'scraps', material: 'Pizza box' }).length, 0)
  assert.equal(bins.length, 390)
  assert.ok(bins.every(r => r.mapped && r.site.type === 'Smart Composting Bin'))
  for (const name of ['Pizza box', 'Food scraps', 'Plant waste', 'Paper plate']) {
    const item = disposal.guideItems.find(i => i.name === name)
    const rule = item.rules.find(r => r.method === 'Compost Drop-Off')
    const locations = disposal.matchingFacilities(item.id, rule.id)
    assert.deepEqual(new Set(locations.map(s => s.id)), keys(bins))
    assert.ok(locations.every(s => s.serviceHours.some(h => h.includes('24/7'))))
    assert.deepEqual(keys(query({ method: 'compost', category: 'Smart composting bins', material: name })), keys(bins))
    for (const r of item.rules.filter(r => r.method === 'Curbside Composting')) {
      assert.equal(disposal.matchingFacilities(item.id, r.id).length, 0)
    }
  }
})

test('film returns use each chain’s material scope and keep partner locations conditional', () => {
  const stores = query({ method: 'take-back', family: 'Plastic bags & film' })
  assert.equal(stores.length, 69)
  assert.equal(keys(stores).size, 69)
  assert.equal(new Set(stores.map(r => r.site.borough)).size, 5)
  assert.equal(new Set(stores.map(r => [r.site.lat, r.site.lng].join())).size, 69)
  assert.ok(stores.every(r => r.mapped && r.site.address && r.site.phone && r.site.website.startsWith('https://')))
  const items = ['Plastic bag', 'Plastic wrap and film', 'Bubble wrap']
  for (const [source, operator, size, accepted] of [
    ['target', 'Target', 42, 3], ['lowes', 'Lowe’s', 4, 1], ['stopshop', 'Stop & Shop', 21, 2], ['wegmans', 'Wegmans', 2, 2],
  ]) {
    const branches = query({ source })
    assert.equal(branches.length, size)
    for (const row of branches) {
      assert.equal(row.site.operator, operator)
      assert.equal(Boolean(row.site.callFirst), accepted === 2)
      assert.deepEqual(new Set(row.services.map(s => s.itemName)), new Set(items.slice(0, accepted)))
      if (row.site.callFirst) assert.ok(row.services.every(s => s.site.sources.some(u => u.startsWith('https://nextrex.com/'))))
    }
  }
  for (const name of items) {
    const item = disposal.guideItems.find(i => i.name === name)
    const rule = item.rules.find(r => r.method === 'Retailer Take-Back')
    assert.equal(rule.status, 'conditional')
    assert.ok(rule.sources.some(([url]) => url.startsWith('https://dec.ny.gov/')))
    assert.ok(rule.sources.some(([url]) => url.startsWith('https://www.target.com/help/')))
    const matching = query({ method: 'take-back', material: name })
    assert.equal(matching.length, [69, 65, 42][items.indexOf(name)])
    assert.deepEqual(new Set(disposal.matchingFacilities(item.id, rule.id).map(s => s.id)), keys(matching))
  }
})

test('families cover all source records and count each branch once per filter', () => {
  for (const method of ['', ...map.mapMethods.map(m => m.id)]) {
    const selection = map.filterMap(rows, { method })
    assert.equal(selection.groups.get(''), selection.results.length)
    for (const [family, count] of selection.groups) {
      if (!family) continue
      assert.ok(map.families[family], family)
      const match = query({ method, family })
      assert.equal(keys(match).size, count)
      assert.ok(match.every(r => r.services.every(s => s.items.some(item => item.family === family))))
    }
  }
  const media = map.filterMap(rows, { family: 'Books & hobbies' })
  for (const topic of ['Book resale', 'Music & movies', 'Books & media']) assert.ok(media.categories.get(topic))
  assert.equal(query({ method: 'reuse', family: 'Books & hobbies', category: 'Book resale' })[0].site.name, 'Book Culture (112th Street)')
})

test('every guide preview opens the complete set of branches for the same item and pathway', async () => {
  const { guideOptions, optionPlaces } = await server.ssrLoadModule('/src/lib/guideOptions.js')
  const siteKey = site => site.id || JSON.stringify([site.name, site.address])
  for (const item of disposal.guideItems) {
    for (const option of guideOptions(item)) {
      const places = optionPlaces(item, option)
      if (!places.length) continue
      const expected = new Set(places.map(p => siteKey(p.site)))
      assert.equal(expected.size, places.length, item.name)
      const directory = places.some(p => p.directory)
      const matched = query({ scope: (row, s) => s.itemId === item.id && (directory
        ? s.directory && expected.has(row.key) && s.method === 'donate'
        : s.ruleId === option.rule.id && !s.directory) })
      assert.deepEqual(keys(matched), expected, item.name + ' / ' + option.title)
    }
  }
})

test('resident filters skip material menus and retain specific service evidence', () => {
  const topicsFor = family => [...map.filterMap(rows, { family }).topics.keys()].filter(Boolean).sort()
  assert.deepEqual(topicsFor('Health & care'), ['Baby care', 'Healthcare', 'Medication',
    'Personal care & hygiene', 'Pet care & food', 'Sharps', 'Wheelchairs'])
  const apparel = topicsFor('Clothing & textiles')
  assert.ok(apparel.includes('Clothing') && apparel.includes('Shoes') && !apparel.includes('Clothing & shoes'))
  const shoes = query({ family: 'Clothing & textiles', topic: 'Shoes', method: 'repair' })
  assert.equal(shoes.length, 83)
  assert.ok(shoes.every(r => r.services.every(s => s.material === 'Shoe repair')))
  assert.deepEqual(topicsFor('Electronics & appliances'), ['Camera','Desktop computer','Dishwasher','Dryer','Headphones','Laptop','Microwave','Mobile phone','Oven','Refrigerator','Speakers','Tablet','Television','Video game console','Washing machine'])
  const repair = query({ family: 'Electronics & appliances', method: 'repair' })
  assert.equal(repair.length, 1025)
  for (const material of ['DJ equipment', 'Computer repair', 'Mobile phone', 'Phone repair']) {
    assert.ok(repair.some(r => r.services.some(s => s.material === material)))
  }
  assert.deepEqual(topicsFor('Furniture'), ['Household furniture', 'Office furniture'])
  const sofas = query({ family: 'Furniture', method: 'give', topic: 'Household furniture', query: 'sofa' })
  assert.equal(sofas.length, 1)
  assert.ok(sofas[0].services.some(s => s.material === 'Sofa'))
  assert.deepEqual(keys(sofas), keys(query({ material: 'Sofa' })))
  assert.ok(!topicsFor('Books & hobbies').includes('Music & movies'))
})

test('one food item supports three actions, keeping compost, food donation and pickup separate', () => {
  assert.ok(!Object.hasOwn(map.families, 'Food scraps & compost'))
  assert.equal(map.browseMethods.find(m => m.id === 'compost').label, 'Compost')
  assert.deepEqual(map.foodMethods.map(m => m.id), map.browseMethods.map(m => m.id))
  assert.equal(map.foodMethods.find(m => m.id === 'give').label, 'Donate food')
  const yard = map.filterMap(rows, { section: 'Food and yard', method: 'give' })
  assert.equal(yard.methods.get(''), 913)
  assert.deepEqual(map.foodMethods.map(m => [m.id, yard.methods.get(m.id) || 0]), [
    ['give', 374], ['recycle', 0], ['take-back', 0], ['disposal', 0],
    ['compost', 531], ['repair', 0], ['goods', 8], ['programs', 0],
  ])
  const food = map.filterMap(rows, { family: 'Food & beverages' })
  assert.equal(food.methods.get('compost'), 531)
  assert.equal(food.categories.get('Community drop-offs'), 141)
  assert.equal(food.categories.get('Smart composting bins'), 390)
  assert.deepEqual([...food.topics.keys()], [''])
  assert.equal(food.methods.get('give'), 355)
  assert.equal(food.methods.get('goods'), 8)
  assert.equal(food.results.length, 894)
  assert.equal(keys(food.results).size, 894)
  const markets = map.filterMap(rows, { family: 'Food & beverages', method: 'compost', category: 'Community drop-offs', venue: 'market' })
  assert.equal(markets.results.length, 24)
  assert.deepEqual(markets.methods, food.methods)
  const pantry = { family: 'Food & beverages', query: 'Mobile Pantry Coney Island' }
  assert.equal(query({ ...pantry, method: 'give' }).length, 0)
  assert.equal(query({ ...pantry, method: 'goods' }).length, 1)
})

test('old food links retain the selected service and community venue', () => {
  const old = filter => query(map.restoreFoodFilter({ family: 'Food & compost', ...filter }))
  assert.equal(old({ topic: 'Community drop-offs', venue: 'market' }).length, 24)
  assert.equal(old({ topic: 'Smart composting bins' }).length, 390)
  assert.equal(old({ topic: 'Food & beverages' }).length, 894)
  assert.equal(query(map.restoreFoodFilter({ family: 'Food scraps & compost' })).length, 531)
  assert.equal(old({ method: 'give' }).length, 355)
  assert.equal(old({ method: 'goods' }).length, 8)
})

test('item-first and method-first filters count the same unique locations for each service', () => {
  for (const filter of [
    { family: 'Health & care', topic: 'Baby care' },
    { family: 'Clothing & textiles', topic: 'Shoes' },
    { family: 'Furniture', topic: 'Household furniture' },
    { family: 'Electronics & appliances' },
    { family: 'Food & beverages' },
    { family: 'Clothing & textiles', topic: 'Clothing', borough: 'Brooklyn', source: 'donatenyc' },
  ]) {
    const { family, topic, ...area } = filter
    const items = map.filterMap(rows, filter)
    for (const method of ['', ...map.browseMethods.map(m => m.id)]) {
      const result = map.filterMap(rows, { ...filter, method })
      const n = keys(result.results).size
      assert.equal(n, items.methods.get(method) || 0)
      const byMethod = map.filterMap(rows, { ...area, family, method })
      assert.equal(n, byMethod.topics.get(topic || '') || 0)
      for (const row of result.results) {
        assert.ok(row.services.every(s => s.items.some(i => i.family === family && (!topic || i.topic === topic))))
      }
    }
  }
})

test('community contacts separate offered goods, actual intake and repair services', () => {
  const community = query({ source: 'donation' })
  const available = query({ method: 'goods' })
  assert.equal(available.length, 138)
  assert.ok(available.every(r => r.services.every(s => !s.itemId && !s.ruleId)))
  assert.equal(community.filter(r => r.services.some(s => !s.material)).length, 0)
  assert.equal(query({ method: 'donate', query: 'Mobile Pantry Coney Island' }).length, 0)
  assert.equal(query({ method: 'goods', category: 'Food', query: 'Mobile Pantry Coney Island' }).length, 1)
  assert.equal(query({ method: 'donate', category: 'Books & media', query: 'Brooklyn Book Bodega' }).length, 3)
  assert.equal(query({ method: 'repair', query: 'DJ Fix' })[0].site.address, '361 Broadway, Brooklyn, NY')
  assert.equal(query({ family: 'Bikes & auto', method: 'repair', query: 'Greenpath' }).length, 1)
})

test('ongoing events and programs combine drives and enrollment without treating a program as a pin', () => {
  const bins = query({ method: 'give', place: 'textile' })
  const filter = place => query(map.restoreProgramFilter({ method: 'give', place }))
  const drives = filter('drive'), programs = filter('program')
  const combined = query({ method: 'programs' })
  assert.deepEqual(keys(combined), keys([...drives, ...programs]))
  assert.equal(combined.length, map.filterMap(rows).methods.get('programs'))
  assert.equal(combined.filter(r => r.mapped).length, drives.length)
  assert.deepEqual(keys(query(map.mapPreset({ layer: 'coat' }))), keys(drives))
  assert.deepEqual(keys(query({ method: 'programs', source: 'operator' })), keys(programs))
  assert.deepEqual(keys(query({ method: 'programs', borough: 'Brooklyn' })), keys(drives))
  assert.ok(combined.every(r => !Object.hasOwn(facets.givePlaces, r.place)))
  assert.ok(drives.every(r => r.site.driveDates))
  assert.equal(bins.length, 84)
  assert.ok(bins.every(r => r.mapped && r.site.wasteType === 'Textile'))
  assert.equal(drives.length, 51)
  assert.ok(drives.every(r => r.site.layer === 'coat' && r.site.end))
  assert.deepEqual(programs.map(r => r.site.name), ['refashionNYC'])
  assert.equal(programs[0].mapped, false)
  assert.equal(keys([...bins, ...drives, ...programs]).size, 136)
})

test('map filters omit Recyclables and Other waste without removing guide categories or branch data', () => {
  const result = map.filterMap(rows)
  const categories = [...disposal.categoryGroups.keys()]
  assert.deepEqual(map.mapSections, categories.filter(label => !['Recyclables', 'Other waste'].includes(label)))
  assert.ok(result.sections.get('Recyclables') > 0)
  assert.ok(result.methods.get('recycle') > 0)
  assert.deepEqual(new Set([...result.sections.keys()].filter(Boolean)), new Set(categories.filter(label => label !== 'Other waste')))
  for (const section of categories) {
    const bySection = map.filterMap(rows, { section })
    assert.equal(keys(bySection.results).size, result.sections.get(section) || 0)
    for (const { id: method } of map.browseMethods) {
      const matches = query({ method, section })
      assert.equal(keys(matches).size, bySection.methods.get(method) || 0)
      assert.ok(matches.every(r => r.services.every(s => s.items.some(i => i.sections.includes(section)))))
    }
  }
  for (const row of rows) for (const s of row.services) {
    if (!s.itemId) continue
    const item = disposal.itemsById.get(s.itemId)
    assert.ok(item)
    const section = s.category === smartBin.label ? 'Food and yard' : item.category
    assert.ok(s.items.some(i => i.sections.includes(
      section === 'Other waste' ? facets.movedTopics.get(i.detail) : section)))
  }
  assert.equal(query({ section: 'Household goods', topic: 'Plastic bags & film' }).length, 69)
  assert.equal(query({ section: 'Special waste', topic: 'Medication' }).length, 138)
  assert.equal(query({ section: 'Electronics', method: 'repair' }).length, 1021)
  assert.equal(query({ section: 'Appliances', method: 'repair' }).length, 989)
  assert.ok(query({ section: 'Household goods', family: 'Clothing & textiles', topic: 'Shoes' }).length > 0)
  assert.equal(query({ section: 'Electronics', family: 'Clothing & textiles' }).length, 0)
})

test('household subcategories work directly for repairs, donations and resale', () => {
  const section = 'Household goods'
  for (const [method, topic, n] of [['repair', 'General repair', 10], ['repair', 'Shoes', 83],
    ['repair', 'Jewelry', 1], ['give', 'Shoes', 394], ['give', 'Clothing', 449], ['give', 'Office furniture', 120]]) {
    const filters = { section, method }
    assert.equal(map.filterMap(rows, filters).topics.get(topic), n)
    const matches = query({ ...filters, topic })
    assert.equal(keys(matches).size, n)
    assert.ok(matches.every(row => row.services.every(s =>
      s.items.some(item => item.sections.includes(section) && item.detail === topic))))
  }
})

test('the map combines donation and resale once per branch and separates shopping and events', () => {
  assert.deepEqual(map.browseMethods.filter(m => facets.isGiving(m.id)).map(m => m.id), ['give'])
  const options = map.filterMap(rows, { method: 'give' })
  const combined = keys([...query({ method: 'donate' }), ...query({ method: 'reuse' })])
  for (const event of query({ method: 'programs' })) assert.ok(combined.delete(event.key))
  assert.deepEqual(keys(options.results), combined)
  assert.equal(options.methods.get('give'), combined.size)
  assert.equal(options.results.length, combined.size)
  assert.ok(options.results.every(r => r.services.every(s => ['donate', 'reuse'].includes(s.method))))
  assert.equal(options.groups.has('Secondhand shops'), false)
  const places = Object.keys(facets.givePlaces).flatMap(place => {
    const found = query({ method: 'give', place })
    assert.equal(found.length, options.placeCounts.get(place))
    return found
  })
  assert.equal(places.length, combined.size)
  assert.deepEqual(keys(places), combined)
  assert.equal(query({ method: 'give', query: 'City Opera Thrift Shop' }).length, 1)
  assert.equal(query({ method: 'give', query: 'Mobile Pantry Coney Island' }).length, 0)
  assert.equal(query({ method: 'give', via: 'donate', category: 'Coat drive' }).length, 51)
  assert.equal(query({ method: 'give', place: 'specialty', family: 'Books & hobbies' }).length, 2)
})

test('secondhand, vintage and thrift stores share one filter while keeping branch and source details', () => {
  const filter = { method: 'give', place: 'secondhand' }
  assert.equal(facets.givePlaces.secondhand, 'Secondhand & thrift shops')
  assert.ok(!facets.givePlaces.thrift && !facets.givePlaces.vintage)
  assert.equal(query(filter).length, 4034)
  assert.ok(query({ ...filter, query: 'L Train Vintage' }).length)
  const buffalo = query({ ...filter, query: 'Buffalo Exchange' })
  assert.equal(buffalo.length, 5)
  assert.equal(query({ ...filter, query: 'Buffalo Exchange', borough: 'Brooklyn' }).length, 2)
  const front = query({ ...filter, query: '2nd Street 70 Front' })
  assert.equal(front.length, 1)
  assert.deepEqual(new Set(front[0].services.flatMap(s => s.datasets)), new Set(['dcwp-resale', 'osm', 'dsny-textiles']))
  const park = query({ ...filter, query: 'Housing Works Park Slope' })
  assert.equal(park.length, 1)
  assert.ok(park[0].services.some(s => s.items.some(i => i.detail === 'Shoes')))
  assert.equal(query({ ...filter, query: 'Housing Works Park Slope', source: 'osm', topic: 'Shoes', section: 'Household goods' }).length, 0)
})

test('a shared pin, a nearby branch, and an ambiguous unnumbered shop remain distinct', () => {
  const store = (name, address, id) => ({ name, address, borough: 'Brooklyn', lat: 40.7, lng: -73.98,
    labels: ['Secondhand shop'], records: ['osm:' + id] })
  const examples = [store('North', '10 Test St', 1), store('West', '10 Test St', 2),
    store('North', '12 Test St', 3), store('North', '', 4), store('West', '', 5)]
  const matches = map.filterMap(map.mapDirectory(examples, [], []), { method: 'give', place: 'secondhand' }).results
  assert.equal(matches.length, 4)
  assert.deepEqual(matches.find(r => r.site.name === 'West').shop.records, ['osm:2', 'osm:5'])
})

test('item and place filters require evidence for the same service and keep untyped shops under All items', () => {
  for (const [family, n] of map.filterMap(rows, { method: 'give' }).groups) {
    if (!family) continue
    const scoped = map.filterMap(rows, { method: 'give', family })
    assert.equal(scoped.results.length, n)
    assert.ok(scoped.results.every(r => r.services.every(s => s.items.some(item => item.family === family))))
    for (const [place, total] of scoped.placeCounts) {
      assert.equal(query({ method: 'give', family, place }).length, total)
    }
  }
  assert.ok(query({ method: 'give', family: 'Books & hobbies', place: 'school' }).some(r => r.site.name === 'Brooklyn Music School'))
  assert.equal(query({ method: 'give', source: 'dcwp-resale', family: 'Furniture' }).length, 0)
  assert.equal(query({ method: 'give', source: 'dcwp-resale' }).length, 3909)
  assert.equal(query({ method: 'give', source: 'dcwp-repair' }).length, 0)
  assert.equal(query({ method: 'repair', source: 'dcwp-resale' }).length, 0)
})

test('dataset counts follow the active filters and show only sources behind each service', () => {
  assert.ok(rows.every(row => row.services.every(s => (s.directory || s.datasets.length) && s.datasets.every(id => facets.datasets[id]))))
  assert.ok(!Object.hasOwn(facets.datasets, 'sheet'))
  assert.equal(query({ source: 'sheet' }).length, 0)
  assert.ok(query({ method: 'give' }).some(row => row.services.every(s => !s.datasets.length)))
  for (const filter of [{}, { method: 'give' }, { method: 'give', place: 'secondhand', family: 'Furniture' },
    { method: 'compost', category: 'Community drop-offs', venue: 'school' }, { method: 'repair', borough: 'Brooklyn' }]) {
    const { origins } = map.filterMap(rows, filter)
    for (const [source, count] of origins) {
      const results = query({ ...filter, source })
      assert.equal(results.length, count, source)
      if (source) assert.ok(results.every(row => row.services.every(s => s.datasets.includes(source))))
    }
  }
  const joined = query({ method: 'give', query: 'City Opera Thrift Shop' })[0]
  assert.deepEqual(new Set(joined.services.flatMap(s => s.datasets)), new Set(['donatenyc', 'osm', 'dsny-textiles']))
  assert.equal(query({ method: 'programs', source: 'coats' }).length, 51)
  assert.equal(query({ method: 'give', source: 'coats' }).length, 0)
  assert.equal(query({ method: 'compost', source: 'bins' }).length, 390)
})

test('secondhand intake ranking uses item evidence for the selected service, not licenses', () => {
  const shops = query({ method: 'give', place: 'secondhand' })
  const listed = shops.filter(map.hasListedIntake)
  assert.equal(listed.filter(r=>!r.site.reviewSource).length, 61)
  assert.equal(listed.filter(r=>r.site.reviewSource).length, 134)
  const ranked = map.prioritizeIntake(shops)
  assert.deepEqual(ranked.slice(0, listed.length).map(r => r.key), listed.map(r => r.key))
  assert.equal(ranked.length, shops.length)
  assert.deepEqual(keys(ranked), keys(shops))
  assert.ok(ranked.slice(listed.length).every(row => !map.hasListedIntake(row)))
  assert.equal(query({ method: 'give', place: 'secondhand', source: 'dcwp-resale' }).filter(r=>!r.site.reviewSource).filter(map.hasListedIntake).length, 0)
  assert.equal(map.hasListedIntake({ services: [
    { method: 'reuse', items: [] },
    { method: 'repair', items: ['Electronics'] },
  ] }), false)
})

test('home search index has the same names, categories and aliases as the full guide', async () => {
  const { default: lightweight } = await server.ssrLoadModule('virtual:guide-index')
  const project = ({ id, name, aliases, category, subcategory, donation }) =>
    [id, name, ...aliases, category, subcategory, donation?.slug]
  assert.deepEqual(lightweight.map(project), disposal.guideItems.map(project))
  for (const q of ['laptop', 'coffee cup', 'rechargeable battery', 'batteries', 'where can I donate a shirt?']) {
    assert.deepEqual(disposal.journeyMatches(q, lightweight).options.map(i => i.id),
      disposal.journeyMatches(q).options.map(i => i.id))
  }
})

for (const id of ['RULE_0032','RULE_9dd3e9b45600','RULE_0e6c4c9e3e54','RULE_0062','RULE_0063','RULE_0068',
  'ruths-refuge-small-sofa','RULE_33830b9820b6','RULE_39ae48a97889','RULE_dbbbea4267fd']) {
  test('Sorty does not borrow places from another rule for ' + id, async () => {
    const { guideOptions } = await server.ssrLoadModule('/src/lib/guideOptions.js')
    const { placeOptions } = await server.ssrLoadModule('/src/lib/sortyPlaces.js')
    const item = disposal.guideItems.find(i => i.rules?.some(r => r.id === id))
    const option = guideOptions(item).find(o => o.id === id)
    assert.deepEqual(placeOptions(item.id, option.method, id), [])
  })
}

for (const [q, n, type] of [['syringe',201,'sharps'], ['针头',201,'sharps'], ['medication',138,'medication']]) {
  test(q + ' retrieves only the correct medical service', () => {
    const matching = query({ query:q })
    assert.equal(matching.length,n)
    assert.ok(matching.every(row => row.key.startsWith(type + '-')))
    assert.ok(disposal.searchItems(disposal.guideItems,q).every(i => (i.id === 'household-sharps') === (type === 'sharps')))
  })
}

for (const [alias, full] of [['iPhone','mobile phone'], ['clothes','clothing'], ['laptop repair','repair laptop']]) {
  test(alias + ' has consistent search results', () => {
    assert.deepEqual(keys(query({query: alias})), keys(query({query: full})))
    assert.equal(disposal.searchItems(disposal.guideItems,alias)[0].id,disposal.searchItems(disposal.guideItems,full)[0].id)
    if (alias.includes('repair')) assert.ok(query({query:alias}).every(r=>r.services.every(s=>s.method === 'repair')))
  })
}

test('every map service has a type, counted once per branch', () => {
  const all = map.filterMap(rows)
  const expected = new Map()
  for (const row of all.results) {
    for (const type of new Set(row.services.map(s => s.locationType))) {
      assert.ok(Object.hasOwn(facets.locationTypes, type), row.key)
      expected.set(type, (expected.get(type) || 0) + 1)
    }
  }
  assert.deepEqual(all.placeCounts, new Map([['', all.results.length], ...expected]))
  assert.ok(query({ place: 'electronics' }).every(row => row.services.every(s => s.category === 'Electronics')))
  assert.deepEqual(keys(query({place:'compost-garden'})), keys(query({method:'compost',venue:'garden'})))
  assert.deepEqual(keys(query({place:'bin'})), keys(query({method:'compost',category:smartBin.label})))
})

test('subcategory and location type match the same service in either order, even before choosing a category', () => {
  for (const [place, topic] of [['secondhand','Clothing'],['repair','Laptop'],['sharps','Sharps']]) {
    const selected = query({place, topic})
    assert.ok(selected.length)
    assert.equal(map.filterMap(rows, {place}).topics.get(topic), selected.length)
    assert.equal(map.filterMap(rows, {topic}).placeCounts.get(place), selected.length)
    assert.ok(selected.every(r => r.services.every(s => s.locationType === place && s.items.some(i => i.detail === topic))))
  }
  assert.equal(query({place:'bin',topic:'Clothing'}).length, 0)
  const section = 'Household goods'
  for (const place of ['secondhand','repair','bin']) {
    const selected = query({place,section})
    assert.equal(map.filterMap(rows,{place}).sections.get(section) || 0,selected.length)
  }
})
