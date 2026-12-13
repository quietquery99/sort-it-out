// These are browsing groups. Each rule keeps its original method, status and conditions.
export const methods = [
  { id: 'donate', label: 'Donate', rules: ['Donate'] },
  { id: 'recycle', label: 'Recycle', rules: ['Electronics Recycling', 'MGP Recycling', 'Paper Recycling', 'Textile Recycling', 'Specialized Recycling'] },
  { id: 'take-back', label: 'Take-back', rules: ['Manufacturer Take-Back', 'Retailer Take-Back', 'Medication Take-Back'] },
  { id: 'disposal', label: 'Trash & special waste', rules: ['Regular Trash', 'Special Waste Drop-Off', 'SAFE Disposal Event'] },
  { id: 'compost', label: 'Compost', rules: ['Curbside Composting', 'Compost Drop-Off', 'Permitted Compost Facility'] },
  { id: 'collection', label: 'Collection', rules: ['Appointment-Based Collection', 'Private Collection', 'Bulk Collection', 'Report for Removal'] },
  { id: 'repair', label: 'Repair', rules: ['Repair'] },
  { id: 'reuse', label: 'Reuse or resell', rules: ['Reuse', 'Resell'] },
]

const methodByName = new Map(methods.flatMap(({ id, rules }) => rules.map(name => [name, id])))
export const ruleMethod = rule => methodByName.get(rule.method)

const alphabet = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

// Preserve the category bar's order even when search removes its first few items.
export function sortGuideItems(items, sort, categories) {
  const rank = new Map([...categories].map((name, i) => [name, i]))
  return [...items].sort((a, b) => {
    if (sort === 'subcategory') {
      const group = rank.get(a.category) - rank.get(b.category) || alphabet.compare(a.subcategory, b.subcategory)
      if (group) return group
    }
    return alphabet.compare(a.name, b.name)
  })
}

const streamMethods = {
  org: 'compost', mgp: 'recycle', pap: 'recycle', ecy: 'recycle', don: 'donate',
  safe: 'disposal', trash: 'disposal', store: 'take-back', bulk: 'collection',
}

export function donationRule(item) {
  const eligible = item.rules?.filter(rule => ruleMethod(rule) === 'donate' && rule.status !== 'prohibited') || []
  return eligible.find(rule => rule.id === item.donation?.source_rule_id) || eligible[0]
}

export function itemMethods(item) {
  const ids = new Set((item.rules || []).filter(rule => rule.status !== 'prohibited').map(ruleMethod))
  if (item.steps && streamMethods[item.stream]) ids.add(streamMethods[item.stream])
  // A seed entry can describe ordinary donation being unsuitable (e.g. a mattress).
  // Directory categories and alternative suggestions are never treated as item-level rules.
  if (item.donation && item.donation.eligibility_display_key !== 'not_standard' &&
      !item.rules?.some(rule => ruleMethod(rule) === 'donate' && rule.status === 'prohibited')) {
    ids.add('donate')
  }
  return methods.map(method => method.id).filter(id => ids.has(id))
}

// When the two sources use different names for one guide entry, keep the existing item ID.
// Broad entries such as Books remain distinct from material-specific items such as Hardcover book.
const equivalentNames = {
  bookshelf: 'Bookcase', towels: 'Towel', 'vinyl-records': 'Vinyl record',
  'unused-notebooks': 'Notebook', 'leftover-paint': 'Paint', 'prescription-medication': 'Unwanted medication',
}

// Resident-facing categories for entries that exist only in the donation directory.
const directoryGroups = {
  'Clothing & Accessories': ['Household goods', 'Clothing and textiles'],
  'Furniture & Home Goods': ['Household goods', 'Home furnishings and kitchenware'],
  'Books, Media & School Supplies': ['Household goods', 'Books, media and school supplies'],
  'Electronics & Appliances': ['Electronics', 'Devices and accessories'],
  'Toys & Baby Items': ['Household goods', 'Toys and baby items'],
  'Sports, Music & Hobbies': ['Household goods', 'Sports, music and hobbies'],
  'Tools & Building Materials': ['Household goods', 'Tools and building materials'],
  'Food & Daily Essentials': ['Food and yard', 'Food and pantry items'],
  'Specialized Donations': ['Household goods', 'Mobility equipment'],
}
const directoryGroupBySlug = {
  'small-appliance': ['Appliances', 'Household appliances'],
  'unopened-toiletries': ['Household goods', 'Household supplies'],
  'cleaning-products': ['Household goods', 'Household supplies'],
  'prescription-medication': ['Special waste', 'Medication and sharps'],
  'leftover-paint': ['Special waste', 'Paint and household chemicals'],
}

const nameKey = name => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function mergeGuideItems(baseItems, donations) {
  const items = baseItems.map(item => ({ ...item }))
  const byRule = new Map()
  const byName = new Map()
  const byAlias = new Map()
  for (const item of items) {
    byName.set(nameKey(item.name), item)
    for (const rule of item.rules || []) {
      if (ruleMethod(rule) === 'donate') byRule.set(rule.id, item)
    }
    // Legacy keywords are search terms, not identity matches (e.g. "plastic").
    if (item.keywords) continue
    for (const alias of item.aliases || []) {
      const key = nameKey(alias)
      if (byAlias.get(key) !== item) byAlias.set(key, byAlias.has(key) ? null : item)
    }
  }

  for (const donation of donations) {
    const key = nameKey(donation.name)
    const match = byRule.get(donation.source_rule_id) || byName.get(key) ||
      byName.get(nameKey(equivalentNames[donation.slug] || '')) || byAlias.get(key)
    if (match && !match.donation) {
      match.donation = donation
      if (key !== nameKey(match.name)) match.aliases = [...new Set([...(match.aliases || []), donation.name])]
    } else {
      const [category, subcategory] = directoryGroupBySlug[donation.slug] ||
        directoryGroups[donation.site_category] || ['Household goods', donation.site_category]
      items.push({ id: `donation-${donation.slug}`, name: donation.name, aliases: [], category, subcategory, rules: [], donation })
    }
  }
  return items.map(item => ({ ...item, methods: itemMethods(item) }))
}
