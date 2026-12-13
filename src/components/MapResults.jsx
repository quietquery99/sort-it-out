import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleMarker, MapContainer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { ChevronRight, Clock, ExternalLink, MapPin, Navigation, Phone, X } from 'lucide-react'
import BasemapTiles from './BasemapTiles'
import { methodIcons } from './methodIcons'
import { directionsUrl, distMiles } from '../lib/geo'
import { placeHours } from '../lib/guideOptions'
import { sourceLink } from '../data/shopDirectory'
import { electronicsSource, textilesSource, mapMethods, methodColors, sources } from '../data/mapPlaces'

const batch = 40
const count = n => n.toLocaleString('en-US')
const point = row => [row.site.lat, row.site.lng]
const color = row => methodColors[row.services[0].method]
const unique = values => [...new Set(values.filter(Boolean))]
const methodLabel = Object.fromEntries(mapMethods.map(m => [m.id, m.label]))
const summary = row => unique(row.services.map(s => s.method)).map(id => methodLabel[id]).join(' · ')
const address = site => site.address?.includes(',') ? site.address :
  [site.address || site.nta, site.borough, site.zip].filter(Boolean).join(', ')

// At city scale nearby pins share a count. At street scale a shared point
// still provides access to every tenant via "Next place".
function PlacePins({ groups, focus, select, position }) {
  const map = useMap()
  useEffect(() => {
    const layer = L.layerGroup().addTo(map)
    const points = [...groups.values()].map(group => point(group[0]))
    if (points.length) map.fitBounds(points, { padding: [24, 24], maxZoom: 15, animate: false })
    function draw() {
      layer.clearLayers()
      const bounds = map.getBounds().pad(.06)
      const zoom = map.getZoom()
      const cells = new Map()
      for (const group of groups.values()) {
        const center = point(group[0])
        if (!bounds.contains(center)) continue
        const pixel = map.project(center, zoom)
        const key = zoom >= 16 ? center.join() : Math.floor(pixel.x / 46) + '/' + Math.floor(pixel.y / 46)
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(...group)
      }
      for (const rows of cells.values()) {
        const first = rows[0]
        const cluster = rows.some(row => row.site.lat !== first.site.lat || row.site.lng !== first.site.lng)
        const center = cluster ? L.latLngBounds(rows.map(point)).getCenter() : point(first)
        const label = cluster ? 'Zoom in to ' + count(rows.length) + ' listings' : first.site.name
        const badge = document.createElement('span')
        badge.className = cluster ? 'map-cluster' : 'map-single'
        if (cluster) badge.textContent = count(rows.length)
        else badge.style.background = color(first)
        const size = cluster ? 36 : 26
        const icon = L.divIcon({ className: 'map-marker', html: badge, iconSize: [size, size] })
        const marker = L.marker(center, { icon, title: label, alt: label, keyboard: true }).on('click', () => {
          if (!cluster) return select(first)
          select(null)
          map.setView(center, Math.min(zoom + 2, 16))
        }).addTo(layer)
        marker.getElement()?.setAttribute('aria-label', label)
      }
    }
    const close = () => select(null)
    draw()
    map.on('moveend', draw)
    map.on('click', close)
    return () => { map.off('moveend', draw); map.off('click', close); layer.remove() }
  }, [groups, map, select])
  useEffect(() => { if (position) map.setView(position, 14) }, [map, position])
  useEffect(() => {
    if (!focus?.mapped) return
    const zoom = Math.max(map.getZoom(), 15)
    const narrow = map.getSize().x < 660
    const center = map.project(point(focus), zoom).add(narrow ? [0, 104] : [148, 0])
    map.setView(map.unproject(center, zoom), zoom, { animate: false })
  }, [map, focus])
  return null
}


