import { smartBins } from './terms.js'

// One primary venue per listing. These are browsing labels, not DSNY material
// classifications or a promise that the host accepts any additional items.
export const venues = {
  garden: { label: 'Community gardens', color: '#18803a' },
  market: { label: 'Farmers markets & stands', color: '#c43c09' },
  school: { label: 'Schools & colleges', color: '#1462d3' },
  faith: { label: 'Churches & faith centers', color: '#8633b9' },
  farm: { label: 'Urban farms', color: '#8c7000' },
  park: { label: 'Parks', color: '#007d90' },
  center: { label: 'Community & cultural centers', color: '#c0216b' },
  neighborhood: { label: 'Neighborhood drop-offs', color: '#393f51' },
}

export const smartBin = { label: smartBins, color: '#653616' }

// The city feed has no venue field. Prefer the named drop-off over the name
// of its operator, neighborhood or nearest street (e.g. Kew Gardens).
// Exceptions use the venue address and host references documented in DATASETS.md.
const exceptions = new Map([
  ['BK Rot', 'garden'], // Know Waste Lands Community Garden
  ['McIntosh Neighborhood Assoc.', 'garden'],
  ['Mott Haven Food Scrap Drop-off', 'garden'], // Padre Plaza, 541 E 139th St
  ['North Brooklyn Compost', 'park'], // McGolrick Park
  ['Nurture BK', 'park'], // Prospect Park
  ['Astoria Pug: Most Precious Blood', 'faith'],
  ['St. James Compost', 'faith'],
  ['Farm Spot CSA', 'faith'], // pickup at St. Mark’s Church
  ['Genovesi Environmental Study Center', 'school'],
  ['Far Rock Urban Agro-Education Center', 'farm'],
  ['Smiling Hogshead Ranch', 'farm'],
  ['Old Stone House Brooklyn', 'center'],
  ['Commonpoint Queens in partnership with The Forest Hills Green Team', 'center'],
  ['Mary Mitchell Center', 'center'],
  ['Riverdale Neighborhood House', 'center'],
])

export function compostVenue(name) {
  if (exceptions.has(name)) return exceptions.get(name)
  if (/greenmarket|farmers?['’]?s? market|farm ?stand/i.test(name)) return 'market'
  if (/church|chabad/i.test(name)) return 'faith'
  if (/\bPS \d|school|^Lehman College/i.test(name)) return 'school'
  if (/\bpark\b/i.test(name) && !/community garden/i.test(name)) return 'park'
  if (/farm museum|\bfarm$/i.test(name)) return 'farm'
  if (/\bgarden\b|^(Q|Drew) Gardens$/i.test(name)) return 'garden'
  if (/community center|museum|library/i.test(name)) return 'center'
  return 'neighborhood'
}
