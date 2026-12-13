import goods from './available-goods.generated.json'

// Only untagged sheet entries go through this lookup. Available stock is never donation intake.
// Match a branch, not the mutable row number of the team spreadsheet.
const key = (name, address) => JSON.stringify([name, address])
const offered = new Map(goods.map(record => [key(...record.branch), record]))
const contact = (method, category, material, website, note, changes) =>
  ({ method, category, materials: [material], website, note, ...changes })
const program = { address: '', lat: null, lng: null, nta: '', borough: '', hours: '', programOnly: true }
const otherBranches = new Map([
  ['New York City Repair Café NYC', contact('repair', 'General repair', 'Repair events', 'https://www.repaircafe.nyc/upcoming-events',
    'Event dates and venues vary. Check the calendar before bringing an item.', program)],
  ['refashionNYC', contact('donate', 'Textiles', 'Building collection', 'https://www.nyc.gov/site/dsny/what-we-do/programs/refashionnyc.page',
    'Participating buildings only. Ask your building manager about enrollment.', program)],
  ['Wearable Collections', contact('recycle', 'Textiles', 'Market collection', 'https://www.wearablecollections.com/greenmarket',
    'Locations and hours vary by market. Check the organizer’s current schedule.', program)],
  ['Brooklyn Music School', contact('donate', 'Arts & music', 'Musical Instruments', 'https://www.brooklynmusicschool.org/donate-instruments')],
  ['Greenpath Electric Bikes', contact('repair', 'Bicycles', 'Electric bicycles', 'https://www.greenpathelectricbikes.com/repairs/')],
  ['Behind Bars in Brooklyn', contact('repair', 'Bicycles', 'Bicycle shop', 'https://www.loc8nearme.com/new-york/brooklyn/behind-bars-in-brooklyn/8168739/',
    'Directory contact. Confirm current service and opening hours before traveling.')],
  ['Mr. Fixsmith - Greenpoint', contact('repair', 'Phones & computers', 'Electronics repair', 'https://mrfixsmith.com/')],
  ['iFixScreens Williamsburg', contact('repair', 'Phones & computers', 'Phone repair', 'https://ifixscreens.com/locations/brooklyn-ny/')],
  ['DJ Fix', contact('repair', 'Audio equipment', 'DJ equipment', 'https://www.djfixnyc.com/',
    'Contact the shop about your equipment before bringing it in.', {
      address: '361 Broadway, Brooklyn, NY', lat: 40.707688, lng: -73.955216,
      coordinateSource: 'https://geosearch.planninglabs.nyc/v2/search?text=361%20Broadway%2C%20Brooklyn%2C%20NY&size=1',
    })],
  ['Thea Grant', contact('goods', 'Jewelry', 'Vintage jewelry', 'https://www.theagrant.com/', '', { address: '126A Front St, Brooklyn, NY' })],
  ["Roy's Sheepshead Cycle", contact('repair', 'Bicycles', 'Bicycle shop', 'https://roysbikes.com/pages/bike-service-and-repair')],
  ['Fitzgerald Jewelry', contact('repair', 'Jewelry', 'Fine jewelry', 'https://www.fitzgeraldjewelry.com/pages/jewelry-repairs')],
])

export function communityListing(site) {
  if (site.source !== 'Donation sites sheet') return null
  const stock = offered.get(key(site.name, site.address))
  if (stock) {
    const search = new URLSearchParams({ site: stock.source, address: stock.address })
    return {
      method: 'goods', materials: stock.goods.map(tag => tag.replace('/Furnishings', '').replaceAll('/', ' / ')),
      sourceUrl: 'https://data.cityofnewyork.us/resource/gkgs-za6m.json?' + search, note: stock.note,
      ...(stock.point && { lat: stock.point[0], lng: stock.point[1] }),
    }
  }
  if (site.name.startsWith('Brooklyn Book Bodega (') && site.accepts.includes('books')) {
    return contact('donate', 'Books & media', 'Children’s books', site.website)
  }
  return otherBranches.get(site.name)
}
