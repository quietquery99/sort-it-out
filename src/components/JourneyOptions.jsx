import { evidence, evidenceLabels } from '../lib/evidence'
import { useCondition } from './Condition'
import { useMemo, useState } from 'react'
import { CircleMarker, MapContainer } from 'react-leaflet'
import { MapPin, Navigation, LocateFixed } from 'lucide-react'
import BasemapTiles from './BasemapTiles'
import { rankPlaces, usePlaceDistance } from './GuideLocations'
import { guideOptions, hasCoordinates, optionDescription, optionLinks, optionPlaces, placeDirections, placeHours } from '../lib/guideOptions'

function Place({ place, distance, onMap }) {
  const { site, directory, map, miles } = place
  const point = hasCoordinates(site) ? [site.lat, site.lng] : null
  const directions = placeDirections(site)
  const hours = placeHours(site)
  const address = [site.address, site.borough && !site.address?.includes(site.borough) && site.borough].filter(Boolean).join(', ')
  return <>
    <div className="journey-place">
      <small>{miles != null ? `Nearest listed location · ${miles.toFixed(1)} mi` : directory ? 'Donation directory' : 'Listed location'}</small>
      <strong>{site.name}</strong><small>{evidenceLabels[evidence(site)]}</small>
      {address && <span>{address}</span>}
      {site.callFirst && <span>Call <a href={'tel:' + site.phone}>{site.phone}</a> to confirm a bin at this branch.</span>}
      <span>{hours ? 'Hours · ' + hours : 'Hours not listed'}</span>
      {directory && <span className="small">Contact this organization to confirm it accepts {map.donation.toLowerCase()}.</span>}
      <div className="actions">
        {directions && <a className="btn" href={directions} target="_blank" rel="noreferrer"><Navigation size={15} aria-hidden="true" />Directions</a>}
        {(site.website || site.href) && <a className="btn" href={site.website || site.href} target="_blank" rel="noreferrer">{site.type === 'Smart Composting Bin' ? 'NYC Compost app' : 'Contact the organization'}</a>}
        {point && !distance.position && <button className="btn" disabled={distance.pending} onClick={distance.request}><LocateFixed size={15} aria-hidden="true" />Use my location</button>}
      </div>
      {distance.message && point && <small role="status" className="muted">{distance.message}</small>}
    </div>
    {point && <div className="journey-map" aria-label={'Map of ' + site.name}>
      <MapContainer key={site.id} center={point} zoom={14} scrollWheelZoom={false} className="journey-minimap">
        <BasemapTiles />
        <CircleMarker center={point} radius={8} pathOptions={{ color: '#fff', fillColor: '#087c69', fillOpacity: 1 }} />
      </MapContainer>
      {map && <button className="btn primary" onClick={() => onMap(map)}><MapPin size={16} aria-hidden="true" />Find more facilities</button>}
    </div>}
  </>
}

function QuickOption({ item, option, distance, onMap, startOpen }) {
  const [expanded, setExpanded] = useState(startOpen)
  const { rule, donation } = option
  const places = useMemo(() => optionPlaces(item, option), [item, option])
  const place = useMemo(() => rankPlaces(places, distance.position)[0], [places, distance.position])
  const restricted = rule?.status === 'prohibited' || donation?.eligibility_display_key === 'not_standard'
  const description = optionDescription(option)
  const guidance = rule?.details['DSNY rule']
  const condition = guidance || rule?.details.Conditions || donation?.source_rule_condition
  const restriction = rule?.details.Restrictions
  const preparation = rule?.details.Preparation || donation?.preparation_tip
  const links = optionLinks(option)
  const action = rule?.collection && rule.status !== 'prohibited' ? [rule.collection[1], rule.collection[0]] : links[0]
  return <details className="disposal-rule" name={'journey-' + item.id} open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>
      <b>{option.label}</b> <span className={restricted ? 'disposal-warning' : 'muted'}>{rule?.status || (restricted ? 'Restricted' : 'Check acceptance')}</span>
    </summary>
    {expanded && <div className={'journey-body' + (place && hasCoordinates(place.site) ? ' has-place' : '')}>
      <div className="journey-text">
        <p className="journey-step">{description}</p>
        {condition && condition !== description && !rule?.summary && <p className="journey-step"><b>{guidance ? 'DSNY rule' : 'When this applies'}</b> · {condition}</p>}
        {restriction && restriction !== condition && <p className="journey-step"><b>Restrictions</b> · {restriction}</p>}
        {place?.site.type === 'Smart Composting Bin' && <p className="journey-step">{places.length} smart composting bins · Check availability in the NYC Compost app</p>}
      </div>
      {guidance && rule.details['What to do instead'] && <p className="journey-step"><b>What to do instead</b> · {rule.details['What to do instead']}</p>}
      {preparation && !restricted && preparation !== condition && preparation !== restriction && <p className="journey-step"><b>How to prepare it</b> · {preparation}</p>}
      {rule?.details['Return limits'] && <p className="journey-step">{rule.details['Return limits']}</p>}
      {donation?.eligibility_display_key.startsWith('special_') && <p className="journey-step">{donation.caution}</p>}
      {place && <Place place={place} distance={distance} onMap={onMap} />}
      {option.directory && <div className="guide-directory">
        <button className="btn" onClick={() => onMap(option.directory.filter)}><MapPin size={16} aria-hidden="true" />{option.directory.label}</button>
        <small className="muted">{option.directory.note}</small>
      </div>}
      {!place && !option.directory && !restricted && !rule?.action && (donation || rule?.facilityType) && <p className="muted small">No item-specific location is listed for this option.</p>}
      {action && <div className="actions">
        <a className="btn" href={action[0]} {...(action[0].startsWith('?') ? {} : { target: '_blank', rel: 'noreferrer' })}>{action[1]}</a>
        {rule?.action && links[1] && <a className="btn" href={links[1][0]} target="_blank" rel="noreferrer">{links[1][1]}</a>}
      </div>}
    </div>}
  </details>
}

export default function JourneyOptions({ item, onMap, requestedMethod = '', query }) {
  const distance = usePlaceDistance()
  const choices = useMemo(() => guideOptions(item, requestedMethod, query), [item, requestedMethod, query])
  const [options, condition, ordering] = useCondition(item.name, choices)
  return <>{condition}{options.map((option, index) => <QuickOption key={ordering + option.id} item={item} option={option}
    startOpen={Boolean(requestedMethod) && (option.method === requestedMethod || Boolean(option.matchesQuestion)) && index === 0} distance={distance} onMap={onMap} />)}</>
}
