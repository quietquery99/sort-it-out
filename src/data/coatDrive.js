// The New York Cares Coat Drive: dates and link for the banner, and the Brooklyn drop-off sites.
// The sites come from scripts/build-coat-drive.mjs (run it to refresh coat-drive.json).
import sites from './coat-drive.json'

export const COAT_DRIVE = {
  name: 'New York Cares Coat Drive',
  start: '2026-10-01',
  end: '2027-02-28',
  url: 'https://www.newyorkcares.org/coat-drive',
  mapUrl: 'https://www.newyorkcares.org/coat-drive/map',
}

// Today as YYYY-MM-DD in New York, so dates compare as plain strings.
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

export const coatDriveIsOn = (day = today()) => day >= COAT_DRIVE.start && day <= COAT_DRIVE.end

// Only sites still collecting (each site has its own dates within the drive).
// Their dates go in the hours line, e.g. "Every day 9 AM–9 PM · until Feb 28".
const short = date => new Date(date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const COAT_DRIVE_SITES = sites
  .filter(site => !site.end || site.end >= today())
  .map(site => {
    const driveDates = site.start > today() ? `from ${short(site.start)} to ${short(site.end)}` : `until ${short(site.end)}`
    return {
      ...site, driveDates,
      hours: [site.hours, driveDates].filter(Boolean).join(' · '),
      description: [site.description, 'Part of the New York Cares Coat Drive.'].filter(Boolean).join(' '),
    }
  })
