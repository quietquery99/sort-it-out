// Community districts, using the 2020 Community District Tabulation Areas (CDTA2020).
// `code` is the CDTA code; its 2-digit number matches DSNY's "communitydistrict" field, so it's
// also how monthly waste data is matched to a district (see scripts/build-waste.mjs).
// waste.generated.json holds every NYC district, so adding a row here is enough.
import waste from './waste.generated.json'

const BK = (code, name) => ({ id: code.toLowerCase(), code, boroCode: 3, borough: 'Brooklyn', countyFips: '47', name: `${code} ${name}`, short: code })

export const DISTRICTS = [
  BK('BK01', 'Williamsburg-Greenpoint'),
  BK('BK02', 'Downtown Brooklyn-Fort Greene'),
  BK('BK03', 'Bedford-Stuyvesant'),
  BK('BK04', 'Bushwick'),
  BK('BK05', 'East New York-Cypress Hills'),
  BK('BK06', 'Park Slope-Carroll Gardens'),
  BK('BK07', 'Sunset Park-Windsor Terrace'),
  BK('BK08', 'Crown Heights (North)'),
  BK('BK09', 'Crown Heights (South)'),
  BK('BK10', 'Bay Ridge-Dyker Heights'),
  BK('BK11', 'Bensonhurst-Bath Beach'),
  BK('BK12', 'Borough Park-Kensington'),
  BK('BK13', 'Coney Island-Brighton Beach'),
  BK('BK14', 'Flatbush-Midwood'),
  BK('BK15', 'Sheepshead Bay-Gravesend (East)'),
  BK('BK16', 'Ocean Hill-Brownsville'),
  BK('BK17', 'East Flatbush'),
  BK('BK18', 'Canarsie-Flatlands'),
  BK('BK55', 'Prospect Park'),
  BK('BK56', 'Jamaica Bay (West)'),
]

// Monthly DSNY curbside collection for a district's most recent month, or null when there is none
// (the JIA areas, Prospect Park and Jamaica Bay, are parkland with no household collection).
// { month: '2026-10', refuse, paper, mgp, organics, total } in tons, plus `diversion` in percent.
export function districtWaste(district) {
  const w = waste.districts[district.code]
  if (!w) return null
  return { ...w, diversion: w.total ? Math.round((w.paper + w.mgp + w.organics) / w.total * 100) : 0 }
}

// Average monthly tons across every Brooklyn district with data, as [{ month, total }], oldest first.
export const AVERAGE_HISTORY = (() => {
  const sums = {}
  for (const d of Object.values(waste.districts)) for (const h of d.history ?? []) {
    const s = (sums[h.month] ??= { sum: 0, n: 0 }); s.sum += h.total; s.n++
  }
  return Object.entries(sums).sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { sum, n }]) => ({ month, total: Math.round(sum / n * 10) / 10 }))
})()

export const WASTE_SOURCE = { label: waste.source, updated: waste.updated }

// '2026-10' -> 'October 2026'
export const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
