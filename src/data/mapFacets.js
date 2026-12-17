import { smartBin, venues } from './compostVenues'
import { specialDropOff } from './terms.js'

// These are the actual datasets behind the combined map. The older source codes
// (e.g. "shop") still identify import pipelines and are accepted in shared links.
export const datasets = {
  donatenyc: 'DSNY donateNYC',
  coats: 'New York Cares Coat Drive',
  'dsny-textiles': 'DSNY textile drop-offs',
  'dcwp-resale': 'DCWP secondhand licenses',
  'dcwp-repair': 'DCWP repair licenses',
  osm: 'OpenStreetMap',
  operator: 'Operator websites',
  wheelchairs: 'Wheelchair repair list',
  electronics: 'NYC electronics drop-offs',
  special: specialDropOff + ' sites',
  paint: 'PaintCare site locator',
  medication: 'DSNY medication returns',
  sharps: 'DSNY sharps drop-offs',
  target: 'Target store directory',
  lowes: 'Lowe’s store directory',
  stopshop: 'Stop & Shop store directory',
  wegmans: 'Wegmans store directory',
  bins: 'DSNY smart composting bins',
  scraps: 'NYC food scrap drop-offs',
  'les-compost': 'Lower East Side Ecology Center calendar',
}

const facilityDatasets = {
  'Smart Composting Bin': 'bins',
  'Special Waste Drop-Off Site': 'special',
  'Textile Drop-Off Site': 'dsny-textiles',
  'Paint Recycling Location': 'paint',
  'Sharps collection': 'sharps',
  'Medical Waste Drop-Off Location': 'medication',
}

export function shopRecords(shop, label) {
  // The importer keeps multiple license types at one branch.
  const prefix = label === 'Secondhand dealer' ? 'dcwp-resale:' :
    label === 'Electronics & appliances' ? 'dcwp-repair:' :
    label === 'Thrift & consignment' ? 'dsny:' : 'osm:'
  return shop.records.filter(id => id.startsWith(prefix))
}

export function serviceDatasets(service, site) {
  if (service.source === 'shop') {
    return [...new Set(service.records.map(record => record.startsWith('dsny:') ? 'donatenyc' : record.split(':')[0]))]
  }
  if (service.source === 'facility') return [site.filmDataset || facilityDatasets[site.type]]
  if (service.source === 'textiles') return ['dsny-textiles']
  if (service.source === 'program') return [service.material === 'Wheelchair' ? 'wheelchairs' : 'operator']
  if (!service.directory) return [service.source]
  if (site.layer === 'coat') return ['coats']
  if (service.listingTopic) return ['operator']
  if (service.method === 'goods') return ['donatenyc']
  // The operations sheet provides listings, but is not a public dataset.
  if (!site.dsnyMaterials) return []
  const tag = service.material.replaceAll(' / ', '/')
  return site.dsnyMaterials.includes(tag) ? ['donatenyc'] : []
}

export const givePlaces = {
  donation: 'Donation sites',
  secondhand: 'Secondhand & thrift shops',
  specialty: 'Specialty buyers',
  pantry: 'Food pantries',
  school: 'Schools & libraries',
  community: 'Community & faith',
  textile: 'Textile bins & drop-offs',
}

// Keep the original IDs for saved links and for distinguishing enrollment from a drop-off.
export const programPlaces = {
  drive: 'Seasonal coat drives',
  program: 'Ongoing programs',
}

// One type per service. A mixed-use branch can appear in multiple sets.
export const locationTypes = {
  ...givePlaces, ...programPlaces,
  repair: 'Repair shops & services', goods: 'Goods providers',
  electronics: 'Electronics drop-offs', fabrics: 'Textile return sites',
  special: datasets.special, medication: 'Medication returns',
  sharps: 'Sharps collection sites', paint: 'Paint drop-offs', film: 'Bag & film returns',
  bin: smartBin.label,
  ...Object.fromEntries(Object.entries(venues).map(([id, venue]) => ['compost-' + id, venue.label])),
}

export function locationType(service, site, place) {
  if (isGiving(service.method)) return place
  if (service.method === 'compost') return site.venue ? 'compost-' + site.venue : 'bin'
  if (service.method === 'disposal') return 'special'
  if (service.method === 'repair' || service.method === 'goods') return service.method
  if (service.category === 'Textiles') return 'fabrics'
  if (service.category === 'Electronics') return 'electronics'
  if (site.type === 'Sharps collection') return 'sharps'
  if (site.type === 'Medical Waste Drop-Off Location') return 'medication'
  if (site.type === 'Paint Recycling Location') return 'paint'
  if (site.type?.startsWith('Plastic bag')) return 'film'
}

export const giveFamilyLabel = family => ({
  'Bikes & auto': 'Automotive',
})[family] || family

