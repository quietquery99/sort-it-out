// One primary venue per listing. These are browsing labels, not DSNY material
// classifications or a promise that the host accepts any additional items.
export const venues = {
  garden: { label: 'Community gardens', color: '#247a3c' },
  market: { label: 'Farmers markets & stands', color: '#b15009' },
  school: { label: 'Schools & colleges', color: '#225ec0' },
  faith: { label: 'Churches & faith centers', color: '#783db2' },
  farm: { label: 'Urban farms', color: '#75620a' },
  park: { label: 'Parks', color: '#007486' },
  center: { label: 'Community & cultural centers', color: '#b32a69' },
  neighborhood: { label: 'Neighborhood drop-offs', color: '#52647b' },
}

export const smartBin = { label: 'Smart composting bins', color: '#77401d' }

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
