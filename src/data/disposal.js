import { publicSearchItems, publicElectronicsSites } from './publicElectronics'
import published from './disposal.published.json'
import { withManualItems } from './manual-items'

const preview = import.meta.env?.MODE === 'guide-preview'
const previewFiles = import.meta.glob('./disposal.preview.json', { eager: true, import: 'default' })
const baseCatalog = (preview && previewFiles['./disposal.preview.json']) || published
// Add the hand-written items and search names from manual-items.js.
export const catalog = { ...baseCatalog, items: withManualItems(baseCatalog.items) }
export const guidePreview = preview && baseCatalog !== published
// Use the same guide UI for reviewed KB exports and the existing public rule book.
const publicGroups = [
  ['Electronics', 'Computers and accessories', ['laptop', 'cables']],
  ['Electronics', 'Screens and monitors', ['tv']],
  ['Special waste', 'Batteries', ['liion', 'aabattery']],
  ['Special waste', 'Paint and chemicals', ['latex', 'oilpaint', 'chemicals', 'motoroil']],
  ['Special waste', 'Light bulbs', ['bulbs']],
  ['Special waste', 'Gas cylinders', ['propane']],
  ['Special waste', 'Medical waste', ['sharps', 'meds']],
  ['Appliances', 'Cooling appliances', ['fridge', 'ac']],
  ['Appliances', 'Household appliances', ['bigmetal', 'smallapp']],
  ['Household goods', 'Furniture and bedding', ['furniture', 'mattress']],
  ['Household goods', 'Clothing and accessories', ['clothes']],
  ['Household goods', 'Reusable goods', ['housewares', 'bike']],
  ['Recyclables', 'Paper and cardboard', ['paper', 'cardboard', 'paper-cup']],
  ['Recyclables', 'Containers and packaging', ['cans', 'glass', 'plastic', 'plastic-cup']],
  ['Food and yard', 'Food and soiled paper', ['food', 'meat', 'pizza']],
  ['Food and yard', 'Yard waste', ['yard', 'tree']],
  ['Other waste', 'Packaging', ['bags', 'foam', 'foam-cup']],
  ['Other waste', 'Cooking oil', ['cookingoil']],
]
const publicGroupsById = new Map(publicGroups.flatMap(([category, subcategory, ids]) =>
  ids.map(id => [id, { category, subcategory }])))
const legacyGuideItems = publicSearchItems.map(item => ({
  ...item, ...(publicGroupsById.get(item.id) || { category: 'Other waste', subcategory: item.cat }),
}))
export const guideItems = catalog.items.length ? catalog.items : legacyGuideItems
export const itemsById = new Map([...legacyGuideItems, ...guideItems].map(item => [item.id, item]))
export const officialGuide = 'https://www.nyc.gov/site/dsny/collection/get-rid-of.page'

const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()
export function searchItems(items, query) {
  const terms = normalize(query).split(' ').filter(Boolean)
  return items.filter(item => {
    const text = normalize([item.name, ...item.aliases, item.category, item.subcategory].join(' '))
    return terms.every(term => text.includes(term))
  })
}

export function groupItems(items) {
  const categories = new Map()
  for (const item of items) {
    if (!categories.has(item.category)) categories.set(item.category, new Map())
    const subcategories = categories.get(item.category)
    if (!subcategories.has(item.subcategory)) subcategories.set(item.subcategory, [])
    subcategories.get(item.subcategory).push(item)
  }
  return categories
}

// Match item names inside questions. Keep broad terms (such as "cup") ambiguous.
export function journeyMatches(query, items = catalog.items) {
  const words = value => normalize(value).split(' ').map(word => word === 'batteries' ? 'battery' : word)
  const phrase = words(query).join(' ').trim()
  if (phrase.length < 2) return { options: [] }
  const cups = items.filter(item => item.cat === 'Cups')
  if (cups.length && /\bcups?\b/.test(phrase)) {
    const material = /\b(paper|plastic|foam|styrofoam)\b/.exec(phrase)?.[1]
    const item = cups.find(cup => cup.name.toLowerCase().includes(material === 'styrofoam' ? 'foam' : material))
    return item ? { item, options: [item] } : { options: cups }
  }
  const exact = items.filter(item => [item.name, ...item.aliases].some(name => words(name).join(' ') === phrase))
  if (exact.length === 1) return { item: exact[0], options: exact }
  // A question beginning with “can I” does not identify a metal can.
  const question = phrase.replace(/^(?:(?:where|how|what) )?can (?:i|we|you) /, '')
  const contained = items.filter(item => [item.name, ...item.aliases].some(name => {
    const label = words(name).join(' ')
    return label && !(label === 'can' && phrase.startsWith('can ') && !phrase.startsWith('can of ')) && (' ' + question + ' ').includes(' ' + label + ' ')
  }))
  if (contained.length) return { item: contained.length === 1 ? contained[0] : null, options: contained }
  const ignored = new Set('a an my the old it of in to after how where should i dispose can be been after finishing directly throw thrown bin trash this do with what donated repaired recycled or and disposable'.split(' '))
  const terms = words(query).filter(term => term.length > 1 && !ignored.has(term))
  // Container material, battery chemistry and computer type change the guidance.
  const generic = ['cup', 'battery', 'computer'].find(term => terms.includes(term))
  const candidates = generic ? [generic] : terms
  if (!candidates.length) return { options: [] }
  const options = items.filter(item => {
    const text = words([item.name, ...item.aliases].join(' ')).join(' ')
    return candidates.every(term => text.includes(term))
  })
  return { item: options.length === 1 ? options[0] : null, options }
}

export function matchingFacilities(itemId, ruleId) {
  const item = itemsById.get(itemId)
  const rule = item?.rules?.find(option => option.id === ruleId)
  if (!rule || rule.status === 'prohibited') return []
  if (ruleId.startsWith('public-electronics-')) return publicElectronicsSites(ruleId, catalog.facilities)
  const sites = new Map()
  for (const [id, notes, source, hours] of catalog.matches[ruleId] || []) {
    if (!sites.has(id)) sites.set(id, { ...catalog.facilities[id], notes: [], sources: [], serviceHours: [] })
    const site = sites.get(id)
    if (hours && !site.serviceHours.includes(hours)) site.serviceHours.push(hours)
    site.notes = [...new Set([...site.notes, ...notes])]
    if (source && !site.sources.includes(source)) site.sources.push(source)
  }
  return [...sites.values()]
}

// Autocomplete: items whose name or other names contain what was typed, best matches first.
export function suggestItems(items, query, limit = 6) {
  const text = normalize(query)
  if (text.length < 2) return []
  const scored = []
  for (const item of items) {
    const names = [item.name, ...(item.aliases || [])].map(normalize)
    let best = Infinity
    names.forEach((name, i) => {
      const alias = i > 0 ? 1 : 0
      if (name.startsWith(text)) best = Math.min(best, 0 + alias)
      else if ((' ' + name).includes(' ' + text)) best = Math.min(best, 2 + alias)
      else if (name.includes(text)) best = Math.min(best, 4 + alias)
    })
    if (best < Infinity) scored.push([best, item])
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map(([, item]) => item)
}

// Friendlier wording for rule statuses shown to visitors. The data itself keeps the original values.
const STATUS_LABELS = { conditional: 'optional' }
export const statusLabel = status => STATUS_LABELS[status] || status