// One browsing label per branch. A venue name can identify a shop type, never
// the items it accepts or a promise of payment.
export function givePlace(row) {
  const { site, services } = row
  if (!services.some(s => s.method === 'donate' || s.method === 'reuse')) return ''
  const name = site.name
  const textilePoint = site.wasteType === 'Textile' && (/^\d+[-\d]*\s+/.test(name) || /\bgreenmarket\b/i.test(name))
  if (site.layer === 'coat') return 'drive'
  if (site.programOnly) return 'program'
  if (textilePoint) return 'textile'
  // A textile intake listing alone can describe a program at a non-retail site.
  if (/\b(animal|cat) hospital\b/i.test(name) || name === 'Materials for the Arts') return 'donation'
  if (/\b(vintage|thrift|consignment|goodwill)\b/i.test(name) ||
      services.some(s => s.intake?.kind === 'Thrift & consignment' || ['Charity shop', 'Thrift & consignment'].includes(s.material))) return 'secondhand'
  if (services.some(s => s.method === 'reuse' && s.source === 'program')) return 'specialty'
  if (services.some(s => s.method === 'reuse')) return 'secondhand'
  if (/\b(school|library|university)\b/i.test(name) && !/^University Heights\b/i.test(name)) return 'school'
  if (/\b(pantry|food bank|soup kitchen|food rescue)\b/i.test(name)) return 'pantry'
  if (/\b(church|synagogue|mosque|temple|cathedral|chapel|parish|ministries|community cent(?:er|re)|senior center|worship center)\b/i.test(name)) return 'community'
  return 'donation'
}

export const isGiving = method => ['give', 'donate', 'reuse'].includes(method)

// Expose a single refinement per material. Keep the original source fields for
// text search, exact guide links and details about the service at this branch.
const textileTopics = {
  'Clothing / Personal Accessories': 'Clothing', Clothing: 'Clothing',
  Footwear: 'Shoes', Shoes: 'Shoes', 'Shoe repair': 'Shoes',
  Coats: 'Coats', Coat: 'Coats',
  Accessories: 'Accessories', Hat: 'Accessories', Gloves: 'Accessories',
  Fabric: 'Fabric & rags', 'Clean rags': 'Fabric & rags',
  Bedding: 'Bedding', Blanket: 'Bedding', Comforter: 'Bedding',
  Linens: 'Linens & towels', Towel: 'Linens & towels', Curtains: 'Curtains', Rug: 'Rugs',
}
const careTopics = {
  'Baby Care': 'Baby care', HealthCare: 'Healthcare',
  'Personal Care / Hygiene': 'Personal care & hygiene', 'Pet Care / Food': 'Pet care & food',
}
const bookTopics = {
  'Book resale': 'Books & media', 'Books & media': 'Books & media', 'Music & movies': 'Books & media',
  'Arts / Crafts': 'Arts & crafts', 'Musical Instruments': 'Musical instruments',
  'Toys / Games': 'Toys & games', 'Sports Equipment': 'Sports equipment',
  'Camping / Outdoor Equipment': 'Camping & outdoors',
}
// Map-only refinements. The disposal guide keeps its own classifications.
// Old links use the same destinations as the live branch counts.
export const movedTopics = new Map([
  ['Bicycles', 'Household goods'],
  ['Books & media', 'Household goods'],
  ['Household furniture', 'Household goods'],
  ['Plastic bags & film', 'Household goods'],
  ['Sports equipment', 'Household goods'],
  ['Light bulbs', 'Special waste'],
  ['Motor oil & fluids', 'Special waste'],
])

function sectionsFor(family, category, material, item, detail) {
  // A bin is a compost location even when an accepted material (e.g. plant
  // waste) lives in a different part of the disposal guide.
  if (category === smartBin.label) return ['Food and yard']
  if ((!item || item.category === 'Other waste') && movedTopics.has(detail)) return [movedTopics.get(detail)]
  if (item) return [item.category]
  if (material === 'Electronics & appliances') return ['Electronics', 'Appliances']
  if (material === 'Appliances') return ['Appliances']
  if (family === 'Electronics & appliances') return ['Electronics']
  if (family === 'Special waste' || ['Medication', 'Sharps'].includes(category)) return ['Special waste']
  if (family === 'Bikes & auto') return ['Special waste']
  if (family === 'Food & beverages') return ['Food and yard']
  return ['Household goods']
}

export function itemGroup(family, category, material, item) {
  let topic = category
  if (family === 'Clothing & textiles') topic = textileTopics[material] || ''
  if (family === 'Health & care') topic = careTopics[material] || category
  if (family === 'Electronics & appliances' || family === 'Plastic bags & film') topic = ''
  if (family === 'Books & hobbies') topic = bookTopics[material] || bookTopics[category] || category
  if (category === 'Home & tools') topic = material[0] + material.slice(1).toLowerCase().replace(' / ', ' & ')
  if (category === 'Furniture') topic = material === 'Sofa' || material === 'Household Furniture'
    ? 'Household furniture' : material === 'Office Furniture' ? 'Office furniture' : ''
  if (category === 'Food' || category === 'Community drop-offs' || category === smartBin.label) topic = ''
  let detail = family === 'Plastic bags & film' ? family : topic
  const sections = sectionsFor(family, category, material, item, detail)
  if (sections.includes('Recyclables')) detail = category === 'Book resale' ? 'Books' : item?.name
  if (sections.includes('Other waste') && !detail) detail = material
  return { family, topic, sections, detail }
}
