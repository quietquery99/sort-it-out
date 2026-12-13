import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, CalendarDays, ExternalLink, MapPin, Search, Trash2, Recycle, Leaf, Armchair, Refrigerator } from 'lucide-react'
import { CircleMarker, MapContainer, Polygon, Tooltip, useMapEvents } from 'react-leaflet'
import { areas, boroughs, districts, daysOfWeek, nextDate, pickupDays, streams, collectionData, collectionGuide } from '../data/zones'
import { addressChoices, areaAt, loadAreas } from '../lib/collectionAreas'
import BasemapTiles from './BasemapTiles'

// Only the schedule area is shared between guides. Street addresses stay in the search controls.
const AreaContext = createContext(null)
export function PickupProvider({ theme, children }) {
  const [areaId, setAreaId] = useState('')
  return <AreaContext.Provider value={{ areaId, setAreaId, theme }}>{children}</AreaContext.Provider>
}

// Keep the highlighted area and address candidates in the same Leaflet instance.
function BlockPicker({ point, choices, onPoint, polygons, areaId, draft }) {
  const map = useMapEvents({ click: e => onPoint([e.latlng.lat, e.latlng.lng]) })
  const selected = useMemo(() => polygons.filter(p => {
    if (areaId) return p.id === areaId
    const code = areas[p.id]?.code
    return draft.code ? code === draft.code : draft.borough && districts[code]?.borough === draft.borough
  }), [polygons, areaId, draft])
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }))
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  useEffect(() => {
    if (point) map.setView(point, 17, { animate: false })
    else if (choices.length) map.fitBounds(choices.map(([, p]) => p), { padding: [32, 32], maxZoom: 17, animate: false })
    else if (selected.length) map.fitBounds(selected.flatMap(p => [[p.south, p.west], [p.north, p.east]]),
      { padding: [14, 14], maxZoom: 17, animate: false })
  }, [map, point, choices, selected])
  return <>
    {areaId && selected.map((p, i) =>
      <Polygon key={i} positions={p.rings} interactive={false} pathOptions={{ color: '#087c69', weight: 2 }} />)}
    {point && <CircleMarker center={point} radius={8} interactive={false} pathOptions={{ color: '#fff', fillOpacity: 1, fillColor: '#087c69' }} />}
    {choices.map(([label, position], i) => <CircleMarker key={label} center={position} radius={13}
      bubblingMouseEvents={false} eventHandlers={{ click: () => onPoint(position, label) }}
      pathOptions={{ color: '#fff', fillOpacity: 1, fillColor: '#087c69', weight: 2 }}>
      <Tooltip permanent direction="center" className="pickup-pin">{i + 1}</Tooltip>
    </CircleMarker>)}
  </>
}

