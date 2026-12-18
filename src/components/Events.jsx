import { useMemo, useState } from 'react'
import { eventReminder, saveCalendar } from '../lib/reminders'
import { SlidersHorizontal, Bell, ChevronLeft, ChevronRight, Navigation, ExternalLink, Clock, MapPin, CalendarDays, ShieldCheck, Monitor, Leaf, Wrench, GraduationCap, Shirt, Flag, Plus } from 'lucide-react'
import SuggestForm from './SuggestForm'
import { LAYERS } from '../data/layers'
import { calendarEvents, safeEvents, eventNames, onDate } from '../data/eventCalendar'
import coatSites from '../data/coat-drive.json'
import { nyToday } from '../data/zones'
import { directionsUrl, distMiles } from '../lib/geo'
import ZIPS from '../data/nyc-zips.json'   // center point of each NYC ZIP code (US Census 2024)

const icons = { '': CalendarDays, coat: Shirt, safe: ShieldCheck, ecycle: Monitor, compost: Leaf, repair: Wrench, workshop: GraduationCap }

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// A date as "2026-11-25", so dates can be compared as plain text.
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// "13:30" -> "1:30 PM"
const ampm = t => {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`
}

const types = Object.entries(eventNames).filter(([id]) => !id || calendarEvents.some(e => e.layer === id))
const venues = [...calendarEvents, ...coatSites]
const boroughs = [...new Set(venues.map(e => e.borough).filter(Boolean))].sort()
const dateLabel = day => new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

function EventReminder({ event, day, today, now }) {
  if (day < key(today) || (day === key(today) && (!event.end || event.end <= now))) return null
  const description = event.through ? 'Download a reminder for the last day of the drive.' : !event.start ? 'All-day reminder. Confirm hours before going.' :
    day === key(today) && event.start <= now ? 'Reminder before this event ends.' : 'Download a calendar reminder for this date.'
  return <button className="btn reminder" title={description}
    onClick={()=>saveCalendar(eventReminder(event,day),'sort-it-'+day+'.ics')}>
    <Bell aria-hidden="true" size={15}/>Remind me
  </button>
}

export default function Events() {
  const today = nyToday()
  const [panel, setPanel] = useState('')
  const [form, setForm] = useState(null)
  const toggle = id => setPanel(prev => prev === id ? '' : id)
  const [type, setType] = useState(() => {
    const t = new URLSearchParams(location.search).get('type')
    return t && t in eventNames ? t : ''
  })
  const todayKey = key(today)
  const [day, setDay] = useState('')
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [borough, setBorough] = useState('')
  const [nta, setNta] = useState('')
  const [zipText, setZipText] = useState('')
  const [zip, setZip] = useState('')          // a recognized NYC ZIP code, once entered
  const [radius, setRadius] = useState(2)     // miles from the ZIP code
  const home = zip ? ZIPS[zip] : null
  const zipError = zipText.length === 5 && !ZIPS[zipText] ? 'That doesn’t look like an NYC ZIP code.' : ''

  const miles = e => (home && e.lat ? distMiles(home, [e.lat, e.lng]) : null)
  const inArea = e => home
    ? e.lat != null && miles(e) <= radius
    : (!borough || e.borough === borough) && (!nta || e.nta === nta)

  const localSites = coatSites.filter(inArea)
  const sitesOn = date => date ? localSites.filter(s => (!s.start || s.start <= date) && (!s.end || s.end >= date)) : localSites
  const matchesArea = (e, date) => e.layer !== 'coat' ? inArea(e) :
    !(home || borough || nta) || sitesOn(date).length > 0
  const keep = (e, date) => (!type || type === e.layer) && matchesArea(e, date)
  const now = new Date().toLocaleTimeString('en-GB', {timeZone:'America/New_York',hour:'2-digit',minute:'2-digit'})

  function jumpTo(date) {
    const d = new Date(date + 'T12:00')
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
    setDay(date)
  }

  function chooseType(id) {
    setType(type === id ? '' : id)
    if (!id || type === id || day) return
    const matches = calendarEvents.filter(e => e.layer === id && matchesArea(e, ''))
    const next = matches.find(e => (e.through || e.date) >= todayKey)
    const focus = next ? (next.date < todayKey ? todayKey : next.date) : matches.at(-1)?.date
    if (focus) setMonth(new Date(focus.slice(0, 7) + '-01T12:00'))
  }

  function enterZip(value) {
    const digits = value.replace(/\D/g, '').slice(0, 5)
    setZipText(digits)
    setZip(ZIPS[digits] ? digits : '')
    if (ZIPS[digits]) { setBorough(''); setNta('') }
  }

  // Dropdown choices come from the events themselves. Neighborhoods only list the chosen borough's.
  const ntas = [...new Set(venues.filter(e => !borough || e.borough === borough).map(e => e.nta).filter(Boolean))].sort()

  // The squares of the month grid: blanks before the 1st, then one per day.
  const cells = useMemo(() => {
    const first = month.getDay()
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return [
      ...Array(first).fill(null),
      ...Array.from({ length: count }, (_, i) => {
        const date = new Date(month.getFullYear(), month.getMonth(), i + 1)
        const k = key(date)
        const events = calendarEvents.filter(e => onDate(e, k) && keep(e, k))
        const dayTypes = types.filter(([id]) => events.some(e => e.layer === id))
        const dateText = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
        const names = dayTypes.map(([, name]) => name).join(', ')
        const label = `${dateText}: ${events.length} event${events.length === 1 ? '' : 's'}${names ? ' · ' + names : ''}`
        return { date, k, dayTypes, label }
      }),
    ]
  }, [month, borough, nta, zip, radius, type])   // eslint-disable-line react-hooks/exhaustive-deps

  const picked = day && new Date(day + 'T12:00')
  const list = calendarEvents.filter(e => (!day || onDate(e, day)) && keep(e, day))
    .map(e => ({ ...e, miles: e.layer === 'coat' && home
      ? Math.min(...sitesOn(day).map(miles)) : miles(e) }))
  list.sort((a, b) => {
    if (home) return a.miles - b.miles
    const pastA = (a.through || a.date) < todayKey, pastB = (b.through || b.date) < todayKey
    if (pastA !== pastB) return pastA ? 1 : -1
    return pastA ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  })
  function step(n) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
    setDay('')
  }

  return (
    <section className="events-page">
      <header className="events-heading">
        <h1 className="page-h">Waste &amp; reuse events</h1>
        <p className="muted">Times are local to NYC. Check the organizer’s page before you go.</p>
        <button className="btn primary event-suggest" aria-haspopup="dialog" aria-label="Suggest an event" onClick={() => setForm({})}><Plus size={16} /><span>Suggest an event</span></button>
      </header>
      {form && <SuggestForm type="event" listing={form.listing} onClose={() => setForm(null)} />}
      <div className="cal-layout">
      <div className="filter-panel" data-panel={panel}>
        <div className="event-toggles">
          <button className={'btn'+(panel==='filters'?' primary':'')} aria-expanded={panel==='filters'} aria-controls="event-filters" onClick={()=>toggle('filters')}>
            <SlidersHorizontal size={16}/> Filters{(type || borough || nta || zip) && ' ('+[type,borough,nta,zip].filter(Boolean).length+')'}
          </button>
          <button className={'btn'+(panel==='calendar'?' primary':'')} aria-expanded={panel==='calendar'} aria-controls="event-calendar" onClick={()=>toggle('calendar')}>
            <CalendarDays size={16}/> Calendar
          </button>
        </div>
        <div id="event-filters">
        <div className="filter-caption"><strong>Event type</strong></div>
        <div className="cats filter-toggles" role="group" aria-label="Event type">
          {types.map(([id, label]) => {
            const Icon = icons[id]
            return <button key={id} data-event-type={id || undefined} className={'chip' + (type === id ? ' on' : '')} aria-pressed={type === id}
              onClick={() => chooseType(id)}><Icon aria-hidden="true" />{label}</button>
          })}
        </div>
      {/* Type a ZIP code to see only events near it, closest first. */}
      <div className="zip-search event-area">
        <label className="zip-field">
          <MapPin size={18} aria-hidden="true" />
          <span className="sr-only">Your ZIP code</span>
          <input type="search" inputMode="numeric" autoComplete="postal-code" placeholder="ZIP code" value={zipText}
            onChange={e => enterZip(e.target.value)} aria-describedby="zip-help" />
        </label>
        {home && (
          <select className="minput" value={radius} onChange={e => setRadius(Number(e.target.value))} aria-label="Distance from your ZIP code">
            {[0.5, 1, 2, 3, 5].map(r => <option key={r} value={r}>Within {r} {r === 1 ? 'mile' : 'miles'}</option>)}
          </select>
        )}
        {home && <button className="linkish" onClick={() => enterZip('')}>Clear</button>}
        {!home && <>
          <select className="minput" aria-label="Borough" value={borough} onChange={e=>{setBorough(e.target.value);setNta('')}}>
            <option value="">All boroughs</option>
            {boroughs.map(b => <option key={b}>{b}</option>)}
          </select>
          <select className="minput" aria-label="Neighborhood" value={nta} onChange={e=>setNta(e.target.value)}>
            <option value="">All neighborhoods</option>
            {ntas.map(n => <option key={n}>{n}</option>)}
          </select>
        </>}
      </div>
      <p id="zip-help" className={zipError ? 'warn small' : 'muted small'} role="status">
        {zipError || (home && 'Closest first. Only mapped locations are shown.')}
      </p>
      </div>
      <div className="cal" id="event-calendar">
        <div className="cal-head">
          <button className="btn" onClick={() => step(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
          <h2>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          <button className="btn" onClick={() => step(1)} aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
        <div className="cal-grid">
          {WEEKDAYS.map(w => <span key={w} className="cal-wd">{w}</span>)}
          {cells.map((c, i) => !c ? <span key={i} /> : (
            <button key={c.k} onClick={() => { setDay(day === c.k ? '' : c.k); setPanel('') }} aria-pressed={day === c.k}
              className={'cal-day' + (c.k === day ? ' on' : '') + (c.k === key(today) ? ' today' : '') + (c.k < key(today) ? ' past' : '')}
              aria-label={c.label} title={c.label}>
              <span>{c.date.getDate()}</span>
              <span className="cal-dots" aria-hidden="true">
                {c.dayTypes.map(([id]) => <span key={id} className="cal-dot" data-event-type={id} />)}
              </span>
            </button>
          ))}
        </div>
      </div>

      </div>
      <div className="cal-list" key={[day,type,borough,nta,zip,radius].join('/')} aria-live="polite" aria-label="Event results" role="region" tabIndex={0}>
      {(type || borough || nta || zip || day) && <div className="event-recap">
        <span>{[type && eventNames[type], zip ? zip+' · '+radius+' mi' : nta || borough, day && dateLabel(day)].filter(Boolean).join(' · ')}</span>
        <button className="linkish" onClick={() => { setType(''); setBorough(''); setNta(''); enterZip(''); setDay('') }}>Clear filters</button>
      </div>}
      <h2 className="cal-title">{picked ? picked.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : type ? eventNames[type] : 'All events'}{day && day < todayKey && ' · Past'}<span>{list.length} {list.length === 1 ? 'event' : 'events'}</span></h2>
        {type === 'safe' && <div className="safe-dates">
          <p role="status">No upcoming DSNY SAFE dates have been announced. <a href={safeEvents[0].website} target="_blank" rel="noreferrer">Check DSNY for 2027 updates</a>.</p>
          <b>Past events · Fall 2026</b>
          <div className="cats filter-toggles" role="group" aria-label="Past SAFE dates">
            {safeEvents.map(e => <button className={'chip' + (day === e.date && keep(e) ? ' on' : '')} key={e.id}
              aria-pressed={day === e.date && keep(e)} onClick={() => { enterZip(''); setBorough(''); setNta(''); jumpTo(e.date) }}>
              {e.borough} · {new Date(e.date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </button>)}
          </div>
        </div>}
      {!list.length && <p className="muted">No matching events{day ? ' on this day' : ''}{home ? ` within ${radius} ${radius === 1 ? 'mile' : 'miles'}` : ''}.</p>}
      <div className="cal-cards">
        {list.map(e => (
          <div key={e.id} className="vcard" data-event-type={e.layer}>
            <div className="event-headline">
              <span className="vbadge"><Clock size={14} aria-hidden="true" />{e.through ? dateLabel(e.date) + ' – ' + dateLabel(e.through) : [!day && dateLabel(e.date), e.start ? `${ampm(e.start)} – ${ampm(e.end)}` : 'See hours'].filter(Boolean).join(' · ')}</span>
              <button className="report-link" aria-label={'Report an event issue for ' + e.name} aria-haspopup="dialog"
                onClick={() => setForm({ listing: { id: e.id, name: e.name, address: e.online ? 'Online' : e.address || e.nta, day: day || e.date, start: e.start } })}>
                <Flag size={14} />Report an event issue
              </button>
            </div>
            <b>{e.name}</b>
            <span className="muted small"><MapPin size={13} aria-hidden="true" /> {e.layer === 'coat' ? 'New York City' : e.online ? 'Online' : e.nta ? `${e.nta}, ${e.borough}` : e.borough}{e.miles != null && ` · ${e.layer === 'coat' ? 'nearest listed drop-off ' : ''}${e.miles.toFixed(1)} mi away`}</span>
            {e.address && <span className="small">{e.address}</span>}
            {!e.start && e.hours && <span className="small">{e.hours}</span>}
            {e.accepts && e.accepts !== eventNames[e.layer] && <span className="small">{e.accepts}</span>}
            <span className="muted small">{eventNames[e.layer] || LAYERS[e.layer]?.name}</span>
            <div className="actions">
              {e.layer === 'coat' && <a className="btn" href="?map=programs&source=coats"><MapPin size={14} />Brooklyn drop-off map</a>}
              {e.date >= todayKey && (e.lat || e.address) && (
                <a className="btn" href={e.lat ? directionsUrl(e) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address)}`} target="_blank" rel="noreferrer">
                  <Navigation size={14} aria-hidden="true" />Directions
                </a>
              )}
              {e.website && <a className="btn" href={e.website} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Website</a>}
              {e.date >= todayKey && e.intakeUrl && <a className="btn" href={e.intakeUrl} target="_blank" rel="noreferrer">Ask about your repair</a>}
              <EventReminder event={e} day={e.through || e.date} today={today} now={now}/>
            </div>
          </div>
        ))}
      </div>
      </div>
      </div>
    </section>
  )
}
