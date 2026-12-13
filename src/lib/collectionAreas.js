import boundaryUrl from '../data/collection-boundaries.generated.json?url'

function unpack(values) {
  const points = []
  let x = 0, y = 0
  for (let i = 0; i < values.length; i += 2) {
    x += values[i]
    y += values[i + 1]
    points.push([y / 1e6, x / 1e6])
  }
  return points
}

export function decodeAreas(boundaries) {
  return Object.entries(boundaries).flatMap(([id, parts]) => parts.map(part => {
    const rings = part.map(unpack)
    let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity
    for (const [lat, lng] of rings[0]) {
      west = Math.min(west, lng)
      east = Math.max(east, lng)
      north = Math.max(north, lat)
      south = Math.min(south, lat)
    }
    return { id, rings, west, east, north, south }
  }))
}

let boundaries
export function loadAreas() {
  boundaries ??= fetch(boundaryUrl).then(response => {
    if (!response.ok) throw new Error('Boundary file unavailable')
    return response.json()
  }).then(decodeAreas).catch(error => {
    boundaries = null
    throw error
  })
  return boundaries
}

function contains(ring, lat, lng) {
  let inside = false
  let [y, x] = ring[ring.length - 1]
  for (const [ny, nx] of ring) {
    if ((y > lat) !== (ny > lat) && lng < x + (nx - x) * (lat - y) / (ny - y)) inside = !inside
    y = ny
    x = nx
  }
  return inside
}

export function areaAt(polygons, [lat, lng]) {
  const ids = new Set()
  for (const p of polygons) {
    if (lat < p.south || lat > p.north || lng < p.west || lng > p.east) continue
    if (contains(p.rings[0], lat, lng) && !p.rings.slice(1).some(ring => contains(ring, lat, lng))) ids.add(p.id)
  }
  return ids.size === 1 ? [...ids][0] : null
}

export async function addressChoices(query, signal) {
  const url = new URL('https://geosearch.planninglabs.nyc/v2/search')
  url.searchParams.set('text', query.trim())
  url.searchParams.set('size', '5')
  const response = await fetch(url, { signal, referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error('Address service unavailable')
  const { features } = await response.json()
  const found = new Map()
  for (const { properties: p, geometry } of features) {
    if (!p.housenumber || !p.street || geometry?.type !== 'Point') continue
    const label = [p.housenumber + ' ' + p.street, p.borough || p.locality, p.postalcode].filter(Boolean).join(', ')
    const [lng, lat] = geometry.coordinates
    if (Number.isFinite(lat) && Number.isFinite(lng)) found.set(label, [lat, lng])
  }
  return [...found]
}
