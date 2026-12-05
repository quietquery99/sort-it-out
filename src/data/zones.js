// Sample pickup zones, one per Brooklyn community district (from DISTRICTS) plus two outside Brooklyn.
// Days: 0=Sunday ... 6=Saturday. These are placeholder schedules: replace with a real DSNY schedule lookup later.
// `match` is a regex tested against the lowercased address the user types; the first zone that matches wins.
import { DISTRICTS } from './districts'

// Sample days and neighborhood keywords by CDTA code. Parkland districts (BK55, BK56) have no
// household collection, so they're left out.
const SAMPLE = {
  BK01: { match: 'greenpoint|willi|northside|southside',                 trash: [1, 4], recycling: [2, 5], organics: [3] },
  BK02: { match: 'downtown|fulton|fort greene|clinton hill|dumbo|brooklyn heights|boerum', trash: [2, 5], recycling: [3], organics: [1, 4] },
  BK03: { match: 'bed-?stuy|bedford-stuyvesant|stuyvesant',           trash: [1, 4], recycling: [5], organics: [2] },
  BK04: { match: 'bushwick|myrtle',                                      trash: [1, 4], recycling: [3], organics: [2, 5] },
  BK05: { match: 'east new york|cypress hills|city line|starrett',   trash: [2, 5], recycling: [4], organics: [3] },
  BK06: { match: 'park slope|carroll|cobble|red hook|gowanus',       trash: [1, 4], recycling: [2], organics: [5] },
  BK07: { match: 'sunset park|windsor terrace',                      trash: [2, 5], recycling: [1], organics: [4] },
  BK08: { match: 'crown heights|prospect heights|weeksville',        trash: [1, 4], recycling: [3], organics: [5] },
  BK09: { match: 'lefferts|wingate|prospect lefferts',               trash: [2, 5], recycling: [4], organics: [1] },
  BK10: { match: 'bay ridge|dyker|fort hamilton',                    trash: [1, 4], recycling: [5], organics: [3] },
  BK11: { match: 'bensonhurst|bath beach|mapleton',                  trash: [2, 5], recycling: [3], organics: [1] },
  BK12: { match: 'borough park|boro park|kensington',                trash: [1, 4], recycling: [2], organics: [3] },
  BK13: { match: 'coney|brighton|sea gate',                          trash: [2, 5], recycling: [1], organics: [4] },
  BK14: { match: 'midwood|ditmas|(?<!east )flatbush',                trash: [1, 4], recycling: [3], organics: [2] },
  BK15: { match: 'sheepshead|gravesend|manhattan beach|homecrest',   trash: [2, 5], recycling: [4], organics: [3] },
  BK16: { match: 'ocean hill|brownsville',                           trash: [1, 4], recycling: [2], organics: [5] },
  BK17: { match: 'east flatbush|farragut|rugby',                     trash: [2, 5], recycling: [3], organics: [4] },
  BK18: { match: 'canarsie|flatlands|marine park|mill basin|bergen beach', trash: [1, 4], recycling: [5], organics: [2] },
}

export const ZONES = [
  ...DISTRICTS.filter(d => SAMPLE[d.code]).map(d => ({ name: d.name, ...SAMPLE[d.code] })),
  { name: 'Hunts Point, Bronx (CD 2)', match: 'hunts',   trash: [2, 5], recycling: [1], organics: [3] },
  { name: 'Jamaica, Queens (CD 12)',   match: 'jamaica(?! bay)', trash: [3, 6], recycling: [2], organics: [1] },
]
