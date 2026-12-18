import targetStores from './target-stores.generated.json' with { type: 'json' }
import retailers from './film-retailers.json' with { type: 'json' }
import { filmPrograms, filmSources } from './filmPrograms.js'

// Extend the existing KB by rule ID. These programs publish one acceptance
// policy for all their NYC sites. An ordinary store directory has no such policy.
const textileSource = 'https://www.nyc.gov/site/dsny/collection/get-rid-of/clothing-household-fabrics-accessories.page'
const specialSource = 'https://www.nyc.gov/site/dsny/what-we-do/programs/special-waste-drop-off.page'
const electronicsSource = 'https://www.nyc.gov/site/dsny/collection/get-rid-of/electronics.page'
const checked = '2026-12-12'
const stores = [...targetStores.map(store => ({ ...store, operator: 'Target' })), ...retailers]
const bronx = {
  id: 'dsny-textile-eastchester', name: 'DSNY Textile Drop-Off — Eastchester',
  type: 'Textile Drop-Off Site', operator: 'DSNY', borough: 'Bronx', address: '1635 East 233rd Street', zip: '10475',
  lat: 40.88853, lng: -73.826844, verified: checked, website: textileSource,
  coordinateSource: 'https://geosearch.planninglabs.nyc/v2/search?text=1635%20East%20233rd%20Street%2C%20Bronx%20NY%2010475',
}

// The city lists additional bulky textiles under "some" recyclers only.
// Do not assume that every textile bin takes rugs, luggage or stuffed toys.
export const binMaterials = new Set(['Clothing', 'Coat', 'Shoes', 'Hat', 'Gloves', 'Linens',
  'Towel', 'Curtains', 'Bedding', 'Fabric', 'Clean rags', 'Blanket', 'Comforter'])
const specialMaterials = new Set(['Alkaline battery', 'Button-cell battery', 'Car battery',
  'Passenger car tire', 'Short fluorescent tube'])

const textile = {
  type: bronx.type, source: textileSource, hours: 'Thursday–Saturday 8:00 AM–4:00 PM',
  notes: ['NYC residents only. Bring clean, dry, odorless textiles in bags.', 'Closed on legal holidays and during severe weather.'],
}
const special = {
  type: 'Special Waste Drop-Off Site', source: specialSource, hours: 'Tuesday–Saturday 9:00 AM–3:00 PM',
  notes: ['Bring proof of NYC residency. Household waste only. No businesses or commercial vehicles.',
    'Closed on legal holidays and during severe weather.'],
}

const smartBins = {
  type: 'Smart Composting Bin', operator: 'Department of Sanitation',
  source: 'https://www.nyc.gov/site/dsny/collection/residents/food-scrap-drop-off.page',
  hours: '24/7 with the NYC Compost app',
  notes: ['Find and unlock an available bin in the NYC Compost app. Never leave anything outside a bin.'],
}
const binRules = new Map([
  ['RULE_a601a91167f8', 'Pizza box'], ['RULE_7c3769488a6d', 'Paper plate'], ['RULE_1240dc318165', 'Plant waste'],
])

function programFor(item, rule) {
  if (rule.status === 'prohibited') return
  if (rule.method === 'Compost Drop-Off' && binRules.get(rule.id) === item.name) return smartBins
  if (rule.method === 'Textile Recycling' && binMaterials.has(item.name)) return textile
  if (rule.method === 'Electronics Recycling' && rule.sources.some(([url]) => url === electronicsSource)) return special
  if (rule.method === 'Special Waste Drop-Off' && specialMaterials.has(item.name)) return special
}

