import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'
import { withManualItems } from '../src/data/manual-items.js'
import { filterShops, shopIndex, sourceLink } from '../src/data/shopDirectory.js'

const json = filename => JSON.parse(readFileSync(new URL('../src/data/' + filename, import.meta.url), 'utf8'))
const shops = shopIndex(json('shop-directory.generated.json').shops)
let server, options, guideItems
before(async () => {
  server = await createServer({ mode: 'guide-preview', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  options = await server.ssrLoadModule('/src/lib/guideOptions.js')
  guideItems = (await server.ssrLoadModule('/src/data/disposal.js')).guideItems
})
after(() => server?.close())

test('every prohibited choice gives specific guidance without a location or collection link', () => {
  let warnings = 0
  for (const item of guideItems) {
    for (const option of options.guideOptions(item)) {
      if (option.rule?.status !== 'prohibited') continue
      warnings++
      const fields = Object.fromEntries(options.optionFacts(option))
      assert.ok(fields['DSNY rule'] && fields['What to do instead'], item.name)
      assert.ok(!fields.Conditions)
      assert.deepEqual(options.optionPlaces(item, option), [])
      const links = options.optionLinks(option)
      assert.ok(links.length && links.every(([url]) => ['portal.311.nyc.gov', 'www.nyc.gov'].includes(new URL(url).hostname)))
    }
  }
  assert.equal(warnings, 21)
})

test('preserves original IDs, methods, sources and statuses and adds independent routes', () => {
  const original = json('disposal.published.json').items
  const updated = withManualItems(original)
  const byId = new Map(updated.map(item => [item.id, item]))
  for (const item of original) {
    const { rules } = byId.get(item.id)
    for (const rule of item.rules) {
      const copy = rules.find(r => r.id === rule.id)
      assert.equal(copy.status, rule.status)
      assert.equal(copy.method, rule.method)
      for (const [source] of rule.sources) assert.ok(copy.sources.some(([url]) => url === source))
    }
  }
  const ids = updated.flatMap(item => item.rules.map(rule => rule.id))
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(ids.filter(id => id.includes('-dsny-')).length, 8)
})

test('guide field headings are unique and preserve donation restrictions from both sources', () => {
  for (const item of guideItems) {
    for (const option of options.guideOptions(item)) {
      const facts = options.optionFacts(option)
      assert.equal(new Set(facts.map(([field]) => field)).size, facts.length)
      if (item.name === 'Computer monitor' && option.donation) {
        const { Restrictions } = Object.fromEntries(facts)
        assert.ok(Restrictions.includes(option.rule.details.Restrictions))
        assert.ok(Restrictions.includes(option.donation.caution))
      }
    }
  }
})

test('battery chemistry and e-bike eligibility affect the options in Home and Disposal', () => {
  const choices = name => options.guideOptions(guideItems.find(i => i.name === name), 'take-back')
  for (const name of ['Rechargeable battery', 'Lithium-ion battery']) {
    const [store] = choices(name)
    assert.equal(store.title, 'In-store drop-off')
    assert.match(store.rule.details['If a store refuses'], /1-800-847-7332/)
    assert.match(store.rule.details['Return limits'], /10 per person/)
    assert.equal(options.optionLinks(store)[0][0], 'https://batterynetwork.org/Locator/')
    const [warning] = options.guideOptions(guideItems.find(i => i.name === name), 'disposal', 'Can this go in the trash?')
    assert.equal(warning.rule.status, 'prohibited')
    const item = guideItems.find(i => i.name === name)
    assert.equal(options.guideOptions(item, 'recycle', 'Where can I recycle it?')[0].title, 'In-store drop-off')
    assert.equal(options.guideOptions(item, 'recycle', 'Can I put it in the recycling bin?')[0].rule.status, 'prohibited')
  }
  assert.match(choices('E-bike battery')[0].rule.details.Conditions, /voluntary/)
  const alkaline = choices('Alkaline battery')
  assert.equal(alkaline.find(x => x.title === 'Regular Trash').rule.status, 'permitted')
  assert.ok(!alkaline.some(x => x.method === 'take-back'))
  assert.match(alkaline.find(x => x.title === 'Special Waste Drop-Off').rule.details.Preparation, /untaped/)
  assert.match(choices('Car battery')[0].rule.details['Return limits'], /two per person/)
})

test('every exported record has a source and stays out of item-specific acceptance', () => {
  const records = shops.flatMap(shop => shop.records)
  assert.equal(records.length, 5267)
  assert.equal(new Set(records).size, records.length)
  assert.equal(shops.length, 4943)
  assert.equal(new Set(shops.map(shop => shop.id)).size, shops.length)
  assert.ok(records.every(id => sourceLink(id)[0].startsWith('https://')))
  assert.ok(shops.every(s => Number.isFinite(s.lat) && Number.isFinite(s.lng) && s.borough))
  const leadIds = new Set(records)
  for (const item of guideItems) for (const option of options.guideOptions(item)) {
    assert.ok(!options.optionPlaces(item, option).some(p => leadIds.has(p.site.id)))
  }
})

test('the three shop filters overlap and support borough, specialty and ZIP search', () => {
  const find = (type, extra) => filterShops(shops, { type, query: '', ...extra })
  assert.equal(find('all').length, 4943)
  assert.equal(find('repair').length, 1189)
  assert.equal(find('resale').length, 3920)
  assert.equal(find('thrift').length, 148)
  assert.ok(find('repair').some(shop => shop.types.includes('resale')))
  const subset = find('repair', { borough: 'Brooklyn', label: 'Shoe repair', query: '11217' })
  assert.ok(subset.length && subset.every(s => s.zip === '11217' && s.labels.includes('Shoe repair')))
  assert.equal(find('resale', { query: 'no such address 00000' }).length, 0)
})
