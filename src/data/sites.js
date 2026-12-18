import generated from './sites.generated.json'
import cityDonations from './donatenyc.generated.json'
import manual from './manual-sites.json'
import { COAT_DRIVE_SITES, today } from './coatDrive'
import organizerCalendar from './les-events.generated.json'

// Several published time slots at one venue still produce a single map pin.
function organizerDropOffs(day) {
  const sites = new Map()
  for (const { siteSlug, dates, start, end, website, ...venue } of organizerCalendar) {
    if (!siteSlug) continue
    const next = dates.find(date => date >= day)
    const slot = next ? next + 'T' + start : ''
    const previous = sites.get(siteSlug)
    if (previous && (!slot || (previous.slot && previous.slot <= slot))) continue
    const dateLabel = next && new Date(next + 'T12:00').toLocaleDateString('en-US',
      { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
    sites.set(siteSlug, { ...venue, siteSlug, slot, id: 'les-compost:' + siteSlug,
      name: venue.name === 'Union Square' ? 'Union Square Greenmarket' : venue.name,
      accepts: 'Food scraps', hours: next ? `Next listed drop-off · ${dateLabel}, ${start}–${end}` : 'Check the organizer for new dates.',
      website: next ? website.replace('{date}', next) : website.replace('{date}/', '') })
  }
  return [...sites.values()]
}

// Sample pins for layers that have no Open Data source yet (ecycleNYC and repair events).
// Replace these by adding verified entries to manual-sites.json.
// Row format: [name, layer, borough, district, lat, lng, hours, accepts, address]
const rows = [
  ['ecycleNYC building program, Sunset Park', 'ecycle', 'Brooklyn', 'CD 7', 40.6560, -74.0090, 'Building enrollment', 'Laptops, phones, TVs (processed by ERI)', 'Sunset Park'],
  ['Downtown Brooklyn e-waste point', 'ecycle', 'Brooklyn', 'CD 2', 40.6920, -73.9857, 'Mon–Sat 10am–6pm', 'Small electronics, cables', 'Downtown Brooklyn'],
  ['Jamaica e-waste drop-off', 'ecycle', 'Queens', 'CD 12', 40.7000, -73.7970, 'Mon–Fri 9am–5pm', 'Electronics', 'Jamaica'],
  ['Repair Café, Flatbush library', 'repair', 'Brooklyn', 'CD 14', 40.6480, -73.9590, '1st Sat 11am–3pm', 'Small appliances, clothes, bikes', 'Flatbush'],
  ['Bushwick repair & swap', 'repair', 'Brooklyn', 'CD 4', 40.7050, -73.9235, '2nd Sun noon–4pm', 'Clothes swap, repairs', 'Bushwick'],
  ['Downtown swap day', 'repair', 'Brooklyn', 'CD 2', 40.6930, -73.9850, 'Last Sat 10am–2pm', 'Books, clothes, housewares', 'Downtown Brooklyn'],
]

const SAMPLE = rows.map((r, i) => ({
  id: `sample-${i}`, sample: true, name: r[0], layer: r[1], borough: r[2], cd: r[3],
  lat: r[4], lng: r[5], hours: r[6], accepts: r[7], address: r[8],
}))

// The intake export records the matched sheet branch by name and street address; the
// sheet's row IDs can move when it is refreshed. Enrich that branch without adding a pin.
const branchKey = (name, address) => JSON.stringify([name, address])
const sheetKeys = new Set(generated.filter(site => site.source === 'Donation sites sheet')
  .map(site => branchKey(site.name, site.address)))
const cityBySheet = new Map(cityDonations.filter(site => site.sheetBranch)
  .map(site => [branchKey(...site.sheetBranch), site]))

function citySite(city, sheet) {
  const { sheetBranch, sourceName, sourceAddress, ...record } = city
  // NYC reassigns sequential OBJECTIDs on refresh. Query the original branch fields.
  const query = new URLSearchParams({ site: sourceName ?? city.name, address: sourceAddress ?? city.address })
  const dsnyMaterials = city.accepts.split(', ')
  const layers = [...new Set([...(sheet?.layers || []), 'donation', ...(dsnyMaterials.includes('Food/Beverage') ? ['food'] : [])])]
  const sheetAccepts = sheet?.accepts || ''
  const originalTags = sheetAccepts.split(',').map(value => value.trim())
  const accepted = [...new Set([...originalTags.filter(t => t && !/^check (with site|what they accept)$/i.test(t)), ...dsnyMaterials])]
  const hours = sheet?.hours && !/^check (before you go|with site)$/i.test(sheet.hours) ? sheet.hours : city.hours
  return {
    ...record, ...sheet, layer: sheet?.layer || 'donation', layers,
    source: sheet?.source || 'DSNY donateNYC', dsnyMaterials, sheetAccepts, accepts: accepted.join(', '),
    hours: hours || 'Check before you go', website: city.website || sheet?.website, phone: sheet?.phone || city.phone,
    description: [...new Set([sheet?.description, city.description].filter(Boolean))].join(' '),
    sources: [`https://data.cityofnewyork.us/resource/gkgs-za6m.json?${query}`],
  }
}

// Real Open Data + our own verified entries, plus the sample pins for layers with no real data yet.
// Every site gets a `layers` list (a site can be in several map categories, e.g. food AND textiles).
// Sites with just one `layer` get a list of one. `layer` stays as the main one, used for its color.
export const SITES = [
  ...organizerDropOffs(today()),
  ...generated.map(site => {
    if (site.name === 'FABSCRAP' && site.address.startsWith('140 58th')) {
      return { ...site, hours: 'By appointment, Tuesday–Saturday 9 AM–5 PM', dsnyGeneralOnly: true,
        accepts: 'Unused fabric, Bolts & yardage, Trims, Leather hides, Yarn cones',
        description: 'Unused fabric in any amount up to 50 lb a visit, including whole bolts. $2 per pound, which may be waived for reusable pieces of 2+ yards. No used clothing, shoes, bedding, curtains or linens.',
        website: 'https://fabscrap.org/recycling-for-individuals',
        sources: ['https://fabscrap.org/recycling-for-individuals', 'https://fabscrap.org/contact'] }
    }
    const city = site.source === 'Donation sites sheet' && cityBySheet.get(branchKey(site.name, site.address))
    return city ? citySite(city, site) : site
  }),
  ...cityDonations.filter(site => !site.sheetBranch || !sheetKeys.has(branchKey(...site.sheetBranch)))
    .map(site => citySite(site)),
  ...manual.map((m, i) => ({ id: `manual-${i}`, ...m })),
  ...SAMPLE,
  ...COAT_DRIVE_SITES,
].map(s => ({ ...s, layers: s.layers || [s.layer] }))
