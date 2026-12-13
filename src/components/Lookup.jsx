import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { donationLocations } from '../data/donationLocations'
import { SITES } from '../data/sites'
import { LAYERS } from '../data/layers'
import { STREAMS } from '../data/streams'
import { guideItems, journeyMatches, methods, officialGuide, requestedMethodFor, ruleMethod } from '../data/disposal'
import JourneyOptions from './JourneyOptions'
import ItemSearch from './ItemSearch'

// The page "Find out" on Home opens: how to get rid of the item someone typed.
export default function Lookup({ query, itemId, onSearch, onBack, onMap, onItem }) {
  const [chosen, setChosen] = useState(null)
  const [lookup, setLookup] = useState(null)   // AI match when the keyword search finds nothing
  const matches = useMemo(() => journeyMatches(query, guideItems), [query])
  const picked = itemId && guideItems.find(entry => entry.id === itemId)
  const item = picked || chosen || matches.item || lookup?.item
  const namedItem = item && [item.name, ...item.aliases].some(name => name.toLowerCase() === query.trim().toLowerCase())
  const requestedMethod = namedItem ? '' : requestedMethodFor(query)
  const unavailableMethod = item && requestedMethod && !item.methods.includes(requestedMethod) &&
    !item.rules?.some(rule => ruleMethod(rule) === requestedMethod) && !(requestedMethod === 'donate' && item.donation)

  // Nothing matched by keyword: ask the AI to pick the closest item.
  useEffect(() => {
    setChosen(null)
    setLookup(null)
    if (picked || matches.options.length || query.trim().length < 2) return
    const controller = new AbortController()
    setLookup({ loading: true })
    fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: query, catalog: 'guide' }), signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Lookup unavailable'); return response.json() })
      .then(({ id }) => setLookup({ item: guideItems.find(entry => entry.id === id) }))
      .catch(() => { if (!controller.signal.aborted) setLookup({ unavailable: true }) })
    return () => controller.abort()
  }, [query, picked, matches])

  const donation = item?.id === 'furniture' ? 'Household goods' : null
  const hasSteps = item?.steps?.length > 0 && !item.rules?.length
  const listing = hasSteps && !item.donation && item.layer && (donation ? donationLocations(donation)[0] : SITES.find(site => !site.sample && site.layers.includes(item.layer)))

  return (
    <section className="lookup-page">
      <button className="btn back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />Back to home</button>
      <ItemSearch key={query} initial={query} className="search lookup-search" placeholder="Ask about another item" onResult={onSearch} />

      <div className="journey-result" aria-live="polite">
        {item ? <>
          <h1 className="page-h">{item.name}</h1>
          <p className="muted">{[item.category || item.cat, item.subcategory, item.material].filter(Boolean).join(' · ')}</p>
          {unavailableMethod && <p className="note">{item.name} has no listed option under “{methods.find(method => method.id === requestedMethod)?.label}”.</p>}
          {hasSteps && <div>
            {item.stream && <p><b>{STREAMS[item.stream]?.name}</b></p>}
            <ol className="lookup-steps">{item.steps.map(step => <li key={step}>{step}</li>)}</ol>
            {item.impact && <p><b>Why it matters.</b> {item.impact}</p>}
            {listing && <div className="journey-place"><small>{LAYERS[item.layer]?.name} directory · Confirm item acceptance before visiting.</small>
              <strong>{listing.name}</strong><span>{[listing.address, listing.borough].filter(Boolean).join(', ')}</span>
              {listing.hours && <span>Hours: {listing.hours}</span>}
              <button className="btn" onClick={() => onMap(donation ? { donation } : item.layer)}>Browse locations</button>
            </div>}
            <a href={item.source || officialGuide} target="_blank" rel="noreferrer">View DSNY guide</a>
          </div>}
          <JourneyOptions key={item.id} item={item} query={query} requestedMethod={requestedMethod} onMap={onMap} />
          <button className="btn" onClick={() => onItem(item.id)}>Open full disposal guide</button>
        </> : matches.options.length ? <>
          <h1 className="page-h">Which item do you have?</h1>
          <p className="muted">A few items match “{query}”. Pick the closest one.</p>
          <div className="cats disposal-filters journey-options">{matches.options.map(option =>
            <button className="chip" key={option.id} onClick={() => setChosen(option)}>{option.name}</button>)}</div>
        </> : lookup?.loading ? <p role="status">Looking for guidance…</p> : <>
          <h1 className="page-h">No match for “{query}”</h1>
          <p role="status">
            {lookup?.unavailable ? 'Item lookup is unavailable right now.' : 'We could not find a guide for this item.'}
            {' '}Try a shorter name, such as “laptop” or “paint”, or <a href={officialGuide} target="_blank" rel="noreferrer">look it up with DSNY</a>.
          </p>
        </>}
      </div>
    </section>
  )
}
