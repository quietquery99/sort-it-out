import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Bell, CalendarDays, ExternalLink, MapPin, Search } from 'lucide-react'
import { CircleMarker, MapContainer, Polygon, useMapEvents } from 'react-leaflet'
import { areas, boroughs, districts, daysOfWeek, nextDate, pickupDays, streams, collectionData, collectionGuide } from '../data/zones'
import { addressChoices, areaAt, loadAreas } from '../lib/collectionAreas'
import BasemapTiles from './BasemapTiles'

// Only the schedule area is shared between guides. Street addresses stay in the search controls.
const AreaContext = createContext(null)
export function PickupProvider({ theme, children }) {
  const [areaId, setAreaId] = useState('')
  return <AreaContext.Provider value={{ areaId, setAreaId, theme }}>{children}</AreaContext.Provider>
}

function BlockPicker({ point, onPoint, polygons, areaId }) {
  const map = useMapEvents({
    click(e) {
      if (map.getZoom() < 15) map.setView(e.latlng, 16)
      else onPoint([e.latlng.lat, e.latlng.lng])
    },
  })
  return <>
    {polygons.filter(p => p.id === areaId).map((p, i) =>
      <Polygon key={i} positions={p.rings} interactive={false} pathOptions={{ color: '#087c69', weight: 2 }} />)}
    {point && <CircleMarker center={point} radius={7} pathOptions={{ color: '#fff', fillOpacity: 1, fillColor: '#087c69' }} />}
  </>
}

function Finder({ mode, onSelect }) {
  const { theme, areaId } = useContext(AreaContext)
  const [address, setAddress] = useState('')
  const [choices, setChoices] = useState([])
  const [message, setMessage] = useState('')
  const [polygons, setPolygons] = useState([])
  const [point, setPoint] = useState(null)
  const request = useRef()
  useEffect(() => () => request.current?.abort(), [])

  async function search(event) {
    event.preventDefault()
    if (!address.trim()) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    onSelect('')
    setChoices([])
    setMessage('Looking up the address…')
    try {
      const matches = await addressChoices(address, controller.signal)
      if (controller.signal.aborted) return
      setChoices(matches)
      setMessage(matches.length ? 'Select your address' : 'No street address found. Include a house number and ZIP code or choose on the map.')
    } catch {
      if (!controller.signal.aborted) setMessage('Address lookup is unavailable. Choose your area or use the map.')
    }
  }
  async function choose(position) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    onSelect('')
    setMessage('Checking the collection area…')
    try {
      const boundaries = await loadAreas()
      if (controller.signal.aborted) return
      const id = areaAt(boundaries, position)
      setPoint(position)
      setPolygons(boundaries)
      onSelect(id || '')
      setMessage(id ? 'Collection area ' + id + ' selected.' : 'No unique DSNY area found. Try a point inside your block or confirm with NYC311.')
      setChoices([])
    } catch {
      setMessage('The area map is unavailable. Use the area selectors below.')
    }
  }
  return <div className="pickup-finder">
    {mode === 'map' ? <>
      <p className="muted small">Zoom in and select your building, away from the street line.</p>
      <MapContainer center={[40.711, -73.95]} zoom={10} className="pickup-map" scrollWheelZoom={false}>
        <BasemapTiles theme={theme} />
        <BlockPicker point={point} onPoint={choose} polygons={polygons} areaId={areaId} />
      </MapContainer>
    </> : <>
      <form onSubmit={search}>
        <input className="input" aria-label="NYC street address" placeholder="House number, street and ZIP" value={address}
          onChange={event => { request.current?.abort(); setAddress(event.target.value); setChoices([]); setMessage('') }} />
        <button type="submit" className="btn primary" disabled={!address.trim()}>Search</button>
      </form>
      <small className="muted">Search sends the address to NYC Planning’s GeoSearch. Omit your apartment number.</small>
    </>}
    <div role="status">{message}</div>
    {choices.map(([label, position]) => <button type="button" key={label} className="btn" onClick={() => choose(position)}>{label}</button>)}
  </div>
}

