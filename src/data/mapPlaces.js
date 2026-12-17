import { brooklynReview } from './brooklyn'
import locationEdits from './location-edits.json'
import { searchIntent, canonicalName } from './itemMatching'
import { compostVenue, smartBin, venues } from './compostVenues'
import { donateOrResell } from './terms.js'
import { SITES } from './sites'
import { methodDirectory } from './methodPlaces'
import { mapMethods, communityDropOffs } from './mapOptions'
export { mapMethods, sources, communityDropOffs } from './mapOptions'
import { categoryGroups, itemsById, guideItems } from './disposal'
import { hasCoordinates } from '../lib/guideOptions'
import { communityListing } from './communityListings'
import { givePlace, givePlaces, programPlaces, isGiving, itemGroup, movedTopics, serviceDatasets, shopRecords, locationType } from './mapFacets'
import electronics from './electronics-directory.generated.json'

// Only the visible map filters change. Older Other waste links still resolve through restoreMapFilter.
export const mapSections = [...categoryGroups.keys()].filter(label => label !== 'Recyclables' && label !== 'Other waste')

export const programMethod = { id: 'programs', label: 'Ongoing events & programs' }
export const browseMethods = mapMethods.filter(m => m.id !== 'reuse')
  .map(m => m.id === 'donate' ? { id: 'give', label: donateOrResell } : m)
  .concat(programMethod)
export const foodMethods = browseMethods.map(m => m.id === 'give' ? { ...m, label: 'Donate food' } : m)
export const methodColors = {
  give: '#b33674', recycle: '#21834f', 'take-back': '#126dac', disposal: '#af6300',
  compost: smartBin.color, repair: '#6741be', goods: '#bd4c20',
  programs: '#00747b',
}
// Group pins and legend entries by the combined action, keeping each listing's own icon.
const methodSymbols = Object.fromEntries(browseMethods.map(({ id, label }) => [id, { label, color: methodColors[id] }]))
export const displayMethod = service => service.browseMethod === 'programs' ? 'programs' : service.method
export const mapSymbol = row => row.site.venue ? venues[row.site.venue]
  : row.site.type === 'Smart Composting Bin' ? smartBin : methodSymbols[row.services[0].browseMethod]

