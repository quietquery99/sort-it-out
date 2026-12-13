import { useId, useMemo, useState } from 'react'
import { Check, ChevronDown, LocateFixed, MapPin, SlidersHorizontal } from 'lucide-react'
import { methodDirectory } from '../data/methodPlaces'
import { methods, ruleMethod } from '../data/disposal'
import { hasCoordinates, placeHours } from '../lib/guideOptions'
import { Location, rankPlaces, usePlaceDistance } from './GuideLocations'

const labels = new Map(methods.map(method => [method.id, method.label]))
const batch = 6
const placeCount = n => n + (n === 1 ? ' place' : ' places')

function PlaceServices({ place }) {
  // Directory material tags identify contact leads. Verified facility notes and hours
  // belong to the individual item/service and can differ at the same address.
  const rules = new Map(place.services.filter(service => service.ruleId && !service.directory)
    .map(service => [service.ruleId, service]))
  return <>
    {place.methods.length > 0 && <p className="small"><b>Service</b> · {place.methods.map(id => labels.get(id)).join(' · ')}</p>}
    {!place.site.accepts && place.tags.length > 0 && <p className="small"><b>Listed for</b> · {place.tags.join(', ')}</p>}
    {[...rules.values()].map(({ itemName, ruleId, method, site }) => {
      const hours = placeHours(site)
      const notes = (site.notes || []).filter(note => !site.serviceHours?.includes(note))
      if (!notes.length && !site.serviceHours?.length && !site.sources?.length) return null
      return <details className="method-service" key={ruleId}>
        <summary>{itemName} · {labels.get(method)}</summary>
        {hours && <p className="small">Hours · {hours}</p>}
        {notes.map(note => <p className="small" key={note}>{note}</p>)}
        {site.sources?.map(url => <a key={url} href={url} target="_blank" rel="noreferrer">Facility guidance</a>)}
      </details>
    })}
  </>
}

function MaterialBrowser({ method, items, onMap }) {
  const directory = useMemo(() => methodDirectory(method, items), [method, items])
  const [material, setMaterial] = useState('')
  const [show, setShow] = useState(false)
  const [limit, setLimit] = useState(batch)
  const distance = usePlaceDistance()
  const listId = useId()
  const places = material ? directory.byMaterial.get(material) || [] : directory.places
  const returns = method === 'take-back' && !places.length && items
    ? items.flatMap(item => item.rules || []).filter(rule => ruleMethod(rule) === method && rule.status !== 'prohibited') : []
  const locator = returns.length > 0 && returns.every(rule => rule.recyclingReturn) && returns[0].action
  const ranked = useMemo(() => show ? rankPlaces(places, distance.position) : [], [show, places, distance.position])

  function choose(label) {
    setMaterial(label)
    setLimit(batch)
    setShow(true)
  }

  return <div className="method-places">
    <div className="filter-caption filter-sub">
      <strong><SlidersHorizontal size={16} className="filter-icon" aria-hidden="true" />{locator ? 'Where to return it' : 'What they take'}</strong>
      {directory.materials.length > 0 && <span>Choose a material to see matching places.</span>}
    </div>
    {directory.places.length > 0 ? <>
      <div role="group" aria-label="What they take" className="cats disposal-filters filter-toggles material-filters">
        <button className={'chip' + (!material ? ' on' : '')} aria-pressed={!material} onClick={() => choose('')}>
          {!material && <Check size={14} className="filter-icon" aria-hidden="true" />}All ({directory.places.length})
        </button>
        {directory.materials.map(({ label, count }) => (
          <button key={label} className={'chip' + (material === label ? ' on' : '')} aria-pressed={material === label} onClick={() => choose(label)}>
            {material === label && <Check size={14} className="filter-icon" aria-hidden="true" />}{label} ({count})
          </button>
        ))}
      </div>
      <div className="places-controls">
        <button className="btn" aria-expanded={show} aria-controls={listId} onClick={() => { setShow(!show); setLimit(batch) }}>
          <ChevronDown size={15} aria-hidden="true" />{show ? 'Hide places' : 'View ' + placeCount(places.length)}
        </button>
        {show && <span className="muted small" role="status">Showing {Math.min(limit, places.length)} of {placeCount(places.length)}</span>}
        {show && places.some(({ site }) => hasCoordinates(site)) && !distance.position &&
          <button className="btn" disabled={distance.pending} onClick={distance.request}><LocateFixed size={15} aria-hidden="true" />Sort by distance</button>}
      </div>
      <div id={listId} hidden={!show}>
        {show && <>
          {places.some(place => place.methods.includes('donate')) &&
            <p className="muted small">Some listings also buy or trade goods. Confirm that the branch takes your item as a donation before visiting.</p>}
          {distance.message && <p className="muted small" role="status">{distance.message}</p>}
          <div className="repair-sites method-place-list" aria-label="Matching places">
            {ranked.slice(0, limit).map(place => <Location key={place.key} place={place}><PlaceServices place={place} /></Location>)}
          </div>
          {places.length > limit && <button className="btn" onClick={() => setLimit(limit + batch)}>Show more places</button>}
        </>}
      </div>
    </> : locator ? <div className="places-controls">
      <a className="btn" href={locator[0]} target="_blank" rel="noreferrer"><MapPin size={15} />{locator[1]}</a>
      <span className="muted small">Check the battery type and participating store before visiting.</span>
    </div> : <p className="muted small" role="status">{method === 'collection'
      ? 'No walk-in locations are linked here. Open an item below for pickup instructions.'
      : 'No matching locations are listed for this selection. The item guides below show the available guidance.'}</p>}
    {['repair', 'reuse', 'donate'].includes(method) && <div className="places-controls">
      {method === 'repair' && <button className="btn" onClick={() => onMap({ shops: 'repair' })}><MapPin size={15} />Explore repair shops</button>}
      {method === 'reuse' && <button className="btn" onClick={() => onMap({ shops: 'resale' })}><MapPin size={15} />Explore secondhand dealers</button>}
      {method !== 'repair' && <button className="btn" onClick={() => onMap({ shops: 'thrift' })}><MapPin size={15} />Explore thrift shops</button>}
      <span className="muted small">Citywide directory · Ask the shop about your item first.</span>
    </div>}
    {!items && method === 'repair' && <p className="small"><a href="https://recyclerightny.org/repair-locator-map" target="_blank" rel="noreferrer">Browse more repairs on the NYS Repair Locator</a></p>}
    {!items && method === 'reuse' && <p className="small"><a href="https://www.nyc.gov/assets/donate/site/Directory" target="_blank" rel="noreferrer">Browse the citywide donateNYC reuse directory</a></p>}
  </div>
}

export default function MethodLocations({ method, items, onMap }) {
  const [browseAll, setBrowseAll] = useState(false)
  if (method) return <MaterialBrowser method={method} items={items} onMap={onMap} />
  return <details className="all-method-places" open={browseAll} onToggle={event => setBrowseAll(event.currentTarget.open)}>
    <summary>Browse places across all methods</summary>
    {browseAll && <MaterialBrowser method="" items={items} />}
  </details>
}
