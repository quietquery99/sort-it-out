import medical from './medical.generated.json'
import { publicSearchItems, publicElectronicsSites } from './publicElectronics'
import published from './disposal.published.json'
import { withManualItems } from './manual-items'
import { matchItems } from './itemMatching'
export { searchItems, suggestItems, requestedMethodFor } from './itemMatching'
import { DONATE } from './donate'
import { itemMethods, mergeGuideItems } from './guideCatalog'
import { withBranchServices } from './branchServices'
import { withDropOffs } from './dropOffs'

export { methods, ruleMethod, donationRule } from './guideCatalog'

const preview = import.meta.env?.MODE === 'guide-preview'
const previewFiles = import.meta.glob('./disposal.preview.json', { eager: true, import: 'default' })
const baseCatalog = (preview && previewFiles['./disposal.preview.json']) || published
// Add the hand-written items and search names from manual-items.js.
export const catalog = withDropOffs({ ...baseCatalog, items: withManualItems(baseCatalog.items) })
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
export const guideItems = withBranchServices(mergeGuideItems(baseCatalog.items.length ? catalog.items : withManualItems(legacyGuideItems), DONATE))
export const categoryGroups = groupItems(guideItems)
export const guideItemByDonationSlug = new Map(guideItems.filter(item => item.donation).map(item => [item.donation.slug, item]))
const legacyEntries = legacyGuideItems.map(item => [item.id, { ...item, methods: itemMethods(item) }])
export const itemsById = new Map([...legacyEntries, ...guideItems.map(item => [item.id, item])])
export const officialGuide = 'https://www.nyc.gov/site/dsny/collection/get-rid-of.page'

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

export const journeyMatches = (query, items = guideItems) => matchItems(query, items)

export function matchingFacilities(itemId, ruleId) {
  const item = itemsById.get(itemId)
  const rule = item?.rules?.find(option => option.id === ruleId)
  if (!rule || rule.status === 'prohibited') return []
  if (rule.method === 'Medication Take-Back') {
    const sharps = rule.id === 'sharps-return'
    return (sharps ? medical.sharps : medical.medication).map(site => ({ ...site,
      type: sharps ? 'Sharps collection' : 'Medical Waste Drop-Off Location',
      sources: ['https://data.cityofnewyork.us/d/edk2-vkjh'], serviceHours: site.hours ? [site.hours] : [],
      accepts: sharps ? 'Household sharps only. Call ahead.' : 'Household medicines. Confirm eligibility before visiting.' }))
  }
  if (rule.operatorService) return rule.sites.filter(site => Number.isFinite(site.lat) && Number.isFinite(site.lng))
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

// Friendlier wording for rule statuses shown to visitors. The data itself keeps the original values.
const STATUS_LABELS = { conditional: 'optional' }
export const statusLabel = status => STATUS_LABELS[status] || status