function AreaSelector({ compact, children }) {
  const { areaId, setAreaId, theme } = useContext(AreaContext)
  const [expanded, setExpanded] = useState(!compact)
  const [draft, setDraft] = useState({})
  const [address, setAddress] = useState('')
  const [choices, setChoices] = useState([])
  const [message, setMessage] = useState('')
  const [point, setPoint] = useState(null)
  const [polygons, setPolygons] = useState([])
  const request = useRef(null)
  const timer = useRef(null)
  const code = areas[areaId]?.code || draft.code || ''
  const borough = districts[code]?.borough || draft.borough || ''
  const options = Object.keys(areas).filter(id => areas[id].code === code)
  function cancel() {
    clearTimeout(timer.current)
    request.current?.abort()
  }
  useEffect(() => () => cancel(), [])
  useEffect(() => {
    if (!expanded) return
    let active = true
    loadAreas().then(rows => { if (active) setPolygons(rows) })
      .catch(() => { if (active) setMessage('The area map is unavailable. Choose your borough, district and collection area.') })
    return () => { active = false }
  }, [expanded])

  function change(next, id = '') {
    cancel()
    setChoices([])
    setPoint(null)
    setMessage('')
    setAddress('')
    setAreaId(id)
    setDraft(next)
  }

  async function choose(position, label = '', value = label) {
    change({})
    setAddress(value)
    setPoint(position)
    const controller = new AbortController()
    request.current = controller
    setMessage('Checking the collection area…')
    try {
      const boundaries = await loadAreas()
      if (controller.signal.aborted) return
      const id = areaAt(boundaries, position)
      setPolygons(boundaries)
      setAreaId(id || '')
      setMessage(id ? (label ? label + ' · ' : '') + 'Collection area ' + id + ' selected.' : 'No unique DSNY area found. Try a point inside your block or confirm with NYC311.')
    } catch {
      if (!controller.signal.aborted) setMessage('The area map is unavailable. Use the area selectors.')
    }
  }
  async function search(value) {
    const query = value.trim()
    if (!query) return
    cancel()
    const controller = new AbortController()
    request.current = controller
    setMessage('Looking up the address…')
    try {
      const matches = await addressChoices(query, controller.signal)
      if (controller.signal.aborted) return
      if (matches.length === 1 && matches[0][0].split(' ')[0] === query.split(' ')[0]) {
        // Show the only matching house automatically, without replacing text mid-typing.
        const [label, position] = matches[0]
        choose(position, label, value)
        return
      }
      setChoices(matches)
      setMessage(matches.length ? 'Select your address' : 'No address found. Include a house number and ZIP or pick on the map.')
    } catch {
      if (!controller.signal.aborted) setMessage('Address lookup is unavailable. Choose your area or use the map.')
    }
  }

  function type(value) {
    change({})
    setAddress(value)
    if (value.trim().length >= 5) timer.current = setTimeout(() => search(value), 450)
  }

  return <>
    {compact && <div className="pickup-tools">
      <button type="button" className="btn" aria-expanded={expanded} onClick={() => { cancel(); setExpanded(!expanded) }}>
        <MapPin size={18} />{expanded ? 'Hide address and map' : 'Find by address or map'}
      </button>
    </div>}
    {expanded && <div className="pickup-finder">
      <h3><Search size={20} aria-hidden="true" />Find by address</h3>
      <form onSubmit={e => { e.preventDefault(); search(address) }}>
        <input className="input" aria-label="NYC street address" placeholder="House number, street and ZIP" value={address}
          autoComplete="off" onChange={e => type(e.target.value)} />
        <button type="submit" className="btn primary" disabled={!address.trim()}>Search</button>
      </form>
      <small className="muted">NYC Planning’s GeoSearch checks addresses as you type. Leave out your apartment number.</small>
      <div role="status" className="pickup-message">{message}</div>
      {choices.map(([label, position], i) => <button type="button" key={label} className="btn" onClick={() => choose(position, label)}>{i + 1}. {label}</button>)}
      <MapContainer center={[40.711, -73.95]} zoom={10} className="pickup-map" scrollWheelZoom={false}>
        <BasemapTiles theme={theme} />
        <BlockPicker point={point} choices={choices} onPoint={choose} polygons={polygons} areaId={areaId} draft={draft} />
      </MapContainer>
      <small className="muted">Or zoom in and select your building on the map, away from the street line.</small>
    </div>}
    <div className="pickup-results">
      <h3><CalendarDays size={20} aria-hidden="true" />Pickup schedule</h3>
      <div className="pickup-choices">
        <label>Borough<select className="input" value={borough} onChange={e => change({ borough: e.target.value })}>
          <option value="">Select borough</option>
          {boroughs.map(name => <option key={name}>{name}</option>)}
        </select></label>
        <label>District<select className="input" disabled={!borough} value={code} onChange={e => change({ borough, code: e.target.value })}>
          <option value="">Select district</option>
          {Object.entries(districts).filter(([, d]) => d.borough === borough).map(([id, d]) => <option key={id} value={id}>{d.label}</option>)}
        </select></label>
        <label>Collection area<select className="input" disabled={!code} value={areaId} onChange={e => change({ borough, code }, e.target.value)}>
          <option value="">Select area</option>
          {options.map(id => <option key={id} value={id}>{id}</option>)}
        </select></label>
      </div>
      {!areaId && <p className="muted small">Pickup days vary by block. Select an address, a building on the map or a collection area to see your days.</p>}
      {children}
    </div>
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

const wasteIcons = { trash: Trash2, recycling: Recycle, compost: Leaf, bulk: Armchair, metal: Recycle }
function CollectionDay({ stream, compact }) {
  const { areaId } = useContext(AreaContext)
  const Icon = wasteIcons[stream]
  const days = pickupDays(areas[areaId], stream)
  const [title, color, instructions] = streams[stream]
  const next = nextDate(days)
  const evening = next && new Date(next)
  if (next) evening.setDate(next.getDate() - 1)
  return <div className="pickup-card" style={{ '--c': color }}>
    <b><Icon size={21} aria-hidden="true" />{title}</b>
    {!areaId ? <span className="muted small">{instructions}</span> : next ? <>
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
    <AreaSelector compact={!!only}>
      {(areaId || !only) && <div aria-live="polite">
        <div className="pickup-cards">{keys.map(stream => <CollectionDay key={stream} compact={!!only} stream={stream} />)}</div>
        <p className="small muted">Set out by midnight the evening before collection. Truck arrival times vary. Check for holiday and storm changes.</p>
        {!only && areaId && <p className="small muted">For bulky metal or rigid plastic items, use recycling day. A reminder downloads a weekly calendar file with an alert the evening before.</p>}
        <div className="pickup-sources small">
          <a href={collectionData} target="_blank" rel="noreferrer">DSNY area data</a>
          <a href={collectionGuide} target="_blank" rel="noreferrer">NYC311 rules and holidays</a>
        </div>
      </div>}
      {!only && <div className="pickup-special">
        <div>
          <h3><Refrigerator size={20} aria-hidden="true" />Special collection</h3>
          <p className="muted small">Fridge or air conditioner? Check if it needs refrigerant removal before scheduling pickup.</p>
        </div>
        <a className="btn primary" href="https://portal.311.nyc.gov/article/?kanumber=KA-01792" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Refrigerant removal</a>
      </div>}
    </AreaSelector>
  </section>
}
