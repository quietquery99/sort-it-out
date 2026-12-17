import { evidence, evidenceLabels } from '../lib/evidence'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CircleMarker, MapContainer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { ChevronRight, Clock, ExternalLink, Flag, MapPin, Navigation, Phone, X } from 'lucide-react'
import BasemapTiles from './BasemapTiles'
import { methodIcons } from './methodIcons'
import { directionsUrl, distMiles } from '../lib/geo'
import { placePins, pinSlices } from '../lib/placePins'
import { placeHours } from '../lib/guideOptions'
import { sourceLink } from '../data/shopDirectory'
import { electronicsSource, textilesSource, mapMethods, displayMethod, mapSymbol as symbol, hasListedIntake, prioritizeIntake } from '../data/mapPlaces'
import { datasets, isGiving } from '../data/mapFacets'

const batch = 40
const count = n => n.toLocaleString('en-US')
const point = row => [row.site.lat, row.site.lng]
const color = row => symbol(row).color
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
    const observer = new ResizeObserver(() => {
      if (map.getContainer().clientHeight) map.invalidateSize({ animate:false })
    })
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  useEffect(() => {
    map.invalidateSize({ animate:false })
    if (position) map.setView(position, 14, { animate: false })
    else if (groups.size) map.fitBounds([...groups.values()].map(group => point(group[0])), { padding: [24, 24], maxZoom: 15, animate: false })
  }, [map, position, groups])
  useEffect(() => {
    const layer = L.layerGroup().addTo(map)
    function draw() {
      layer.clearLayers()
      const bounds = map.getBounds().pad(.06)
      const zoom = map.getZoom()
      const pins = placePins(groups.values(), row => {
        const coords = point(row)
        return bounds.contains(coords) ? map.project(coords, zoom) : null
      })
      for (const { rows, x, y, offset: [dx, dy] = [0, 0] } of pins) {
        const first = rows[0]
        const cluster = rows.length > 1
        const coords = cluster ? L.latLngBounds(rows.map(point)) : null
        const center = cluster ? map.unproject([x, y], zoom) : point(first)
        const zoomIn = cluster && zoom < map.getMaxZoom() && !coords.getNorthEast().equals(coords.getSouthWest())
        const badge = document.createElement('span')
        badge.className = cluster ? 'map-cluster' : 'map-single'
        let label = first.site.name + ' · ' + symbol(first).label
        if (cluster) {
          const { background, slices } = pinSlices(rows, symbol)
          badge.style.background = background
          const number = document.createElement('b')
          number.textContent = count(rows.length)
          if (slices.length > 1) number.className = 'mixed-count'
          badge.append(number)
          const breakdown = slices.map(([type, n]) => type.label + ' (' + n + ')').join(', ')
          label = (zoomIn ? 'Zoom in to ' : 'Browse ') + count(rows.length) + ' listings · ' + breakdown
        } else {
          badge.style.background = color(first)
          if (dx || dy) {
            badge.style.setProperty('--reach', Math.hypot(dx, dy) + 'px')
            badge.style.setProperty('--angle', Math.atan2(-dy, -dx) + 'rad')
          }
        }
        const size = cluster ? 40 : 24
        const icon = L.divIcon({ className: 'map-marker', html: badge, iconSize: [size, size],
          iconAnchor: [size / 2 - dx, size / 2 - dy] })
        const marker = L.marker(center, { icon, title: label, alt: label, keyboard: true }).on('click', () => {
          if (!cluster) return select(first)
          if (!zoomIn) return select(first, rows)
          select(null)
          map.setView(coords.getCenter(), Math.min(zoom + 2, map.getMaxZoom()))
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
  useEffect(() => {
    if (!focus?.mapped) return
    const zoom = Math.max(map.getZoom(), 15)
    const narrow = map.getSize().x < 660
    const center = map.project(point(focus), zoom).add(narrow ? [0, 104] : [148, 0])
    map.setView(map.unproject(center, zoom), zoom, { animate: false })
  }, [map, focus])
  return null
}


function MapKey({ rows }) {
  const entries = useMemo(() => unique(rows.map(symbol)), [rows])
  if (entries.length < 2) return null
  return <details className="map-key">
    <summary>Map key</summary>
    {entries.map(({ color, label }) => <div key={label}>
      <span className="venue-dot" style={{ background: color }} aria-hidden="true" />{label}
    </div>)}
    <small>Circles group 10 or more listings. Each color shows its share of the total.</small>
  </details>
}

function LocationDetails({ row, group, select, date, onOpenItem, fromGuide, onReport }) {
  const { site, services, mapped } = row
  const shop = services.some(s => s.source === 'shop') && row.shop
  const shopIntake = services.some(s => s.source === 'shop' && s.datasets.includes('donatenyc'))
  const community = services.some(s => s.directory)
  const isDonation = services.some(s => s.directory && s.method === 'donate')
  const available = unique(services.filter(s => s.method === 'goods').map(s => s.material))
  const electronics = services.some(s => s.source === 'electronics')
  const textiles = unique(services.map(s => s.intake))
  const textileContact = services.find(s => s.intake)?.site
  const rules = services.filter(s => s.ruleId && !s.directory)
  const checkWithShop = shop && !isDonation && !rules.length && services.some(s => s.source === 'shop' && s.method === 'reuse')
  const hours = unique(rules.map(s => placeHours(s.site)))
  const resale = row.place === 'secondhand' && services.some(s => isGiving(s.method))
  const listed = resale && hasListedIntake(row)
  const commonHours = hours.length === 1 ? hours[0] : (electronics || textileContact) && !isDonation ? null : site.hours || shop?.hours
  const phone = textileContact?.phone || site.phone || shop?.phone
  const website = site.website || site.href || shop?.website
  const labels = unique(services.map(s => s.material))
  const datasetNames = unique(services.flatMap(s => s.datasets)).map(id => datasets[id])
  const links = new Map()
  if (community) for (const url of site.sources || []) {
    const cityRecord = url.includes('data.cityofnewyork.us')
    if (!cityRecord || services.some(s => s.datasets.includes('donatenyc'))) links.set(url, cityRecord ? 'City directory record' : url === site.coordinateSource ? 'Address match' : 'Service information')
  }
  if (site.siteSlug) links.set(site.website, 'Organizer’s drop-off calendar')
  else if (site.layer === 'compost') links.set('https://data.cityofnewyork.us/d/if26-z6xq', 'NYC food scrap drop-offs')
  if (electronics) links.set(electronicsSource, 'NYC electronics drop-off directory')
  if (textileContact) links.set(textilesSource, 'DSNY clothing and textile directory')
  for (const service of rules) {
    for (const url of service.site.sources || []) links.set(url, service.source === 'program' ? 'Operator information' : 'Facility guidance')
  }
  for (const record of services.flatMap(s => s.records || [])) links.set(...sourceLink(record))
  if (site.evidenceLevel && site.sources?.[0]) links.set(site.sources[0], 'Listing source')
  if (site.listing) links.set(site.listing, 'Business directory')
  if (site.reviewSource) links.set(site.reviewSource, site.website ? 'Branch listing' : 'NYS DMV registration')
  if (site.hoursSource) links.set(site.hoursSource, site.hoursSource.startsWith('https://www.openstreetmap.org/') ? 'Hours · © OpenStreetMap contributors' : 'Host store hours')
  if (site.directoryId) {
    links.set('https://explore.overturemaps.org/', 'Look up in Overture Places')
    links.set('/CDLA-Permissive-2.0.txt', 'Overture data license')
  }
  if (site.policySource) links.set(site.policySource, 'Service terms')
  const index = group.indexOf(row)
  return <section className="shop-info" aria-label="Location details" aria-live="polite">
    <button className="shop-close" aria-label="Close location details" onClick={() => select(null)}><X size={18} /></button>
    {group.length > 1 && <button className="linkish" onClick={() => select(group[(index + 1) % group.length])}>
      {index + 1} of {group.length} here · Next place
    </button>}
    <span className="place-kicker">{summary(row)}</span>
    <strong>{site.name}</strong>
    <b className="small">{evidenceLabels[evidence(site, services)]}</b>
    {site.confirmationDate && <small>Confirmed {site.confirmationDate}</small>}
    {!site.programOnly && <span><MapPin size={14} /> {address(site) || 'Map location only'}</span>}
    {site.serviceNotes && <div className="intake-notice"><b>Service details</b><div>{site.serviceNotes}</div></div>}
    {site.checked && !site.serviceNotes && <span>Only the licensing record is available. Confirm the service, item and hours directly.</span>}
    {resale && !site.checked && <div className="intake-notice">
      <b>{listed ? 'Items listed by the source' : 'Confirm with store'}</b>
      <div>{listed ? 'Call ahead to confirm condition, availability and any limits.' :
        'This listing does not specify accepted items. Ask before bringing a donation or resale item.'}</div>
    </div>}
    {site.programOnly && <span>Building program · No public drop-off</span>}
    {site.driveDates && <span>Coat drive · {site.driveDates}</span>}
    {site.type && !site.name.includes(site.type) && <span>{site.type}</span>}
    {site.operator && !site.filmDataset && <span>Operator · {site.operator}</span>}
    {site.callFirst && <span className="place-contact">NexTrex lists the chain in New York. Call to confirm a recycling bin at this branch.</span>}
    {electronics && <span className="place-contact">NYC lists this branch for e-waste. Confirm your device, fees and drop-off hours before visiting.</span>}
    {textileContact && <span className="place-contact">Confirm items and hours with the operator before visiting. Market collections may be seasonal.</span>}
    {textiles.map((intake, i) => <div key={i}>
      <b>{intake.kind}</b>
      <p>{intake.accepts || 'Ask the operator which textiles they accept.'}</p>
      {intake.note && <p>{intake.note}</p>}
      {intake.website && intake.website !== website && <a href={intake.website} target="_blank" rel="noreferrer">Textile program</a>}
    </div>)}
    {commonHours && !site.closed && <span><Clock size={14} /> {commonHours}</span>}
    {phone && <a href={'tel:' + phone.replace(/[^\d+]/g, '')}><Phone size={14} /> {phone}</a>}
    {site.email && <a href={'mailto:' + site.email}>{site.email}</a>}
    <div className="actions">
      {mapped && !site.closed && <a className="btn primary" href={directionsUrl(site)} target="_blank" rel="noreferrer"><Navigation size={14} />Directions</a>}
      {website && <a className="btn" href={website} target="_blank" rel="noreferrer"><ExternalLink size={14} />Website</a>}
      <button className="report-link" aria-haspopup="dialog" onClick={() => onReport({ id: row.key, name: site.name, address: address(site) })}><Flag size={14} />Report a place issue</button>
    </div>
    {available.length > 0 && <div className="place-contact"><b>Available here</b> · {available.join(', ')}<br />Intake is unconfirmed. Ask before bringing items.</div>}
    {community && site.listingNote && <span>{site.listingNote}</span>}
    {!site.checked && !site.programOnly && !available.length && !checkWithShop && (shop || community || !mapped) && <span className="place-contact">{mapped
      ? 'Confirm services, hours and item acceptance before visiting.' : 'Contact only · Confirm the service address directly.'}</span>}
    {site.layer === 'compost' && <div><b>{symbol(row).label}</b><p>{site.accepts}</p>
      {site.closed ? 'Listed as temporarily closed. Check with the host before visiting.' : 'Confirm hours and accepted scraps with the host. Seasonal schedules may vary.'}</div>}
    {isDonation && site.accepts && site.accepts !== 'Check with site' && <div><b>Listed materials</b><br />{site.accepts}</div>}
    {isDonation && site.description && <div>{site.description}</div>}
    {shop && !site.serviceNotes && <div><b>Shop listing</b><br />{unique(services.filter(s => s.source === 'shop').map(s => s.material)).join(' · ')}</div>}
    {checkWithShop && !resale &&
      <span className="place-contact">Ask whether the shop buys items, takes donations or offers store credit.</span>}
    {shop?.accepts && !isDonation && shopIntake &&
      <div><b>Listed intake</b><br />{shop.accepts}</div>}
    {shop?.available && shop.available !== shop.accepts && shopIntake &&
      <div><b>Available</b><br />{shop.available}</div>}
    {rules.length > 0 && <div><b>Item guidance</b>
      {rules.map(s => {
        const notes = unique([...(s.site.notes || []), ...[].concat(s.site.note || [])])
          .filter(text => !s.site.serviceHours?.includes(text))
        const time = placeHours(s.site)
        return <details key={s.ruleId} open={fromGuide || rules.length === 1}>
          <summary>{s.itemName}</summary>
          {time && time !== commonHours && <p>{time}</p>}
          {!site.callFirst && notes.map(note => <p key={note}>{note}</p>)}
          <button className="linkish" onClick={() => onOpenItem(s.itemId, s.guideMethod || s.method)}>View disposal rules</button>
        </details>
      })}
    </div>}
    {site.layer !== 'compost' && !rules.length && !shop && !isDonation && !textileContact && labels.length > 0 && <span>{labels.join(', ')}</span>}
    {(datasetNames.length > 0 || links.size > 0) && <details><summary>Sources</summary>
      {datasetNames.length > 0 && <span>{datasetNames.join(' · ')}</span>}
      {site.directoryId && <small>Overture Places · Nov 2026 · Search by GERS ID<br/>{site.directoryId}</small>}
      {site.verified && <small>Last verified {site.verified}</small>}
      {site.checked && <small>Source checked · {site.checked}</small>}
      {shop && !site.checked && <small>Shop directory · {date}</small>}
      {[...links].map(([url, label]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label}</a>)}
    </details>}
  </section>
}

function PlaceRow({ row, miles, selected, onClick }) {
  const { site, services } = row
  const Icon = methodIcons[displayMethod(services[0])]
  return <button className="msite" aria-pressed={selected} onClick={onClick} style={{ '--place-color': color(row) }}>
    <span className="place-icon"><Icon size={17} aria-hidden="true" /></span>
    <span className="place-copy">
      <b>{site.name}</b>
      <span className="small">{site.programOnly ? 'Check participation online' : address(site) || 'Map location only'}</span>
    </span>
    {miles != null ? <span className="small">{miles.toFixed(1)} mi</span> : <ChevronRight size={16} className="muted" aria-hidden="true" />}
  </button>
}

export default function MapResults({ toolbar, rows, programs, position, theme, date, onOpenItem, fromGuide, onReport }) {
  const [listOpen, setListOpen] = useState(false)
  const [limit, setLimit] = useState(batch)
  const [selection, setSelection] = useState(null)
  const select = useCallback((row, group) => setSelection(row ? { row, group } : null), [])
  const selected = selection?.row
  const list = useRef(null)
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
    if (!position) {
      const contacts = rows.filter(row => !row.mapped)
      return (programs ? [...contacts, ...locations] : [...prioritizeIntake(locations), ...prioritizeIntake(contacts)]).map(row => ({ row }))
    }
    return rows.map(row => ({ row, miles: row.mapped ? distMiles(position, point(row)) : null }))
      .sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity))
  }, [rows, locations, position, programs])
  useEffect(() => {
    list.current.scrollTop = 0
    setLimit(batch)
    select(null)
  }, [ranked])
  return <div className={'mapgrid' + (listOpen && !focus ? ' list-open' : '')} onKeyDown={e => { if (e.key === 'Escape') select(null) }}>
    {toolbar}
    <div className="map-count-bar">
      <p className="mcount" role="status"><b>{count(rows.length)} {rows.length === 1 ? 'listing' : 'listings'}</b>
        {rows.length !== locations.length && ' · ' + count(locations.length) + ' mapped'}
        {position && ' · closest first'}</p>
      <button className="map-mobile linkish" aria-expanded={listOpen && !focus} aria-controls="location-list" onClick={() => {
        setListOpen(!listOpen || !!focus)
        select(null)
      }}>{listOpen && !focus ? 'View map' : 'View list'}</button>
    </div>
    <div className="mlist" id="location-list" tabIndex={-1} ref={list} aria-label="Location list">
      {!rows.length && <p className="muted pad">No matches. Try another category or clear the filters.</p>}
      {ranked.slice(0, limit).map(({ row, miles }) => <PlaceRow key={row.key} row={row} miles={miles} selected={focus === row} onClick={() => { setListOpen(false); select(row) }} />)}
      {ranked.length > limit && <button className="btn" onClick={() => setLimit(n => n + batch)}>Show more places</button>}
    </div>
    <div className="shop-map">
      <MapContainer center={[40.7, -73.95]} zoom={11} zoomSnap={0.5} maxZoom={19} className="mapbox" preferCanvas>
        <BasemapTiles theme={theme} />
        <PlacePins groups={groups} position={position} focus={focus} select={select} />
        {position && <CircleMarker center={position} radius={8} pathOptions={{ color: '#fff', fillColor: '#2563eb', fillOpacity: 1 }} />}
        {focus?.mapped && <CircleMarker center={point(focus)} radius={10} interactive={false}
          pathOptions={{ color: '#fff', weight: 3, fillColor: color(focus), fillOpacity: 1 }} />}
      </MapContainer>
      {!focus && <MapKey rows={locations} />}
      {!locations.length && !focus && <span className="map-empty">{rows.length ? 'Contact listings only · No mapped addresses' : 'No matching locations'}</span>}
      {focus && <LocationDetails key={focus.key} row={focus} group={selection.group || groups.get(point(focus).join()) || [focus]}
        select={next => select(next, selection.group)} date={date} onOpenItem={onOpenItem} fromGuide={fromGuide} onReport={onReport} />}
    </div>
  </div>
}
