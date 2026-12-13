import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { donationRule, mergeGuideItems, ruleMethod, sortGuideItems } from '../src/data/guideCatalog.js'
import { withManualItems } from '../src/data/manual-items.js'

const dataPath = name => new URL('../src/data/' + name, import.meta.url)
const readData = name => JSON.parse(readFileSync(dataPath(name), 'utf8'))
const donations = readData('donation.seed.json').items

test('sort keeps main categories in guide order and alphabetizes subcategories or all item names', () => {
  const items = readData('disposal.published.json').items
  const original = items.slice()
  const categories = [...new Set(items.map(i => i.category))]
  const sorted = sortGuideItems(items, 'subcategory', categories)
  assert.deepEqual([...new Set(sorted.map(i => i.category))], categories)
  const special = sorted.filter(i => i.category === 'Special waste')
  assert.equal(special[0].subcategory, 'Automotive waste')
  assert.deepEqual(special.filter(i => i.subcategory === 'Batteries').map(i => i.name),
    ['Alkaline battery', 'Button-cell battery', 'E-bike battery', 'Lithium-ion battery', 'Rechargeable battery'])
  const names = sortGuideItems(items, 'item', categories).map(i => i.name)
  assert.deepEqual(names, names.slice().sort(new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare))
  assert.deepEqual(items, original)
})

const catalogs = ['disposal.published.json']
if (existsSync(dataPath('disposal.preview.json'))) catalogs.push('disposal.preview.json')
for (const filename of catalogs) {
  test(filename + ' retains every disposal rule and merges every donation entry exactly once', () => {
    const base = withManualItems(readData(filename).items)
    const merged = mergeGuideItems(base, donations)
    const byId = new Map(merged.map(item => [item.id, item]))
    assert.equal(byId.size, merged.length)
    assert.equal(new Set(merged.map(item => item.name.toLowerCase())).size, merged.length)
    for (const item of base) {
      assert.deepEqual(byId.get(item.id)?.rules, item.rules, item.name)
      for (const rule of item.rules) assert.ok(ruleMethod(rule), 'Unclassified method: ' + rule.method)
    }
    const bySlug = new Map(merged.filter(item => item.donation).map(item => [item.donation.slug, item]))
    assert.equal(merged.filter(item => item.donation).length, donations.length)
    for (const record of donations) {
      const item = bySlug.get(record.slug)
      assert.deepEqual(item?.donation, record, record.slug)
      if (record.source_rule_id) assert.equal(donationRule(item)?.id, record.source_rule_id, record.slug)
    }
    assert.equal(bySlug.get('bookshelf').name, 'Bookcase')
    assert.ok(bySlug.get('bookshelf').aliases.includes('Bookshelf'))
    assert.ok(bySlug.get('wheelchair').methods.includes('repair'))
    assert.ok(bySlug.get('wheelchair').methods.includes('donate'))
    assert.ok(!bySlug.get('mattress').methods.includes('donate'))
  })
}

test('prohibited rules and donation cautions cannot create a positive filter match', () => {
  const prohibited = method => ({ id: method, method, status: 'prohibited' })
  const example = { name: 'Test item', slug: 'test-item', site_category: 'Specialized Donations' }
  const base = [{ id: 'old-id', name: example.name, rules: [prohibited('Donate'), prohibited('MGP Recycling')] }]
  const seed = [{ ...example, eligibility_display_key: 'category_example' }]
  const [item] = mergeGuideItems(base, seed)
  assert.equal(item.id, 'old-id')
  assert.deepEqual(item.methods, [])
  assert.equal(donationRule(item), undefined)
  assert.equal(item.rules.length, 2)
})
