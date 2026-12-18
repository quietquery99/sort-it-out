import { setOutRules, trashRulesSource } from '../data/setOutRules'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { learnTitles } from '../data/terms'
import { CircleHelp, ChartColumn, Info, Bell, CalendarDays, ExternalLink, MapPin, Search, Trash2, Recycle, Leaf, Armchair, Refrigerator } from 'lucide-react'
import { CircleMarker, MapContainer, Polygon, Tooltip, useMapEvents } from 'react-leaflet'
import { areas, boroughs, districts, daysOfWeek, nextDate, pickupDays, streams, collectionData, collectionGuide } from '../data/zones'
import { addressChoices, areaAt, loadAreas } from '../lib/collectionAreas'
import { saveCalendar } from '../lib/reminders'
import BasemapTiles from './BasemapTiles'

import { AreaContext } from './PickupProvider'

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

function AreaSelector({ compact, children, onPage }) {
  const { areaId, setAreaId, theme } = useContext(AreaContext)
  const rules = useRef(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [small, setSmall] = useState(() => window.matchMedia('(max-width:980px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width:980px)')
    const update = () => setSmall(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const showMap = !small || compact || mapOpen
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
    if (!expanded || !showMap) return
    let active = true
    loadAreas().then(rows => { if (active) setPolygons(rows) })
      .catch(() => { if (active) setMessage('The area map is unavailable. Choose your borough, district and collection area.') })
    return () => { active = false }
  }, [expanded, showMap])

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
      <div className="address-search" onKeyDown={e => {
        if (e.key === 'Escape') { cancel(); setChoices([]); setMessage('') }
      }}>
      <form onSubmit={e => { e.preventDefault(); search(address) }}>
        <input className="input" aria-label="NYC street address" placeholder="House number, street and ZIP" value={address}
          autoComplete="off" onChange={e => type(e.target.value)} />
        <button type="submit" className="btn primary" disabled={!address.trim()}>Search</button>
      </form>
      {choices.length > 0 && <div className="address-list">
        {choices.map(([label, position], i) => <button type="button" key={label} onClick={() => choose(position, label)}>{i + 1}. {label}</button>)}
      </div>}
      </div>
      <small className="muted">NYC Planning GeoSearch · Leave out your apartment number.</small>
      <div role="status" className="pickup-message">{message}</div>
      {small && !compact && <button type="button" className="btn" aria-expanded={showMap} onClick={() => setMapOpen(!mapOpen)}>
        <MapPin size={17}/>{showMap ? 'Hide map' : 'Choose on map'}
      </button>}
      {showMap && <><MapContainer center={[40.711, -73.95]} zoom={10} className="pickup-map" scrollWheelZoom={false}>
        <BasemapTiles theme={theme} />
        <BlockPicker point={point} choices={choices} onPoint={choose} polygons={polygons} areaId={areaId} draft={draft} />
      </MapContainer>
      <small className="muted">Or zoom in and select your building on the map, away from the street line.</small></>}
    </div>}
    <div className="pickup-results">
      <div className="schedule-title">
        <h3><CalendarDays size={20} aria-hidden="true" />Pickup schedule</h3>
        {!compact && <button className="pickup-info" aria-haspopup="dialog" onClick={()=>rules.current.showModal()}>
          <Info size={16}/>Rules &amp; reminders</button>}
      </div>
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
      {!areaId && <p className="muted small">Select an address, a building on the map or a collection area to see your pickup days.</p>}
      {children}
      {!compact && <>
        <div className="pickup-links">
          <button className="btn" onClick={()=>onPage('quiz')}><CircleHelp size={18}/>{learnTitles.quiz}</button>
          <button className="btn" onClick={()=>onPage('district',code)}><ChartColumn size={18}/>{learnTitles.district}</button>
        </div>
        <dialog className="learn-dialog pickup-rules" ref={rules} aria-labelledby="rules-title">
          <form method="dialog"><h2 id="rules-title">Rules &amp; reminders</h2><button className="btn">Close</button></form>
          <p>Next pickup shows the next scheduled day after today. Set out materials by midnight the evening before. Truck arrival times vary. Check for holiday and storm changes.</p>
          {Object.entries(streams).map(([key,[title,,instructions]])=><p key={key}><b>{title}</b> · {instructions}</p>)}
          <p>Remind me downloads a weekly calendar file with an alert the evening before. Holiday changes are not included.</p>
          {setOutRules.map(([heading, lines, link]) => <section key={heading} className="pickup-rule">
            <h3>{heading}</h3>
            <ul>{lines.map(line => <li key={line}>{line}</li>)}</ul>
            {link && <a href={link[0]} target="_blank" rel="noreferrer">{link[1]}</a>}
          </section>)}
          <PickupSources/>
        </dialog>
      </>}
    </div>
  </>
}

