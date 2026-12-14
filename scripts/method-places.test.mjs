import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let server, methodDirectory, methods, items, catalog, optionPlaces, events
let donationDirectory, donationMaterials, donationLocations, donationSites, coatSites, repairSites

before(async () => {
  server = await createServer({ mode: 'guide-preview', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  methodDirectory = (await server.ssrLoadModule('/src/data/methodPlaces.js')).methodDirectory
  const disposal = await server.ssrLoadModule('/src/data/disposal.js')
  items = disposal.guideItems
  catalog = disposal.catalog
  methods = disposal.methods
  const donation = await server.ssrLoadModule('/src/data/donationLocations.js')
  donationDirectory = donation.donationDirectory
  donationMaterials = donation.donationMaterials
  donationLocations = donation.donationLocations
  optionPlaces = (await server.ssrLoadModule('/src/lib/guideOptions.js')).optionPlaces
  events = (await server.ssrLoadModule('/src/data/events.json')).default
  const { SITES } = await server.ssrLoadModule('/src/data/sites.js')
  donationSites = SITES.filter(site => site.source === 'Donation sites sheet')
  coatSites = (await server.ssrLoadModule('/src/data/coatDrive.js')).COAT_DRIVE_SITES
  repairSites = (await server.ssrLoadModule('/src/data/repair-shops.js')).WHEELCHAIR_REPAIR
})

after(() => server?.close())
const item = name => items.find(entry => entry.name === name)

test('donation facets preserve all source listings and expose only supported material contacts', () => {
  const donation = methodDirectory('donate')
  const ids = entries => new Set(entries.map(site => site.id))
  const actual = ids(donation.places.map(place => place.site))
  assert.deepEqual(actual, ids(donationDirectory))
  for (const site of [...donationSites, ...coatSites]) assert.ok(actual.has(site.id), site.name)
  assert.equal(new Set(donation.places.map(place => place.key)).size, donation.places.length)
  const electronics = donationDirectory.filter(site => donationMaterials(site).includes('Electronics'))
  assert.deepEqual(ids(donation.byMaterial.get('Electronics').map(place => place.site)), ids(electronics))
  for (const { label, count } of donation.materials) {
    const places = donation.byMaterial.get(label)
    assert.equal(count, new Set(places.map(place => place.key)).size, label)
    assert.ok(places.every(place => place.services.every(service => service.material === label)), label)
  }
  assert.ok(!donation.byMaterial.has('Check with site'))
})

test('every method exposes only its own evidenced places and material facets', () => {
  const combined = new Set()
  for (const { id } of methods) {
    const directory = methodDirectory(id)
    const keys = new Set(directory.places.map(place => place.key))
    assert.equal(keys.size, directory.places.length, id)
    for (const place of directory.places) {
      combined.add(place.key)
      assert.ok(place.services.length && place.services.every(service => service.method === id), place.site.name)
    }
    for (const { label, count } of directory.materials) {
      const places = directory.byMaterial.get(label)
      assert.equal(new Set(places.map(place => place.key)).size, count, label)
      for (const place of places) {
        assert.ok(keys.has(place.key), place.site.name)
        assert.ok(place.services.every(service => service.material === label), label)
      }
    }
  }
  assert.deepEqual(new Set(methodDirectory().places.map(place => place.key)), combined)
  assert.equal(methodDirectory('collection').places.length, 0)
})

test('public rules survive branch enrichment and the directory retains evidence for each distinct service', () => {
  for (const base of catalog.items) {
    const enriched = items.find(candidate => candidate.id === base.id)
    assert.ok(enriched, base.name)
    for (const rule of base.rules || []) assert.deepEqual(enriched.rules.find(value => value.id === rule.id), rule, rule.id)
  }
  const seenRules = new Set()
  for (const entry of items) {
    for (const rule of (entry.rules || []).filter(value => value.operatorService)) {
      assert.ok(!seenRules.has(rule.id), rule.id)
      seenRules.add(rule.id)
      assert.equal(rule.status, 'conditional')
      assert.match(rule.reviewed, /^\d{4}-\d{2}-\d{2}$/)
      assert.ok(rule.sources.length && rule.sources.every(([url]) => url.startsWith('https://')))
      const places = optionPlaces(entry, { rule })
      assert.equal(new Set(places.map(place => place.site.id)).size, places.length, rule.id)
      if (rule.remote) {
        assert.equal(places.length, 0)
        assert.ok(rule.summary && rule.title)
      } else assert.ok(places.length > 0)
      for (const place of places) {
        assert.ok(place.site.address && !place.directory && !place.site.sample)
        if (place.map) assert.deepEqual(place.map, { itemId: entry.id, ruleId: rule.id })
      }
    }
  }
  assert.ok(seenRules.size > 0)
  const all = methodDirectory()
  assert.equal(new Set(all.places.map(p => p.key)).size, all.places.length)
  const laptopShops = methodDirectory('repair', [item('Laptop')]).places
  assert.ok(laptopShops.some(p => /uBreakiFix/i.test(p.site.name) && p.site.address.includes('392 Court')))
  assert.ok(laptopShops.some(p => /uBreakiFix/i.test(p.site.name) && p.site.address.includes('132-07')))
  const resale = methodDirectory('reuse', [item('Clothing')]).places
  const beacon = resale.filter(p => /beacon.s closet/i.test(p.site.name))
  assert.equal(new Set(beacon.map(p => p.site.address)).size, 4)
  const sharedBranches = donationSites.filter(site => /beacon.s closet/i.test(site.name))
  assert.ok(sharedBranches.length >= 3)
  for (const site of sharedBranches) assert.ok(beacon.some(place => place.key === site.id), site.name)
  for (const place of beacon) {
    assert.ok(place.services.every(service => service.method === 'reuse' && !service.directory))
  }
  assert.ok(!methodDirectory('reuse', [item('Baby clothing')]).places.some(p => /beacon.s closet/i.test(p.site.name)))
  for (const name of ['Paperback book', 'Hardcover book']) {
    const places = methodDirectory('reuse', [item(name)]).places
    assert.ok(places.some(p => p.site.name === 'Book Culture (112th Street)' && p.site.address.includes('536 West 112th')), name)
  }
  for (const name of ['CD', 'DVD or Blu-ray disc', 'Vinyl record']) {
    const places = methodDirectory('reuse', [item(name)]).places
    assert.ok(places.some(p => p.site.name === 'Academy Records & CDs (Flatiron)' && p.site.address.includes('12 West 18th')), name)
  }
  assert.ok(!methodDirectory('donate').places.some(p => p.services.some(s => s.method !== 'donate')))
})

test('the Brooklyn Repair Café session is dated rather than a permanent walk-in repair site', () => {
  const event = events.find(entry => entry.id === 'repair-cafe-brooklyn-2027-01-24')
  assert.ok(event)
  assert.deepEqual([event.date, event.start, event.end], ['2027-01-24', '10:00', '13:00'])
  assert.match(event.address, /629 Nostrand.*Brooklyn.*11216/)
  assert.equal(event.nta, 'Crown Heights')
  assert.ok(Number.isFinite(event.lat) && Number.isFinite(event.lng))
  assert.match(event.coordinateSource, /^https:\/\/geosearch\.planninglabs\.nyc\//)
  assert.match(event.website, /repaircafe\.nyc\//)
  assert.ok(!methodDirectory('repair').places.some(p => p.site.id === event.id || p.site.address === event.address))
})

test('a place shared by several recycling items is counted once and keeps the selected item evidence', () => {
  const laptop = item('Laptop'), television = item('Television')
  const recycling = methodDirectory('recycle', [laptop, television])
  const sites = recycling.byMaterial.get('Laptop')
  assert.ok(sites.length > 0)
  assert.equal(recycling.places.length, new Set(recycling.places.map(place => place.key)).size)
  assert.ok(sites.every(place => place.services.every(service => service.itemId === laptop.id && service.method === 'recycle')))
  assert.ok(recycling.places.some(place => [laptop.id, television.id].every(id => place.services.some(service => service.itemId === id))))
  const contacts = methodDirectory('donate', [laptop]).places
  assert.deepEqual(new Set(contacts.map(p => p.key)), new Set(donationLocations('Laptop').map(site => site.id)))
  const legacy = donationSites.filter(site => !site.dsnyGeneralOnly && site.accepts?.split(',').map(tag => tag.trim()).includes('Electronics'))
  for (const site of legacy) assert.ok(contacts.some(p => p.key === site.id), site.name)
  assert.ok(contacts.every(p => p.services.every(s => s.itemId === laptop.id && s.method === 'donate')))
})

test('unqualified incoming city listings reach item contacts and qualified listings stay in material browsing', () => {
  const city = donationDirectory.filter(site => site.dsnyObjectId)
  assert.ok(city.length > 0)
  assert.equal(new Set(city.map(site => site.dsnyObjectId)).size, city.length)
  assert.ok(city.every(site => site.sources?.some(url => /^https:\/\//.test(url))))
  const electronics = city.filter(site => donationMaterials(site).includes('Electronics'))
  const qualified = electronics.filter(site => site.dsnyGeneralOnly)
  const unqualified = electronics.filter(site => !site.dsnyGeneralOnly)
  assert.ok(qualified.length && unqualified.length)
  const full = new Set(methodDirectory('donate').byMaterial.get('Electronics').map(p => p.key))
  const laptop = new Set(methodDirectory('donate', [item('Laptop')]).places.map(p => p.key))
  for (const site of qualified) {
    assert.ok(full.has(site.id), site.name)
    assert.ok(!laptop.has(site.id), site.name)
  }
  for (const site of unqualified) assert.ok(laptop.has(site.id), site.name)
})

test('repair preserves listed wheelchair shops and item scope never substitutes unrelated facilities', () => {
  const repair = methodDirectory('repair', [item('Wheelchair')])
  assert.deepEqual(new Set(repair.places.map(place => place.site.name)), new Set(repairSites.map(site => site.name)))
  assert.ok(repair.places.every(place => place.site.address && !place.site.sample))
  assert.equal(methodDirectory('donate', [item('Mattress')]).places.length, 0)
  assert.equal(methodDirectory('disposal', [item('E-bike battery')]).places.length, 0)
  assert.equal(methodDirectory('repair', []).places.length, 0)
})