function LocationDetails({ row, group, select, date, onOpenItem, fromGuide }) {
  const { site, services, mapped } = row
  const shop = services.some(s => s.source === 'shop') && row.shop
  const community = services.some(s => s.directory)
  const isDonation = services.some(s => s.directory && s.method === 'donate')
  const available = unique(services.filter(s => s.method === 'goods').map(s => s.material))
  const electronics = services.some(s => s.source === 'electronics')
  const textiles = unique(services.map(s => s.intake))
  const textileContact = services.find(s => s.intake)?.site
  const rules = services.filter(s => s.ruleId && !s.directory)
  const hours = unique(rules.map(s => placeHours(s.site)))
  const commonHours = hours.length === 1 ? hours[0] : (electronics || textileContact) && !isDonation ? null : site.hours || shop?.hours
  const phone = textileContact?.phone || site.phone || shop?.phone
  const website = site.website || site.href || shop?.website
  const labels = unique(services.map(s => s.material))
  const links = new Map()
  if (community) for (const url of site.sources || []) links.set(url, url.includes('data.cityofnewyork.us') ? 'City directory record' : url === site.coordinateSource ? 'Address match' : 'Service information')
  if (site.layer === 'compost') links.set('https://data.cityofnewyork.us/d/if26-z6xq', 'NYC food scrap drop-offs')
  if (electronics) links.set(electronicsSource, 'NYC electronics drop-off directory')
  if (textileContact) links.set(textilesSource, 'DSNY clothing and textile directory')
  for (const service of rules) {
    for (const url of service.site.sources || []) links.set(url, service.source === 'program' ? 'Operator information' : 'Facility guidance')
  }
  for (const record of shop?.records || []) links.set(...sourceLink(record))
  const index = group.indexOf(row)
  return <section className="shop-info" aria-label="Location details" aria-live="polite">
    <button className="shop-close" aria-label="Close location details" onClick={() => select(null)}><X size={18} /></button>
    {group.length > 1 && <button className="linkish" onClick={() => select(group[(index + 1) % group.length])}>
      {index + 1} of {group.length} here · Next place
    </button>}
    <span className="place-kicker">{summary(row)}</span>
    <strong>{site.name}</strong>
    {!site.programOnly && <span><MapPin size={14} /> {address(site) || 'Map location only'}</span>}
    {site.type && !site.name.includes(site.type) && <span>{site.type}</span>}
    {site.operator && <span>Operator · {site.operator}</span>}
    {electronics && <span className="place-contact">NYC lists this branch for e-waste. Confirm your device, fees and drop-off hours before visiting.</span>}
    {textileContact && <span className="place-contact">Confirm items and hours with the operator before visiting. Market collections may be seasonal.</span>}
    {textiles.map((intake, i) => <div key={i}>
      <b>{intake.kind}</b>
      <p>{intake.accepts || 'Ask the operator which textiles they accept.'}</p>
      {intake.note && <p>{intake.note}</p>}
      {intake.website && intake.website !== website && <a href={intake.website} target="_blank" rel="noreferrer">Textile program</a>}
    </div>)}
    {commonHours && <span><Clock size={14} /> {commonHours}</span>}
    {phone && <span><Phone size={14} /> {phone}</span>}
    {site.email && <a href={'mailto:' + site.email}>{site.email}</a>}
    <div className="actions">
      {mapped && <a className="btn primary" href={directionsUrl(site)} target="_blank" rel="noreferrer"><Navigation size={14} />Directions</a>}
      {website && <a className="btn" href={website} target="_blank" rel="noreferrer"><ExternalLink size={14} />Website</a>}
    </div>
    {available.length > 0 && <div className="place-contact"><b>Available here</b> · {available.join(', ')}<br />Intake is unconfirmed. Ask before bringing items.</div>}
    {community && site.listingNote && <span>{site.listingNote}</span>}
    {!site.programOnly && !available.length && (shop || community || !mapped) && <span className="place-contact">{mapped
      ? 'Confirm services, hours and item acceptance before visiting.' : 'Contact only · Confirm the service address directly.'}</span>}
    {site.layer === 'compost' && <div><b>Community drop-off</b><p>{site.accepts}</p>Confirm hours and accepted scraps with the host. Seasonal schedules may vary.</div>}
    {isDonation && site.accepts && site.accepts !== 'Check with site' && <div><b>Listed materials</b><br />{site.accepts}</div>}
    {isDonation && site.description && <div>{site.description}</div>}
    {shop && <div><b>Shop listing</b><br />{unique(services.filter(s => s.source === 'shop').map(s => s.material)).join(' · ')}</div>}
    {shop?.accepts && !isDonation && <div><b>Listed intake</b><br />{shop.accepts}</div>}
    {shop?.available && shop.available !== shop.accepts && <div><b>Available</b><br />{shop.available}</div>}
    {rules.length > 0 && <div><b>Item guidance</b>
      {rules.map(s => {
        const notes = unique([...(s.site.notes || []), ...[].concat(s.site.note || [])])
          .filter(text => !s.site.serviceHours?.includes(text))
        const time = placeHours(s.site)
        return <details key={s.ruleId} open={fromGuide || rules.length === 1}>
          <summary>{s.itemName}</summary>
          {time && time !== commonHours && <p>{time}</p>}
          {notes.map(note => <p key={note}>{note}</p>)}
          <button className="linkish" onClick={() => onOpenItem(s.itemId, s.guideMethod || s.method)}>View disposal rules</button>
        </details>
      })}
    </div>}
    {site.layer !== 'compost' && !rules.length && !shop && !isDonation && !textileContact && labels.length > 0 && <span>{labels.join(', ')}</span>}
    <details><summary>Sources</summary>
      <span>{unique(services.map(s => s.source === 'donation' ? site.source || sources.donation : sources[s.source])).join(' · ')}</span>
      {site.verified && <small>Last verified {site.verified}</small>}
      {shop && <small>Shop directory · {date}</small>}
      {[...links].map(([url, label]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label}</a>)}
    </details>
  </section>
}