const ICS_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const pretty = (date, weekday = 'long') => date.toLocaleDateString('en-US', { weekday, month: 'short', day: 'numeric' })

// Builds a calendar file (.ics): repeats weekly, with an alert the evening before.
function addToCalendar(stream, days, areaId) {
  const [title] = streams[stream]
  // Preserve the calendar ID for residents who saved the previous pickup title.
  const uid = stream === 'compost' ? 'Curbsidecompost' : title.replace(/\W/g, '')
  const s = nextDate(days), p = n => String(n).padStart(2, '0')
  const d = `${s.getFullYear()}${p(s.getMonth() + 1)}${p(s.getDate())}`
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SortItOut//EN', 'BEGIN:VEVENT',
    `UID:${uid}-${areaId}-${d}@sortitout`, `DTSTAMP:${d}T000000Z`,
    `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${stream === 'compost' ? title : title + ' pickup'}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map(x => ICS_DAY[x]).join(',')}`,
    'BEGIN:VALARM', 'TRIGGER:-PT6H', 'ACTION:DISPLAY', 'DESCRIPTION:Set it out tonight', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  saveCalendar(ics, `${title.replace(/\W/g, '-')}-pickup.ics`)
}

const wasteIcons = { trash: Trash2, recycling: Recycle, compost: Leaf, bulk: Armchair, metal: Recycle }
function PickupSources() {
  return <div className="pickup-sources small">
    <a href={collectionData} target="_blank" rel="noreferrer">DSNY area data</a>
    <a href={collectionGuide} target="_blank" rel="noreferrer">NYC311 rules and holidays</a>
    <a href={trashRulesSource[0]} target="_blank" rel="noreferrer">{trashRulesSource[1]}</a>
  </div>
}

function CollectionDay({ stream, compact }) {
  const { areaId } = useContext(AreaContext)
  const Icon = wasteIcons[stream]
  const days = pickupDays(areas[areaId], stream)
  const [title, color, instructions] = streams[stream]
  const next = nextDate(days)
  const evening = next && new Date(next)
  if (next) evening.setDate(next.getDate() - 1)
  return <div className="pickup-card" style={{ '--c': color }}>
    <div className="day-title">
      <b><Icon size={20} aria-hidden="true" />{title}</b>
      {!compact && next && <button className="btn" onClick={() => addToCalendar(stream, days, areaId)} aria-label={'Remind me about ' + title}
        title="Download a weekly calendar reminder"><Bell size={16} aria-hidden="true" /><span>Remind me</span></button>}
    </div>
    {!areaId ? <span className="muted small">{instructions}</span> : next ? <>
      <strong>{days.map(d => compact ? daysOfWeek[d] : daysOfWeek[d].slice(0,3)).join(' · ')}</strong>
      {compact ? <>
        <span>Next pickup after today · {pretty(next)}</span>
        <span>Set out · {pretty(evening)} evening</span>
      </> : <div className="day-dates">
        <div><span>Next pickup</span>{pretty(next, 'short')}</div>
        <div><span>Set out in the evening</span>{pretty(evening, 'short')}</div>
      </div>}
      <span className="muted small day-instructions">{instructions}</span>
    </> : <span>Day unavailable for this area. <a href={collectionGuide}>Confirm with NYC311</a>.</span>}
  </div>
}

export default function Pickup({ only, onPage }) {
  const { areaId } = useContext(AreaContext)
  const keys = only || ['trash', 'recycling', 'compost', 'bulk']
  return <section className={'pickup-schedule' + (only ? ' compact' : '')} aria-label="Local pickup schedule">
    <AreaSelector compact={!!only} onPage={onPage}>
      {(areaId || !only) && <div className="pickup-cards" aria-live="polite">
        {keys.map(stream => <CollectionDay key={stream} compact={!!only} stream={stream} />)}
      </div>}
      {only && areaId && <div>
        <p className="small muted">Set out by midnight the evening before collection. Truck arrival times vary. Check for holiday and storm changes.</p>
        <PickupSources/>
      </div>}
      {!only && <div className="pickup-special">
        <div>
          <h3><Refrigerator size={20} aria-hidden="true" />Special collection</h3>
          <p className="muted small">Check fridges and air conditioners for refrigerant removal before pickup.</p>
        </div>
        <a className="btn primary" href="https://portal.311.nyc.gov/article/?kanumber=KA-01792" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Refrigerant removal</a>
      </div>}
    </AreaSelector>
  </section>
}
