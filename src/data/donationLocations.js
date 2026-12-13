import { SITES } from './sites'
import { donationByName } from './donate'

// The seed lists broad materials per category. Use the directory's more
// specific tags for each item before presenting a location as a contact lead.
const tagGroups = [
  ['Clothing/Personal Accessories', 'clothing shirts jeans coat backpack handbag baby-clothing'],
  ['Footwear', 'shoes'],
  ['Textile', 'linens towels curtains bedding'],
  ['Household Furniture', 'household-goods chair table desk bookshelf dresser lamp'],
  ['Kitchen Items', 'dishes cookware'],
  ['Appliances', 'small-appliance microwave'],
  ['Books/Media', 'books textbooks dvds vinyl-records'],
  ['Arts/Crafts', 'art-supplies'],
  ['Office Supplies', 'unused-notebooks office-supplies'],
  ['Electronics', 'laptop desktop-computer computer-monitor keyboard mouse printer scanner television tablet e-reader video-game-console smartphone'],
  ['Toys/Games', 'toys board-games puzzles stuffed-animal'],
  ['Baby Care', 'stroller'],
  ['Sports Equipment', 'bicycle basketball tennis-racket'],
  ['Musical Instruments', 'guitar keyboard-instrument'],
  ['Camping/Outdoor Equipment', 'camping-tent'],
  ['Tools/Equipment', 'hand-tools'],
  ['Lawn/Garden Supplies', 'garden-tools'],
  ['Building Products', 'usable-hardware reusable-lumber'],
  ['Storage Containers', 'storage-bins'],
  ['Food/Beverage', 'shelf-stable-food fresh-food'],
  ['Personal Care/Hygiene', 'unopened-toiletries'],
  ['Pet Care/Food', 'pet-food'],
  ['Cleaning Products', 'cleaning-products'],
  ['HealthCare', 'wheelchair crutches'],
]
const tags = new Map(tagGroups.flatMap(([tag, slugs]) => slugs.split(' ').map(slug => [slug, tag])))

// Some published directory materials have no corresponding item in the guide yet.
const sourceTags = new Set([...tags.values(), 'Office Furniture', 'Automotive'])
const equivalentTags = new Map([['Food', 'Food/Beverage'], ['Pet Care', 'Pet Care/Food']])
export const donationDirectory = SITES.filter(site => site.source === 'Donation sites sheet' || site.dsnyObjectId || site.layer === 'coat')

export function donationMaterials(site, itemSpecific = false) {
  if (site.layer === 'coat') return ['Coats']
  // The sheet contains both dropdown values and whole sentences with commas.
  // Only known source labels become facets. Each listing keeps its full acceptance text.
  const tokens = (site.sheetAccepts ?? site.accepts ?? '').split(',').map(value => value.trim())
  const sheetTags = tokens.map(value => equivalentTags.get(value) || value).filter(value => sourceTags.has(value))
  // A city's qualification (e.g. nonperishable food only) needs a closer item-level check.
  // Keep this intake evidence browsable in the general directory.
  if (itemSpecific && site.dsnyGeneralOnly) return []
  return [...new Set([...sheetTags, ...(site.dsnyMaterials || [])])]
}

const sitesByTag = new Map()
for (const site of donationDirectory) {
  for (const tag of donationMaterials(site, true)) {
    if (!sitesByTag.has(tag)) sitesByTag.set(tag, [])
    sitesByTag.get(tag).push(site)
  }
}

export function donationMaterialFor(name) {
  return tags.get(donationByName.get(name)?.slug)
}

export function donationLocations(name) {
  const sites = sitesByTag.get(donationMaterialFor(name)) || []
  // Coats: the current coat drive's drop-off sites come first.
  return donationByName.get(name)?.slug === 'coat' ? [...(sitesByTag.get('Coats') || []), ...sites] : sites
}
