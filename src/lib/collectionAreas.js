import boundaryUrl from '../data/collection-boundaries.generated.json?url'
import { decodeAreas } from './areaGeometry.js'

export { decodeAreas, areaAt } from './areaGeometry.js'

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