function AreaSelector() {
  const { areaId, setAreaId } = useContext(AreaContext)
  const [mode, setMode] = useState('')
  const [draft, setDraft] = useState({})
  const code = areas[areaId]?.code || draft.code || ''
  const borough = districts[code]?.borough || draft.borough || ''
  const options = Object.keys(areas).filter(id => areas[id].code === code)
  function change(next) {
    setMode('')
    setAreaId('')
    setDraft(next)
  }
  function toggle(value) {
    setMode(mode === value ? '' : value)
  }
  return <>
    <div className="pickup-tools">
      <button type="button" className="btn" aria-expanded={mode === 'address'} onClick={() => toggle('address')}><Search size={18} />Find by address</button>
      <button type="button" className="btn" aria-expanded={mode === 'map'} onClick={() => toggle('map')}><MapPin size={18} />Pick on map</button>
    </div>
    {mode && <Finder key={mode} mode={mode} onSelect={id => { setDraft({}); setAreaId(id) }} />}
    <div className="pickup-choices">
      <label>Borough<select className="input" value={borough} onChange={e => change({ borough: e.target.value })}>
        <option value="">Select borough</option>
        {boroughs.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>District<select className="input" disabled={!borough} value={code} onChange={e => change({ borough, code: e.target.value })}>
        <option value="">Select district</option>
        {Object.entries(districts).filter(([, d]) => d.borough === borough).map(([id, d]) => <option key={id} value={id}>{d.label}</option>)}
      </select></label>
      <label>Collection area<select className="input" disabled={!code} value={areaId} onChange={e => {
        setDraft({ borough, code }); setAreaId(e.target.value); setMode('')
      }}>
        <option value="">Select area</option>
        {options.map(id => <option key={id} value={id}>{id}</option>)}
      </select></label>
    </div>
    {!areaId && <p className="muted small">Days vary by block. If you don’t know your area code, find your address or pick your building on the map.</p>}
  </>
}

const ICS_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const pretty = date => date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

// Builds a calendar file (.ics): repeats weekly, with an alert the evening before.
function addToCalendar(title, days, areaId) {
  const s = nextDate(days), p = n => String(n).padStart(2, '0')
  const d = `${s.getFullYear()}${p(s.getMonth() + 1)}${p(s.getDate())}`
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SortItOut//EN', 'BEGIN:VEVENT',
    `UID:${title.replace(/\W/g, '')}-${areaId}-${d}@sortitout`, `DTSTAMP:${d}T000000Z`,
    `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${title} pickup`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map(x => ICS_DAY[x]).join(',')}`,
    'BEGIN:VALARM', 'TRIGGER:-PT6H', 'ACTION:DISPLAY', 'DESCRIPTION:Set it out tonight', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = `${title.replace(/\W/g, '-')}-pickup.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function CollectionDay({ stream, compact }) {
  const { areaId } = useContext(AreaContext)
  const days = pickupDays(areas[areaId], stream)
  const [title, color, instructions] = streams[stream]
  const next = nextDate(days)
  const evening = next && new Date(next)
  if (next) evening.setDate(next.getDate() - 1)
  return <div className="pickup-card" style={{ '--c': color }}>
    <b>{title}</b>
    {next ? <>
      <strong>{days.map(d => daysOfWeek[d]).join(' · ')}</strong>
      <span>Next pickup after today · {pretty(next)}</span>
      <span>Set out · {pretty(evening)} evening</span>
      <span className="muted small">{instructions}</span>
      {!compact && <button className="btn" onClick={() => addToCalendar(title, days, areaId)} aria-label={'Remind me about ' + title}>
        <Bell size={17} aria-hidden="true" />Remind me</button>}
    </> : <span>Day unavailable for this area. Confirm with NYC311.</span>}
  </div>
}

export default function Pickup({ only }) {
  const { areaId } = useContext(AreaContext)
  const keys = only || ['trash', 'recycling', 'compost', 'bulk']
  return <section className={'pickup-schedule' + (only ? ' compact' : '')} aria-label="Local pickup schedule">
    <h3><CalendarDays size={20} aria-hidden="true" />Pickup schedule</h3>
    <AreaSelector />
    {areaId && <div aria-live="polite">
      <div className="pickup-cards">{keys.map(stream => <CollectionDay key={stream} compact={!!only} stream={stream} />)}</div>
      <p className="small muted">Set out by midnight the evening before collection. Truck arrival times vary. Check for holiday and storm changes.</p>
      {!only && <p className="small muted">For bulky metal or rigid plastic items, use recycling day. A reminder downloads a weekly calendar file with an alert the evening before.</p>}
      <div className="pickup-sources small">
        <a href={collectionData} target="_blank" rel="noreferrer">DSNY area data</a>
        <a href={collectionGuide} target="_blank" rel="noreferrer">NYC311 rules and holidays</a>
      </div>
    </div>}
    {!only && <div className="vcard" style={{ '--c': '#B26A00', maxWidth: 560 }}>
      <b>Fridge or air conditioner?</b>
      <span className="muted small">Check whether the refrigerant needs special handling before you schedule pickup.</span>
      <a className="btn primary" href="https://portal.311.nyc.gov/article/?kanumber=KA-01792" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Refrigerant removal</a>
    </div>}
  </section>
}