function supplement(item) {
  if (item.rules?.some(rule => programFor(item, rule) === smartBins)) {
    return { ...item, rules: item.rules.map(rule => {
      if (programFor(item, rule) !== smartBins) return rule
      const conditions = item.name === 'Plant waste' ? 'Plant waste, including houseplants and flowers'
        : item.name === 'Pizza box' ? 'Greasy, uncoated pizza boxes' : 'Greasy, uncoated paper plates'
      return { ...rule, title: 'Compost Drop-Off · Smart Composting Bins',
        summary: conditions + ' can go in a city Smart Composting Bin.',
        details: { ...rule.details, Conditions: conditions,
          Preparation: 'Find an available bin and unlock it with the free NYC Compost app. Never leave anything outside.',
          Restrictions: 'Community drop-off sites have separate rules.' },
        sources: [...rule.sources, [smartBins.source, 'Smart Composting Bins']] }
    }) }
  }
  if (item.id === 'ITEM_d32ce7bf0277') {
    const donation = {
      id: 'ruths-refuge-small-sofa', method: 'Donate', title: 'Donate a small sofa', status: 'conditional',
      summary: 'Ruth’s Refuge considers small sofas in good condition, including used ones.',
      details: {
        Conditions: 'Upholstered sofas must come from a smoke-free, pet-free home. Oversized furniture is excluded.',
        Preparation: 'Send photos and dimensions for approval. Arrange a Brooklyn drop-off appointment only after approval.',
        Restrictions: 'No walk-ins. Ask about paid moving assistance for eligible NYC donations.',
      },
      action: ['https://ruthsrefuge.org/donate-items', 'Ruth’s Refuge donation request'],
      reviewed: checked, sources: [],
    }
    return { ...item, aliases: [...item.aliases, 'sofas', 'couches'], rules: [donation, ...item.rules.map(rule =>
      rule.method === 'Bulk Collection' ? { ...rule,
        summary: 'Curbside pickup at your address. Use recycling day for mostly metal or plastic furniture and trash-only day for other sofas.' } : rule)] }
  }
  if (item.id === 'ITEM_ad2a542c84c7' || item.id === 'ITEM_12d264de09a5') {
    const fabric = item.id === 'ITEM_ad2a542c84c7'
    return { ...item, aliases: fabric ? [...item.aliases, 'fabric scraps', 'fabric remnants', 'sewing scraps', 'yardage', 'fabric bolts', 'bolts of fabric', 'leftover fabric'] : item.aliases,
      rules: item.rules.map(rule => rule.method === 'Textile Recycling' ? { ...rule, summary: fabric
        ? 'Use textile bins for loose fabric and clean rags. For unused fabric, including whole bolts, see FABSCRAP below.'
        : 'Donate wearable garments first. Clean, damaged clothes can still go to a DSNY textile bin.' } : rule) }
  }
  return item
}

export function withDropOffs(base) {
  const facilities = { ...base.facilities, [bronx.id]: bronx }
  for (const store of stores) {
    const program = filmPrograms[store.operator]
    const type = program.materials.length === 1 ? 'Plastic bag return' : 'Plastic bag & film return'
    facilities[store.id] = { ...store, type, filmDataset: program.dataset, callFirst: program.callFirst }
  }
  const matches = { ...base.matches }
  const items = base.items.map(supplement)
  for (const item of items) {
    for (const rule of item.rules || []) {
      if (rule.method === 'Retailer Take-Back' && rule.status !== 'prohibited' && filmSources(item.id).length) {
        const existing = matches[rule.id] || []
        const ids = new Set(existing.map(([id]) => id))
        matches[rule.id] = [...existing, ...stores.flatMap(store => {
          const program = filmPrograms[store.operator]
          if (ids.has(store.id) || !program.materials.includes(item.id)) return []
          return [[store.id, [program.note], program.source[0]]]
        })]
        continue
      }
      const program = programFor(item, rule)
      if (!program) continue
      const existing = matches[rule.id] || []
      const ids = new Set(existing.map(([id]) => id))
      const additional = Object.values(facilities).filter(site =>
        site.type === program.type && site.operator === (program.operator || 'DSNY') && !ids.has(site.id))
      const notes = [...program.notes, ...Object.values(rule.details).filter(Boolean)]
      matches[rule.id] = [...existing, ...additional.map(site => [site.id, notes, program.source, program.hours])]
    }
  }
  return { ...base, facilities, matches, items }
}
