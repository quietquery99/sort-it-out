import manual from './events.json'
import calendar from './les-events.generated.json'

// Expand only the dates published by the organizer. Do not infer repeat dates from weekday patterns.
export const datedEvents = [...manual, ...calendar.flatMap(({ dates, website, ...venue }, group) =>
  dates.map(date => ({ ...venue, id: 'les-' + group + '-' + date, date, website: website.replace('{date}', date) }))
)].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))

export const safeEvents = datedEvents.filter(e => e.layer === 'safe')
export const eventNames = {
  '': 'All events', safe: 'DSNY SAFE', ecycle: 'Electronics recycling', compost: 'Food scraps',
  repair: 'Repair cafés', workshop: 'Workshops & talks',
}