function PlaceRow({ row, miles, selected, onClick }) {
  const { site, services } = row
  const Icon = methodIcons[services[0].method]
  const labels = unique(services.map(s => s.category))
  const mainLabel = services.every(s => s.intake) ? 'Textiles · ' + services[0].intake.kind :
    site.type && !site.name.includes(site.type) ? site.type :
    (services.every(s => s.method === 'goods') ? 'Available · ' : '') + labels.slice(0, 2).join(' · ') + (labels.length > 2 ? ' +' + (labels.length - 2) : '')
  return <button className="msite" aria-pressed={selected} onClick={onClick} style={{ '--place-color': color(row) }}>
    <span className="place-icon"><Icon size={17} aria-hidden="true" /></span>
    <span className="place-copy">
      <b>{site.name}</b>
      <span className="small">{site.programOnly ? "Program · Check locations online" : address(site) || 'Map location only'}</span>
      <span className="place-label">{mainLabel}{!row.mapped && ' · Contact only'}</span>
    </span>
    {miles != null ? <span className="small">{miles.toFixed(1)} mi</span> : <ChevronRight size={16} className="muted" aria-hidden="true" />}
  </button>
}

export default function MapResults({ rows, position, theme, date, onOpenItem, fromGuide }) {
  const [limit, setLimit] = useState(batch)
  const [selected, select] = useState(null)
  const list = useRef(null)
  const box = useRef(null)
  const focus = selected && rows.includes(selected) ? selected : null
  const locations = useMemo(() => rows.filter(row => row.mapped), [rows])
  const groups = useMemo(() => {
    const result = new Map()
    for (const row of locations) {
      const key = point(row).join()
      if (!result.has(key)) result.set(key, [])
      result.get(key).push(row)
    }
    return result
  }, [locations])
  const ranked = useMemo(() => {
    if (!position) return [...locations, ...rows.filter(row => !row.mapped)].map(row => ({ row }))
    return rows.map(row => ({ row, miles: row.mapped ? distMiles(position, point(row)) : null }))
      .sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity))
  }, [rows, locations, position])
  useEffect(() => {
    list.current.scrollTop = 0
    setLimit(batch)
    select(null)
  }, [ranked])
  useEffect(() => {
    if (!focus) return
    const rect = box.current.getBoundingClientRect()
    if (rect.bottom > window.innerHeight || rect.top < 0) box.current.scrollIntoView({ block: 'center' })
  }, [focus])
  return <div className="mapgrid" onKeyDown={e => { if (e.key === 'Escape') select(null) }}>
    <div className="mlist" ref={list}>
      <p className="mcount" role="status"><b>{count(rows.length)} {rows.length === 1 ? 'listing' : 'listings'}</b>
        {rows.length !== locations.length && ' · ' + count(locations.length) + ' mapped'}
        {position && ' · closest first'}</p>
      {!rows.length && <p className="muted pad">No matches. Try another category or clear the filters.</p>}
      {ranked.slice(0, limit).map(({ row, miles }) => <PlaceRow key={row.key} row={row} miles={miles} selected={focus === row} onClick={() => select(row)} />)}
      {ranked.length > limit && <button className="btn" onClick={() => setLimit(n => n + batch)}>Show more places</button>}
    </div>
    <div className="shop-map" ref={box}>
      <MapContainer center={[40.7, -73.95]} zoom={11} zoomSnap={0.5} className="mapbox" preferCanvas>
        <BasemapTiles theme={theme} />
        <PlacePins groups={groups} position={position} focus={focus} select={select} />
        {position && <CircleMarker center={position} radius={8} pathOptions={{ color: '#fff', fillColor: '#2563eb', fillOpacity: 1 }} />}
        {focus?.mapped && <CircleMarker center={point(focus)} radius={10} interactive={false}
          pathOptions={{ color: '#fff', weight: 3, fillColor: color(focus), fillOpacity: 1 }} />}
      </MapContainer>
      {!locations.length && !focus && <span className="map-empty">{rows.length ? 'Contact listings only · No mapped addresses' : 'No matching locations'}</span>}
      {focus && <LocationDetails key={focus.key} row={focus} group={groups.get(point(focus).join()) || [focus]}
        select={select} date={date} onOpenItem={onOpenItem} fromGuide={fromGuide} />}
    </div>
  </div>
}
