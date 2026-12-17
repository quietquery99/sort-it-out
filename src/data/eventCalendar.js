import manual from './events.json'
import calendar from './les-events.generated.json'
import { routeLabel } from './terms.js'
import { COAT_DRIVE } from './coatDrive'

// Expand only the dates published by the organizer. Do not infer repeat dates from weekday patterns.
export const datedEvents = [...manual, ...calendar.flatMap(({ dates, website, ...venue }, group) =>
  venue.siteSlug ? [] : dates.map(date => ({ ...venue, id: 'les-' + group + '-' + date, date, website: website.replace('{date}', date) }))
)].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))

export const safeEvents = datedEvents.filter(e => e.layer === 'safe')
const drive = { id: 'new-york-cares-coat-drive-' + COAT_DRIVE.start, layer: 'coat', name: COAT_DRIVE.name,
  date: COAT_DRIVE.start, through: COAT_DRIVE.end, website: COAT_DRIVE.url, accepts: 'Donate new or gently used winter coats.' }
export const calendarEvents = [...datedEvents, drive]
export const onDate = (event, day) => event.date <= day && day <= (event.through || event.date)
export const eventNames = {
  '': 'All events', coat: 'Coat Drive', safe: 'DSNY SAFE', ecycle: routeLabel('Electronics Recycling'), compost: 'Food scraps',
  repair: 'Repair cafés', workshop: 'Workshops & panels',
}
