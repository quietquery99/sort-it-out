// Community districts, using the 2020 Community District Tabulation Areas (CDTA2020).
// `code` is the CDTA code; its 2-digit number matches DSNY's "communitydistrict" field, so it's
// also how monthly waste data is matched to a district (see scripts/build-waste.mjs).
// waste.generated.json holds every NYC district, so adding a row here is enough.
import waste from './waste.generated.json'

const BK = (code, name) => ({ id: code.toLowerCase(), code, boroCode: 3, borough: 'Brooklyn', countyFips: '47', name: `${code} ${name}`, short: code })

export const DISTRICTS = [
  BK('BK01', 'Williamsburg-Greenpoint (CD 1 Equivalent)'),
  BK('BK02', 'Downtown Brooklyn-Fort Greene (CD 2 Approximation)'),
  BK('BK03', 'Bedford-Stuyvesant (CD 3 Approximation)'),
  BK('BK04', 'Bushwick (CD 4 Equivalent)'),
  BK('BK05', 'East New York-Cypress Hills (CD 5 Approximation)'),
  BK('BK06', 'Park Slope-Carroll Gardens (CD 6 Approximation)'),
  BK('BK07', 'Sunset Park-Windsor Terrace (CD 7 Approximation)'),
  BK('BK08', 'Crown Heights (North) (CD 8 Approximation)'),
  BK('BK09', 'Crown Heights (South) (CD 9 Approximation)'),
  BK('BK10', 'Bay Ridge-Dyker Heights (CD 10 Approximation)'),
  BK('BK11', 'Bensonhurst-Bath Beach (CD 11 Approximation)'),
  BK('BK12', 'Borough Park-Kensington (CD 12 Approximation)'),
  BK('BK13', 'Coney Island-Brighton Beach (CD 13 Approximation)'),
  BK('BK14', 'Flatbush-Midwood (CD 14 Approximation)'),
  BK('BK15', 'Sheepshead Bay-Gravesend (East) (CD 15 Approximation)'),
  BK('BK16', 'Ocean Hill-Brownsville (CD 16 Approximation)'),
  BK('BK17', 'East Flatbush (CD 17 Approximation)'),
  BK('BK18', 'Canarsie-Flatlands (CD 18 Approximation)'),
  BK('BK55', 'Prospect Park (JIA 55 Approximation)'),
  BK('BK56', 'Jamaica Bay (West) (JIA 56 Approximation)'),
]

// Monthly DSNY curbside collection for a district's most recent month, or null when there is none
// (the JIA areas, Prospect Park and Jamaica Bay, are parkland with no household collection).
// { month: '2026-10', refuse, paper, mgp, organics, total } in tons, plus `diversion` in percent.
export function districtWaste(district) {
  const w = waste.districts[district.code]
  if (!w) return null
  return { ...w, diversion: w.total ? Math.round((w.paper + w.mgp + w.organics) / w.total * 100) : 0 }
}

export const WASTE_SOURCE = { label: waste.source, updated: waste.updated }

// '2026-10' -> 'October 2026'
export const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
