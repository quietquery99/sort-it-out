import { useRef, useState } from 'react'
import { Clock, ExternalLink, LocateFixed, Mail, MapPin, Navigation, Phone } from 'lucide-react'
import { distMiles, locate } from '../lib/geo'
import { hasCoordinates, placeDirections, placeHours } from '../lib/guideOptions'

export function usePlaceDistance() {
  const [position, setPosition] = useState(null)
  const [message, setMessage] = useState('')
  const pending = useRef(false)
  function request() {
    if (pending.current) return
    pending.current = true
    setMessage('Finding your location…')
    locate(point => {
      pending.current = false
      setPosition(point)
      setMessage('')
    }, error => {
      pending.current = false
      setMessage(error)
    })
  }
  return { position, message, request, pending: pending.current }
}

// Preserve source order until the visitor requests directions by distance.
// Shops with only a street address remain listed and can still offer directions.
export function rankPlaces(places, position) {
  if (!position) return places
  return places.map(place => ({
    ...place,
    miles: hasCoordinates(place.site) ? distMiles(position, [place.site.lat, place.site.lng]) : null,
  })).sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity))
}

export function Location({ place, children }) {
  const { site, miles } = place
  const hours = placeHours(site)
  const directions = placeDirections(site)
  const website = site.website || site.href
  const area = [site.nta, site.borough].filter(Boolean).join(', ')
  const address = [site.address, site.borough && !site.address?.includes(site.borough) && site.borough]
    .filter(Boolean).join(', ') || area
  const notes = [...new Set([...(site.notes || []), ...[].concat(site.note || [])])]
  return <details className="repair-site">
    <summary>
      <b>{site.name}</b>
      <span className="muted small">{[address, miles != null && miles.toFixed(1) + ' mi'].filter(Boolean).join(' · ')}</span>
    </summary>
    {area && area !== address && <p className="small">{area}</p>}
    {hours && <p className="small"><Clock size={14} aria-hidden="true" /> {hours}</p>}
    {site.accepts && <p className="small"><strong>Listed materials</strong> · {site.accepts}</p>}
    {site.description && <p className="small">{site.description}</p>}
    {notes.map(note => <p key={note} className="small">{note}</p>)}
    {children}
    {site.verified && <p className="muted small">Last verified {site.verified}</p>}
    <div className="actions">
      {site.phone && <a className="btn" href={'tel:' + site.phone.replace(/[^\d+]/g, '')}><Phone size={14} aria-hidden="true" />{site.phone}</a>}
      {site.email && <a className="btn" href={'mailto:' + site.email}><Mail size={14} aria-hidden="true" />Email</a>}
      {website && <a className="btn" href={website} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Organization website</a>}
      {directions && <a className="btn" href={directions} target="_blank" rel="noreferrer"><Navigation size={14} aria-hidden="true" />Directions</a>}
      {site.sources?.map((url, index) => <a key={url} className="btn" href={url} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />{site.dsnyObjectId ? 'City directory record' : 'Facility guidance'}{site.sources.length > 1 && ' ' + (index + 1)}</a>)}
    </div>
  </details>
}

export default function GuideLocations({ places, onMap, distance }) {
  const ownDistance = usePlaceDistance()
  const { position, message, pending, request } = distance || ownDistance
  const [limit, setLimit] = useState(6)
  if (!places.length) return null
  const ranked = rankPlaces(places, position)
  const directory = places.find(place => place.directory)
  const matched = places.find(place => !place.directory && place.map)
  const canLocate = places.some(place => hasCoordinates(place.site))
  return <section className="guide-locations" aria-label="Locations for this option">
    <h4>{places.length} {places.length === 1 ? 'location' : 'locations'}{position && canLocate && ' · closest first'}</h4>
    {directory && <p className="muted small">These organizations list the same material category. Ask whether they accept {directory.map.donation.toLowerCase()} as a donation and in its current condition.</p>}
    <div className="bar2">
      {canLocate && !position && <button type="button" className="btn" disabled={pending} onClick={request}><LocateFixed size={16} aria-hidden="true" />Sort by distance</button>}
      {matched && <button type="button" className="btn" onClick={() => onMap(matched.map)}><MapPin size={16} aria-hidden="true" />View facilities on map</button>}
      {directory && <button type="button" className="btn" onClick={() => onMap(directory.map)}><MapPin size={16} aria-hidden="true" />View donation locations on map</button>}
    </div>
    {message && <p role="status" className="muted small">{message}</p>}
    <div className="repair-sites">
      {ranked.slice(0, limit).map(place => <Location key={place.site.id || place.site.name} place={place} />)}
      {ranked.length > limit && <button type="button" className="btn more-btn" onClick={() => setLimit(current => current + 6)}>Show more locations ({ranked.length - limit} more)</button>}
    </div>
  </section>
}
