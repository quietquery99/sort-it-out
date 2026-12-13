import { compostVenue, venues } from './compostVenues'
import { SITES } from './sites'
import { methodDirectory } from './methodPlaces'
import { methods } from './guideCatalog'
import { hasCoordinates } from '../lib/guideOptions'
import { communityListing } from './communityListings'
import electronics from './electronics-directory.generated.json'

// Only methods with physical locations or directory contacts belong on the map.
export const mapMethods = methods.filter(m => m.id !== 'collection')
  .map(m => ({ ...m, label: m.id === 'disposal' ? 'DSNY Special Drop-Off' : m.label }))
  .concat({ id: 'goods', label: 'Find goods' })
export const methodColors = {
  donate: '#b33674', recycle: '#21834f', 'take-back': '#126dac', disposal: '#af6300',
  compost: '#784e26', repair: '#6741be', reuse: '#087c69', goods: '#bd4c20',
}
export const sources = {
  scraps: 'NYC food scrap directory', facility: 'Verified facilities', donation: 'Community directory',
  program: 'Operator programs', shop: 'Shop directory', electronics: 'NYC electronics directory',
  textiles: 'DSNY textile directory',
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
      'Tools / Equipment', 'Building Products', 'Lawn / Garden Supplies', 'Automotive', 'Appliances'],
    Electronics: ['Electronics'],
    'Books & media': ['Books / Media'], 'Arts & music': ['Arts / Crafts', 'Musical Instruments'],
    'Toys & sports': ['Toys / Games', 'Sports Equipment', 'Camping / Outdoor Equipment'],
    'Care supplies': ['HealthCare', 'Personal Care / Hygiene', 'Baby Care', 'Pet Care / Food'],
  },
  'take-back': { Paint: ['House paint', 'Stain', 'Varnish'], Medication: ['Expired medication'] },
  disposal: {
    Batteries: ['Rechargeable battery', 'Lithium-ion battery', 'Alkaline battery', 'Button-cell battery', 'Car battery'],
    Tires: ['Car tire', 'Passenger car tire'],
    'Motor oil & fluids': ['Motor oil', 'Motor oil filter', 'Transmission fluid'],
    'Light bulbs': ['Compact fluorescent light bulb', 'Short fluorescent tube'], Paint: ['Latex paint'],
  },
  compost: { 'Smart composting bins': ['Food scraps', 'Plant waste', 'Paper plate', 'Pizza box'] },
  repair: {
    'Electronics & appliances': ['Electronics & appliances'],
    'Phones & computers': ['Laptop', 'Mobile phone', 'Computer repair', 'Computer shop', 'Phone repair'],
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
export const compostTypes = ['Community drop-offs', 'Smart composting bins']
export const families = {
  'Clothing & textiles': ['Textiles', 'Clothing & shoes', 'Clothing resale', 'Coat drive', 'Shoes'],
  'Electronics & appliances': ['Electronics', 'Electronics & appliances', 'Phones & computers', 'Audio equipment'],
  Furniture: ['Furniture'], 'Household goods': ['Home & tools', 'Jewelry', 'General repair'],
  'Books & hobbies': ['Books & media', 'Book resale', 'Music & movies', 'Arts & music', 'Toys & sports'],
  'Food & compost': ['Food', ...compostTypes],
  'Health & care': ['Care supplies', 'Medication', 'Wheelchairs'],
  'Bikes & auto': ['Bicycles', 'Tires', 'Motor oil & fluids'],
  'Special waste': ['Batteries', 'Light bulbs', 'Paint'],
  'Secondhand shops': ['Secondhand dealers', 'Thrift & consignment'],
}
const familyByTopic = new Map(Object.entries(families).flatMap(([family, topics]) => topics.map(topic => [topic, family])))
export const familyOf = category => familyByTopic.get(category) || category || ''
export const topicLabel = {
  Shoes: 'Shoe repair', 'Electronics & appliances': 'Device & appliance repair',
  Electronics: 'Electronics', 'Books & media': 'Books & media', 'Book resale': 'Sell books',
  'Music & movies': 'Sell music & movies', Food: 'Food & beverages',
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

// City licenses and DSNY use different legal names and street abbreviations.
// Merge only an unambiguous branch at the same street address and a nearby point.
function directoryKey(site) {
  if (!site.address) return
  const operator = nameKey(site.name).replace(/^thesalvationarmy(ofgreaternewyork)?$/, 'salvationarmy')
    .replace(/^goodwillnynj$/, 'goodwill').replace(/^staplestheoff?icesuperstore$/, 'staples')
    .replace(/^bestbuystores?(\d+|lp)?$/, 'bestbuy').replace(/^microcenterccorporation$/, 'microcenter')
  const street = streetKey(site.address.split('(')[0].replace(/^(\d+)-(\d+)/, '$1$2'))
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\b(west|east|boulevard|terrace)\b/g,
      part => ({ west: 'w', east: 'e', boulevard: 'blvd', terrace: 'ter' })[part])
  return [site.borough, operator, street].join('|')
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
    const same = candidate && Math.abs(site.lat - candidate.site.lat) < 0.001 && Math.abs(site.lng - candidate.site.lng) < 0.001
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
export function mapDirectory(shops, textiles = [], places = methodDirectory().places) {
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
      const group = special && service.method === 'recycle' ? 'Electronics'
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
      row.services.push(serviceFields(method, label, 'shop', [shop.name, shop.address, shop.accepts, method === 'reuse' ? shop.available : null]))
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
    const service = serviceFields('compost', 'Food scraps', 'scraps', [site.name, site.address, venues[venue].label], 'Community drop-offs')
    rows.push({ key: site.id, site: { ...site, venue, closed: /temporarily closed/i.test(site.name) }, services: [service] })
  }
  addDirectories(rows, textiles)
  return rows.map(row => {
    const { site } = row
    return { ...row, mapped: hasCoordinates(site),
      text: normalize([site.name, site.address, site.nta, site.zip, site.borough, site.operator].join(' ')) }
  })
}

const bump = (counts, values) => {
  for (const key of new Set(values)) counts.set(key, (counts.get(key) || 0) + 1)
}

// Counts are per branch, never per tag, per record or per rule.
export function filterMap(rows, { method, family, category, material, venue, source, borough, query, scope } = {}) {
  const terms = normalize(query || '').split(' ').filter(Boolean)
  const venueCounts = new Map()
  const methods = new Map(), groups = new Map(), categories = new Map(), materials = new Map(), origins = new Map()
  const results = []
  for (const row of rows) {
    if (borough && row.site.borough !== borough) continue
    let services = row.services
    if (scope) services = services.filter(service => scope(row, service))
    if (terms.length) services = services.filter(service =>
      terms.every(term => row.text.includes(term) || service.text.includes(term)))
    if (!services.length) continue
    bump(methods, ['', ...services.map(service => service.method)])
    if (method) services = services.filter(service => service.method === method)
    if (!services.length) continue
    bump(origins, services.map(service => service.source))
    if (source) services = services.filter(service => service.source === source)
    if (!services.length) continue
    bump(groups, ['', ...services.map(service => service.family)])
    if (family) services = services.filter(service => service.family === family)
    if (!services.length) continue
    bump(categories, ['', ...services.map(service => service.category)])
    if (category) services = services.filter(service => service.category === category)
    if (!services.length) continue
    if (row.site.venue) bump(venueCounts, [row.site.venue])
    if (venue && row.site.venue !== venue) continue
    bump(materials, services.map(service => service.material).filter(Boolean))
    if (material) services = services.filter(service => service.material === material)
    if (services.length) results.push({ ...row, services })
  }
  return { results, methods, groups, categories, materials, origins, venueCounts }
}

export function mapPreset({ layer, shops, method }) {
  if (shops) return {
    method: shops === 'all' ? '' : shops === 'repair' ? 'repair' : 'reuse',
    category: shops === 'resale' ? 'Secondhand dealers' : shops === 'thrift' ? 'Thrift & consignment' : '',
    source: 'shop',
  }
  const preset = {
    coat: ['donate', 'Coat drive'], food: ['donate', 'Food'], donation: ['donate'],
    textile: ['donate', 'Clothing & shoes'], ecycle: ['recycle', 'Electronics'],
    compost: ['compost'], safe: ['disposal'], repair: ['repair'], resale: ['reuse'],
  }[layer]
  return { method: preset?.[0] || method || '', category: preset?.[1] || '', source: '' }
}
