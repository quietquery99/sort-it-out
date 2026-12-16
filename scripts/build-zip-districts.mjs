// npm run zips [-- modzcta.geojson]. Map each NYC ZIP code to the community districts it overlaps.
// ZIP codes often cross district lines, so every district with a meaningful share is kept, largest first.
import { readFile, writeFile } from 'node:fs/promises'
import { decodeAreas, areaAt } from '../src/lib/areaGeometry.js'

const DATASET = 'pri4-ifjk' // Modified ZIP Code Tabulation Areas (MODZCTA)
const STEP = 0.0015 // degrees between sample points, roughly 150 m
const MIN_SHARE = 5 // percent of a ZIP's sampled points needed to list a district

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)))

async function zipShapes(path) {
  if (path) return JSON.parse(await readFile(path))
  const res = await fetch(`https://data.cityofnewyork.us/resource/${DATASET}.geojson?$limit=500`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function inside(ring, lng, lat) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lng < xi + (xj - xi) * (lat - yi) / (yj - yi)) hit = !hit
  }
  return hit
}

function districtShares(geometry, polygons, areas) {
  const parts = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  const counts = {}
  let total = 0
  for (const rings of parts) {
    const lngs = rings[0].map(p => p[0]), lats = rings[0].map(p => p[1])
    for (let lat = Math.min(...lats) + STEP / 2; lat < Math.max(...lats); lat += STEP)
      for (let lng = Math.min(...lngs) + STEP / 2; lng < Math.max(...lngs); lng += STEP) {
        if (!inside(rings[0], lng, lat) || rings.slice(1).some(r => inside(r, lng, lat))) continue
        const code = areas[areaAt(polygons, [lat, lng])]?.code
        if (!code) continue
        counts[code] = (counts[code] || 0) + 1
        total++
      }
  }
  const ranked = Object.entries(counts).map(([code, n]) => [code, Math.round(n * 100 / total)]).sort((a, b) => b[1] - a[1])
  // Keep slivers out, but never drop a ZIP's only match.
  return ranked.filter(([, share], i) => i === 0 || share >= MIN_SHARE)
}

const polygons = decodeAreas(await read('../src/data/collection-boundaries.generated.json'))
const { areas } = await read('../src/data/collection.generated.json')
const { features } = await zipShapes(process.argv[2])
const zips = {}
for (const { properties, geometry } of features) {
  if (!geometry) continue
  const shares = districtShares(geometry, polygons, areas)
  if (!shares.length) continue
  // One MODZCTA can stand for several postal ZIP codes.
  for (const zip of String(properties.zcta).split(/,\s*/)) if (/^\d{5}$/.test(zip)) zips[zip] = shares
}
// A few postal ZIP codes have no MODZCTA shape, so use the census ZIP center.
// Roosevelt Island and Breezy Point have no DSNY collection areas; use their official community districts.
const OUTSIDE_DSNY = { 10044: 'MN08', 11697: 'QN14' }
const centers = await read('../src/data/nyc-zips.json')
for (const [zip, [lat, lng]] of Object.entries(centers)) {
  const code = OUTSIDE_DSNY[zip] || areas[areaAt(polygons, [lat, lng])]?.code
  if (!zips[zip] && code) zips[zip] = [[code, 100]]
}
if (Object.keys(zips).length < 150) throw new Error(`Only ${Object.keys(zips).length} ZIP codes matched`)
const sorted = Object.fromEntries(Object.entries(zips).sort(([a], [b]) => a.localeCompare(b)))
await writeFile(new URL('../src/data/zip-districts.generated.json', import.meta.url), JSON.stringify({
  source: 'NYC Open Data MODZCTA and DSNY collection areas', updated: new Date().toISOString().slice(0, 10), zips: sorted,
}))
console.log(Object.keys(sorted).length, 'ZIP codes,', Object.values(sorted).filter(s => s.length > 1).length, 'cross district lines')
