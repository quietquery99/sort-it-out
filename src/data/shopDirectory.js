export const shopTypes = [
  { id: 'all', name: 'All shops', color: '#087c69' },
  { id: 'repair', name: 'Repair', color: '#6542c4' },
  { id: 'resale', name: 'Secondhand dealers', color: '#0868a5' },
  { id: 'thrift', name: 'Thrift & consignment', color: '#087c69' },
]

const normalize = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function shopIndex(shops) {
  return shops.map(shop => ({
    ...shop, id: shop.records[0],
    search: normalize([shop.name, shop.address, shop.borough, shop.zip, ...shop.labels].join(' ')),
  }))
}

export function filterShops(shops, { type, borough, label, query }) {
  const terms = normalize(query).split(' ').filter(Boolean)
  return shops.filter(shop =>
    (type === 'all' || shop.types.includes(type)) &&
    (!borough || shop.borough === borough) &&
    (!label || shop.labels.includes(label)) &&
    terms.every(term => shop.search.includes(term)))
}

export function sourceLink(record) {
  const [source, id] = record.split(':')
  if (source === 'osm') return ['https://www.openstreetmap.org/' + id, 'OpenStreetMap']
  if (source === 'dsny') return ['https://data.cityofnewyork.us/resource/gkgs-za6m.json?objectid=' + encodeURIComponent(id), 'DSNY donateNYC']
  const status = source === 'dcwp-repair' ? 'Repair · Ready for renewal' : 'Secondhand · Active'
  return ['https://data.cityofnewyork.us/resource/w7w3-xahh.json?license_nbr=' + encodeURIComponent(id), 'DCWP ' + id + ' · ' + status]
}