// Combined methods can have several pin colors. Count mapped branches only,
// independent of zoom level and the order of the visible list.
export function mostCommonPinColor(rows) {
  const counts = new Map()
  for (const row of rows) {
    if (!row.mapped) continue
    const { color } = mapSymbol(row)
    counts.set(color, (counts.get(color) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
}

export const textilesSource = 'https://www.nyc.gov/site/dsny/collection/get-rid-of/clothing-household-fabrics-accessories.page'
export const electronicsSource = 'https://data.cityofnewyork.us/Environment/Electronics-Drop-Off-Locations-in-NYC/wshr-5vic'

const categories = {
  donate: {
    'Clothing & shoes': ['Clothing / Personal Accessories', 'Footwear'],
    Textiles: ['Textile'],
    'Coat drive': ['Coats'],
    Food: ['Food / Beverage'],
    Furniture: ['Household Furniture', 'Office Furniture', 'Sofa'],
    'Home & tools': ['Kitchen Items', 'Storage Containers', 'Cleaning Products', 'Office Supplies',
      'Tools / Equipment', 'Building Products', 'Lawn / Garden Supplies'],
    Electronics: ['Electronics', 'Appliances'], Automotive: ['Automotive'],
    'Books & media': ['Books / Media'], 'Arts & music': ['Arts / Crafts', 'Musical Instruments'],
    'Toys & sports': ['Toys / Games', 'Sports Equipment', 'Camping / Outdoor Equipment'],
    'Care supplies': ['HealthCare', 'Personal Care / Hygiene', 'Baby Care', 'Pet Care / Food'],
  },
  'take-back': {
    Paint: ['House paint', 'Stain', 'Varnish'], Medication: ['Expired medication', 'Unwanted medication'], Sharps: ['Household sharps'],
    'Plastic bags & film': ['Plastic bag', 'Plastic wrap and film', 'Bubble wrap'],
  },
  disposal: {
    Batteries: ['Rechargeable battery', 'Lithium-ion battery', 'Alkaline battery', 'Button-cell battery', 'Car battery'],
    Tires: ['Car tire', 'Passenger car tire'],
    'Motor oil & fluids': ['Motor oil', 'Motor oil filter', 'Transmission fluid'],
    'Light bulbs': ['Compact fluorescent light bulb', 'Short fluorescent tube'], Paint: ['Latex paint'],
  },
  compost: { [smartBin.label]: ['Food scraps', 'Plant waste', 'Paper plate', 'Pizza box'] },
  repair: {
    'Electronics & appliances': ['Electronics & appliances'],
    'Phones & computers': ['Laptop', 'Desktop computer', 'Tablet', 'Mobile phone', 'Computer repair', 'Computer shop', 'Phone repair'],
    Bicycles: ['Bicycle shop'], Shoes: ['Shoe repair'], Wheelchairs: ['Wheelchair'], 'General repair': ['Repair shop'],
  },
  reuse: {
    'Secondhand dealers': ['Secondhand dealer'], 'Thrift & consignment': ['Thrift & consignment', 'Secondhand shop', 'Charity shop'],
    'Clothing resale': ['Clothing'], 'Book resale': ['Hardcover book', 'Paperback book'],
    'Music & movies': ['CD', 'DVD or Blu-ray disc', 'Vinyl record'],
  },
}
// A family is the resident-facing category. Its narrower topics retain the original
// service evidence, so a place selling used books need not accept book donations.
export const compostTypes = [communityDropOffs, smartBin.label]
export const foodFamily = 'Food & beverages'
export const families = {
  'Clothing & textiles': ['Textiles', 'Clothing & shoes', 'Clothing resale', 'Coat drive', 'Shoes'],
  'Electronics & appliances': ['Electronics', 'Electronics & appliances', 'Phones & computers', 'Audio equipment'],
  Furniture: ['Furniture'], 'Household goods': ['Home & tools', 'Jewelry', 'General repair'],
  'Books & hobbies': ['Books & media', 'Book resale', 'Music & movies', 'Arts & music', 'Toys & sports'],
  [foodFamily]: ['Food', ...compostTypes],
  'Health & care': ['Care supplies', 'Medication', 'Sharps', 'Wheelchairs'],
  'Bikes & auto': ['Bicycles', 'Automotive', 'Tires', 'Motor oil & fluids'],
  'Special waste': ['Batteries', 'Light bulbs', 'Paint'],
  'Plastic bags & film': ['Plastic bags & film'],
  'Secondhand shops': ['Secondhand dealers', 'Thrift & consignment'],
}
const familyByTopic = new Map(Object.entries(families).flatMap(([family, topics]) => topics.map(topic => [topic, family])))
export const familyOf = category => familyByTopic.get(category) || category || ''

export function restoreProgramFilter(filter) {
  if (!isGiving(filter.method) || filter.donation || filter.ruleId) return filter
  if (filter.category === 'Coat drive') return { ...filter, method: 'programs', place: 'drive', category: '' }
  if (programPlaces[filter.place] || filter.source === 'coats') return { ...filter, method: 'programs' }
  return filter
}

// Older links stored the compost location type in the item subcategory.
export function restoreFoodFilter(filter) {
  const { family, topic, category } = filter
  const location = compostTypes.find(type => type === topic || type === category)
  if (filter.section === 'Other waste' && (filter.method === 'compost' || location || topic === 'Plant waste')) {
    return { ...filter, method: 'compost', section: 'Food and yard', family: '', topic: '',
      category: topic === 'Plant waste' ? smartBin.label : location || '' }
  }
  if (family === 'Food scraps & compost' || location) {
    return { ...filter, method: 'compost', family: family ? foodFamily : '', topic: '', category: location || '' }
  }
  if (family === 'Food & compost' || topic === foodFamily) {
    return { ...filter, family: foodFamily, topic: '' }
  }
  return filter
}

export function restoreMapFilter(saved) {
  const filter = restoreProgramFilter(restoreFoodFilter(saved))
  if (filter.section !== 'Other waste') return filter
  const section = movedTopics.get(filter.topic || filter.category) ||
    (filter.method === 'disposal' ? 'Special waste' : 'Household goods')
  return { ...filter, section }
}

const categoryByMethod = Object.fromEntries(Object.entries(categories).map(([method, groups]) =>
  [method, new Map(Object.entries(groups).flatMap(([category, tags]) => tags.map(tag => [tag, category])))]))
const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const nameKey = name => {
  const key = normalize(name.replace(/\s+\([^()]+\)$/, '')).replace(/\s+(inc|llc|corp)$/, '').replaceAll(' ', '')
  // The license names include a branch suffix that the operator puts in parentheses.
  return ({ ubreakifixdowntownbrooklyn: 'ubreakifix', beaconsclosetiii: 'beaconscloset',
    mrfixsmithgreenpoint: 'mrfixsmith', ifixscreenswilliamsburg: 'ifixscreenscom' })[key] || key
}
const streetKey = address => normalize(address.split(',')[0]).replace(/\b(street|avenue|road)\b/g,
  word => ({ street: 'st', avenue: 'ave', road: 'rd' })[word])
const branchKey = site => site.name && site.address && site.borough &&
  [site.borough, nameKey(site.name), streetKey(site.address)].join('|')

function serviceFields(method, material, source, terms, group) {
  const category = group || categoryByMethod[method === 'goods' ? 'donate' : method]?.get(material) || material || 'Confirm with provider'
  const family = familyOf(category)
  return { method, material, source, category, family, text: normalize([category, material, ...terms].join(' ')) }
}

// A license, a store type or an offer of goods is not an intake list. Only
// use explicit accepted tags from the donateNYC thrift export for shop rows.
function itemGroups(service, shop) {
  if (service.family !== 'Secondhand shops') return [itemGroup(service.family, service.category, service.material, itemsById.get(service.itemId))]
  if (service.material !== 'Thrift & consignment' || !shop.accepts) return []
  const tags = shop.accepts.split(',').map(tag => tag.trim().replace('/Furnishings', '')
    .replace('Storage/Haulage Containers', 'Storage Containers').replace('Office Supplies/Stationary', 'Office Supplies')
    .replaceAll('/', ' / '))
  return tags.flatMap(tag => {
    const category = categoryByMethod.donate.get(tag)
    return category ? [itemGroup(familyOf(category), category, tag)] : []
  })
}

// Legal names on licenses and public shop names in the other directories.
// An alias identifies an operator only. Never use it as a branch identifier.
const retailAliases = new Map([
  ['2ndstreetusa', '2ndstreet'], ['buffaloexchangeltd', 'buffaloexchange'],
  ['crossroadstradingco', 'crossroadstrading'], ['laboutiqueresaleconsignments', 'laboutiqueresale'],
  ['remixmarketnyc', 'remixmarket'], ['nothingnewthriftshopstatenisland', 'nothingnewthriftshop'],
  ['goodwillnynj', 'goodwill'], ['goodwillindustriesofgreaternewyorknorthernnewjersey', 'goodwill'],
  ['goodwilloutletstoredonationcenter', 'goodwill'], ['hourchildrensfancythrift', 'fancythrift'],
  ['everythinggoesthriftvintageclothing', 'everythinggoes'],
  ['thirdavethriftshop', '3rdavenuethrift'], ['myuniquethriftbronx', 'uniquethrift'],
  ['myuniquethriftjamaica', 'uniquethrift'],
])
function retailName(site) {
  const key = nameKey(site.name)
  const url = site.website || site.href
  if (key.endsWith('store') && /^https?:\/\/(www\.)?goodwillnynj\.org(\/|$)/i.test(url)) return 'goodwill'
  if (key.endsWith('thriftshop') && (key.startsWith('housingworks') ||
      /^https?:\/\/(www\.)?housingworks\.org\//i.test(url))) return 'housingworks'
  return (retailAliases.get(key) || key).replace(/thrift(shop|store)$/, 'thrift')
}

// City licenses and DSNY use different legal names and street abbreviations.
function directoryKey(site) {
  if (!site.address) return
  const operator = retailName(site).replace(/^thesalvationarmy(ofgreaternewyork)?$/, 'salvationarmy')
    .replace(/^staplestheoff?icesuperstore$/, 'staples')
    .replace(/^bestbuystores?(\d+|lp)?$/, 'bestbuy').replace(/^microcenterccorporation$/, 'microcenter')
  const street = streetKey(site.address.split('(')[0].replace(/^(\d+)-(\d+)/, '$1$2'))
    .replace(/^103 west 25th steet$/, '103 west 25th st')
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\b(west|east|boulevard|terrace)\b/g,
      part => ({ west: 'w', east: 'e', boulevard: 'blvd', terrace: 'ter' })[part])
    .replace(/\bplace$/, 'pl').replace(/\blane$/, 'ln')
    .replace(/^1 12 st extension$/, '1 12 st')
  return [site.borough, operator, street].join('|')
}

function combineShop(target, row) {
  const other = target.shop
  target.shopNames ??= []
  target.shopNames.push(row.shop.name)
  target.shop = other ? { ...row.shop, ...other, records: [...other.records, ...row.shop.records] } : row.shop
  target.services.push(...row.services)
}

// Approximate meters between NYC directory pins, after matching operator and borough.
const pinDistance = (a, b) => Math.hypot((a.lat - b.lat) * 111000, (a.lng - b.lng) * 84500)

// Preserve the guide's original branch key and all service-specific sources.
function joinShops(rows) {
  const indexed = new Map()
  const keep = []
  for (const row of rows) {
    const key = directoryKey(row.site)
    const target = key && indexed.get(key)
    if (target && row.shop === row.site && row.shop && row.services.some(s => s.method === 'reuse') &&
        retailName(target.site) === retailName(row.site) &&
        pinDistance(row.site, target.site) <= 150) {
      combineShop(target, row)
      continue
    }
    if (key) indexed.set(key, indexed.has(key) ? null : row)
    keep.push(row)
  }
  return keep
}

// Some OSM pins have no street number. Attach only an unambiguous matching
// retailer within 30 m, never two numbered addresses or just two tenants.
function joinUnnumberedPins(rows) {
  const numbered = site => /^\d+(-\d+)?\s/.test(site.address)
  const byName = new Map()
  const pins = []
  for (const row of rows) {
    if (givePlace(row) !== 'secondhand') continue
    if (numbered(row.site)) {
      const key = retailName(row.site)
      if (!byName.has(key)) byName.set(key, [])
      byName.get(key).push(row)
    } else if (!/^\d+$/.test(row.site.address) && row.shop === row.site && row.shop.records.every(id => id.startsWith('osm:'))) pins.push(row)
  }
  const matched = new Set()
  for (const pin of pins) {
    const { site } = pin
    const candidates = (byName.get(retailName(site)) || []).filter(({ site: branch }) =>
      site.borough === branch.borough && pinDistance(site, branch) <= 30)
    if (candidates.length === 1) {
      combineShop(candidates[0], pin)
      matched.add(pin)
    }
  }
  return rows.filter(row => !matched.has(row))
}

const textileMethods = {
  'Collection bin': 'recycle', 'Market collection': 'recycle', Nonprofit: 'donate',
  'Retail take-back': 'take-back', 'Thrift & consignment': 'reuse',
}

function addDirectories(rows, textiles) {
  const index = new Map()
  function register(row) {
    const key = directoryKey(row.site)
    if (key) index.set(key, index.has(key) ? null : row)
  }
  for (const row of rows) register(row)
  function branch(site, key) {
    const candidate = index.get(directoryKey(site))
    const same = candidate && pinDistance(site, candidate.site) <= 150
    if (same) return candidate
    const row = { key, site, services: [] }
    rows.push(row)
    register(row)
    return row
  }
  for (const site of electronics) {
    const row = branch(site, 'ewaste:' + site.records[0])
    row.electronics = site
    row.services.push(serviceFields('recycle', 'Electronics', 'electronics', [site.name, site.address, site.zip, 'e-waste']))
  }
  for (const site of textiles) {
    const row = branch(site, site.id)
    for (const intake of site.services) {
      const method = textileMethods[intake.kind]
      for (const material of intake.materials.length ? intake.materials : ['Check with store']) {
        const fields = serviceFields(method, material, 'textiles', [site.name, site.address, intake.kind, intake.accepts], 'Textiles')
        row.services.push({ ...fields, intake, site })
      }
    }
  }
}

// Keep guide relationships separate from general shop listings, even at a shared branch.
export function mapDirectory(shops, textiles = [], places = methodDirectory().places, edits = locationEdits) {
  const byCityId = new Map()
  const byBranch = new Map()
  const rows = places.map(({ key, site, services }) => {
    const listing = services.some(s => s.directory && !s.material) && communityListing(site)
    if (listing) {
      const { method, materials, category, note, sourceUrl, ...updates } = listing
      site = { ...site, ...updates, listingNote: note, sources: [sourceUrl, updates.website, updates.coordinateSource].filter(Boolean) }
      services = services.flatMap(s => !s.directory || s.material ? [s] :
        materials.map(material => ({ ...s, site, material, listingMethod: method, listingTopic: category })))
    }
    const row = { key, site, services: services.map(service => {
      const source = service.directory ? 'donation' : site.type ? 'facility' : 'program'
      const special = site.type === 'Special Waste Drop-Off Site'
      const group = (special || service.ruleId?.startsWith('ubreakifix-')) && service.method === 'recycle' ? 'Electronics'
        : site.type === 'Textile Drop-Off Site' || (service.method === 'recycle' && service.material === 'Fabric') ? 'Textiles' : null
      const method = special ? 'disposal' : service.listingMethod || service.method
      return { ...service, guideMethod: service.method, ...serviceFields(method, service.material, source,
        [service.itemName, site.type, service.itemName === 'Sofa' ? 'couch' : null], service.listingTopic || group) }
    }) }
    if (site.dsnyObjectId) byCityId.set(String(site.dsnyObjectId), row)
    const branch = branchKey(site)
    // An ambiguous address match cannot establish that two records are one shop.
    if (branch) byBranch.set(branch, byBranch.has(branch) ? null : row)
    return row
  })

  for (const shop of shops) {
    const id = shop.records.find(record => record.startsWith('dsny:'))?.slice(5)
    const city = id && byCityId.get(id)
    // The city can reassign OBJECTIDs between snapshots. Require nearby coordinates too.
    const same = (city && Math.abs(shop.lat - city.site.lat) < 0.001 && Math.abs(shop.lng - city.site.lng) < 0.001)
      ? city : byBranch.get(branchKey(shop))
    let row = same && !same.shop ? same : null
    if (!row) {
      row = { key: shop.records[0], site: shop, services: [] }
      rows.push(row)
    }
    row.shop = shop
    for (const label of shop.labels) {
      const method = categoryByMethod.reuse.has(label) ? 'reuse' : 'repair'
      row.services.push({ ...serviceFields(method, label, 'shop', [shop.name, shop.address, shop.accepts]),
        records: shopRecords(shop, label) })
    }
  }
  // The food-scrap export overlaps the citywide smart-bin inventory. Keep community
  // schedules separate and never inherit the bins' paper, meat or dairy policy.
  const bins = new Map(rows.filter(r => r.site.type === 'Smart Composting Bin')
    .map(r => [[r.site.lat, r.site.lng].join(), r]))
  for (const site of SITES) {
    if (site.layer !== 'compost' || site.sample) continue
    const bin = bins.get([site.lat, site.lng].join())
    if (bin && /app to access bins/i.test(site.accepts)) {
      bin.scrapId = site.id
      continue
    }
    const venue = compostVenue(site.name)
    const source = site.siteSlug ? 'les-compost' : 'scraps'
    const service = serviceFields('compost', 'Food scraps', source, [site.name, site.address, venues[venue].label], communityDropOffs)
    rows.push({ key: site.id, site: { ...site, venue, closed: /temporarily closed/i.test(site.name) }, services: [service] })
  }
  const branches = joinShops(rows)
  addDirectories(branches, textiles)
  const joined = joinUnnumberedPins(branches)
  for (const [key, edit] of Object.entries(edits)) {
    if (!edit.method) continue
    const {site,method,section,material} = edit
    const service = serviceFields(method,material,'operator',[section],section)
    service.local = { family:section, sections:[section], topic:material, detail:material }
    joined.push({key,site,services:[service]})
  }
  const directory = joined.filter(row=>!edits[row.key]?.paused).map(row => {
    const update = edits[row.key]?.site
    const review = brooklynReview(update ? {...row, site:{...row.site,...update}} : row)
    if (review || update) row = {...row,site:{...row.site,...review,...update}}
    const { site } = row
    const place = givePlace(row)
    const program = programPlaces[place]
    // Keep old store names searchable across all services of the same branch.
    const aliases = new Set([row.shop?.name, ...(row.shopNames || [])])
    // Don't make every licensed dealer a search match for "thrift".
    const placeTerms = place === 'secondhand' ? 'secondhand shops' : program || givePlaces[place]
    for (const service of row.services) {
      if (service.intake) aliases.add(service.site.name)
      // Keep the original donation method for item guides, but count each
      // service under only one of the two public browsing options.
      service.browseMethod = isGiving(service.method) ? (program ? 'programs' : 'give') : service.method
      service.locationType = locationType(service, site, place)
      service.datasets = serviceDatasets(service, site)
      if (service.listed) service.datasets.push('operator')
      service.items = service.listed || (service.local ? [service.local] : itemGroups(service, row.shop))
      service.text += ' ' + normalize([isGiving(service.method) ? placeTerms : '',
        ...service.items.flatMap(item => [item.family, item.topic])].join(' '))
    }
    return { ...row, place, mapped: hasCoordinates(site),
      text: normalize([site.name, ...aliases, site.address, site.nta, site.zip, site.borough, site.operator, site.filmDataset].join(' ')) }
  })
  // Keep source IDs stable for sheet edits. An addressless repair pin can
  // represent a reviewed branch only when the name and location are unique.
  const repairs = directory.filter(r=>r.site.reviewSource && !r.site.closed && r.site.address &&
    r.services.some(s=>s.method==='repair' && s.listed))
  for (const pin of directory) {
    if (pin.site.address || !pin.key.startsWith('osm:') || edits[pin.key] ||
      !pin.services.every(s=>s.method==='repair' && s.datasets.length===1 && s.datasets[0]==='osm')) continue
    const matches = repairs.filter(r=>pin.site.borough===r.site.borough && pinDistance(pin.site,r.site)<=20 &&
      nameKey(pin.site.name)===nameKey(r.site.name))
    if (matches.length!==1) continue
    pin.aliasOf = matches[0].key
    const repair = matches[0].services.find(s=>s.method==='repair' && s.listed)
    repair.datasets = [...new Set([...repair.datasets,'osm'])]
    repair.records = [...new Set([...repair.records,...pin.services.flatMap(s=>s.records)])]
  }
  return directory
}

const bump = (counts, values) => {
  for (const key of new Set(values)) counts.set(key, (counts.get(key) || 0) + 1)
}

// Only matched donation or resale services can establish listed intake.
// A dealer license, items for sale, or an unrelated repair service cannot.
export function hasListedIntake(row) {
  return row.services.some(s => isGiving(s.method) && s.items.length > 0 &&
    s.material !== 'Check with store' && (s.listed || s.source !== 'shop' || s.datasets.includes('donatenyc')))
}

export function prioritizeIntake(rows) {
  const first = [], unconfirmed = []
  for (const row of rows) {
    const resale = row.place === 'secondhand' && row.services.every(s => isGiving(s.method))
    if (resale && !hasListedIntake(row)) unconfirmed.push(row)
    else first.push(row)
  }
  return first.concat(unconfirmed)
}

// Counts are per branch, never per tag, per record or per rule.
const recent = new WeakMap()
const filterFields = ['method','via','section','family','topic','category','material','place','venue','source','borough','query']
export function filterMap(rows, filters = {}) {
  if (filters.scope) return computeFilters(rows,filters)
  if (!recent.has(rows)) recent.set(rows,new Map())
  const cache = recent.get(rows)
  const key = JSON.stringify(filterFields.map(k=>filters[k] || ''))
  if (!cache.has(key)) {
    if (cache.size >= 8) cache.delete(cache.keys().next().value)
    cache.set(key,computeFilters(rows,filters))
  }
  return cache.get(key)
}

function computeFilters(rows, { method, via, section, family, topic, category, material, place, venue, source, borough, query, scope }) {
  const intent = searchIntent(query)
  const terms = normalize(canonicalName(guideItems,intent.text)).split(' ').filter(Boolean)
  const venueCounts = new Map(), placeCounts = new Map(), topics = new Map(), sections = new Map()
  const methods = new Map(), groups = new Map(), categories = new Map(), materials = new Map(), origins = new Map()
  const matchesPlace = service => !place || service.locationType === place
  const inSection = item => !section || item.sections.includes(section)
  const inFamily = item => inSection(item) && (!family || item.family === family)
  const detail = item => family ? item.topic : item.detail
  const matchesItem = s => (!section && !family && !topic) ||
    (!section && !topic && s.family === family) ||
    s.items.some(item => inFamily(item) && (!topic || detail(item) === topic))
  const matchesSource = s => !source || s.datasets.includes(source) || s.source === source
  const results = []
  for (const row of rows) {
    if (row.aliasOf || (row.site.closed && row.site.reviewSource)) continue
    if (borough && row.site.borough !== borough) continue
    let services = row.services
    if (intent.method) services = services.filter(s => s.method === intent.method || s.guideMethod === intent.method)
    if (scope) services = services.filter(service => scope(row, service))
    if (terms.length) services = services.filter(service =>
      terms.every(term => row.text.includes(term) || service.text.includes(term)))
    if (!services.length) continue
    // Method and item are independent. Compute each count with the other
    // selection applied, on the same service, and count a branch only once.
    // Venue/type are local to compost, just as place is local to giving.
    // Switching actions clears these refinements and keeps the item.
    const available = services.filter(s => matchesSource(s) && matchesItem(s))
    if (available.length) bump(methods, ['', ...available.map(s => s.method), ...available.map(s => s.browseMethod)])
    if (method) services = services.filter(s => via ? s.method === via : s.browseMethod === method || s.method === method)
    if (!services.length) continue
    // Count the other datasets using the same item and venue, without the current source.
    if (!venue || venue === row.site.venue) {
      const matches = services.filter(s => matchesPlace(s) && matchesItem(s) && (!category || s.category === category) &&
        (!material || s.material === material))
      if (matches.length) bump(origins, ['', ...matches.flatMap(s => s.datasets)])
    }
    if (source) services = services.filter(matchesSource)
    if (!services.length) continue
    const forSection = place ? services.filter(matchesPlace) : services
    if (forSection.length) bump(sections, ['', ...forSection.flatMap(s => s.items.flatMap(item => item.sections))])
    if (section) services = services.filter(s => s.items.some(inSection))
    if (!services.length) continue
    bump(groups, ['', ...services.flatMap(s => s.items.filter(inSection).map(item => item.family))])
    if (family) services = services.filter(s => (!section && s.family === family) || s.items.some(inFamily))
    if (!services.length) continue
    // A subcategory can be chosen before a category. Ignore only its own selection.
    const candidates = services.filter(s => matchesPlace(s) && (!category || category === s.category) &&
      (!material || material === s.material) && (!venue || venue === row.site.venue))
    if (candidates.length) bump(topics, ['', ...candidates.flatMap(s => s.items.filter(inFamily).map(detail).filter(Boolean))])
    if (topic) services = services.filter(matchesItem)
    if (!services.length) continue
    bump(categories, ['', ...services.map(service => service.category)])
    // Smart bins and individual venues are peers. Count both before narrowing to one.
    if (row.site.venue) bump(venueCounts, [row.site.venue])
    if (category) services = services.filter(service => service.category === category)
    if (!services.length) continue
    if (venue && row.site.venue !== venue) continue
    bump(materials, services.map(service => service.material).filter(Boolean))
    if (material) services = services.filter(service => service.material === material)
    if (!services.length) continue
    bump(placeCounts, ['', ...services.map(s => s.locationType).filter(Boolean)])
    if (place) services = services.filter(matchesPlace)
    if (!services.length) continue
    results.push({ ...row, services })
  }
  return { results, methods, sections, groups, topics, categories, materials, origins, venueCounts, placeCounts }
}

export { mapPreset } from './mapOptions'
