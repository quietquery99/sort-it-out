import { useCondition } from './Condition'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, LayoutGrid, LocateFixed, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { guideItemByDonationSlug, itemsById, matchingFacilities, ruleMethod } from '../data/disposal'
import { communityCompost } from '../data/terms'
import { donationByName } from '../data/donate'
import { donationLocations } from '../data/donationLocations'
import { boroughs } from '../data/mapOptions'
import { hasListedIntake, filterMap, mapDirectory, mapSections, browseMethods, methodColors, mostCommonPinColor, mapPreset, sources, familyOf,
  communityDropOffs, foodMethods, foodFamily, restoreMapFilter } from '../data/mapPlaces'
import { datasets, locationTypes, isGiving } from '../data/mapFacets'
import { smartBin, venues } from '../data/compostVenues'
import { loadDirectory } from '../data/loadDirectory'
import { usePlaceDistance } from './GuideLocations'
import { categoryStyles, methodIcons } from './methodIcons'
import MapResults from './MapResults'
import SuggestForm from './SuggestForm'

const count = n => (n || 0).toLocaleString('en-US')
const blank = { method: '', section: '', family: '', topic: '', category: '', material: '', place: '', venue: '', source: '', borough: '', query: '', listed: false }
const compostLocations = { bin: smartBin, ...venues }

function FoodHint({ method }) {
  if (method === 'compost') return 'Bring food scraps like fruit peels and coffee grounds. Check what each site accepts.'
  if (method === 'goods') return 'Check pickup hours and eligibility before you go.'
  if (method === 'give') return 'Check which unopened groceries, drinks or fresh produce each site accepts.'
  return 'Share food that’s still good to eat, find food for pickup, or compost scraps like fruit peels.'
}

// A few of the map's categories, explained above the search. Labels and pin colors come from the filters.
const introCategories = [
  ['give', 'Thrift stores, donation centers and resale shops'],
  ['recycle', 'Electronics, textiles and items your bin won’t take'],
  ['compost', 'Food scrap drop-offs and smart composting bins'],
  ['repair', 'Repair shops and repair cafés'],
  ['disposal', 'Paint, motor oil, batteries and other harmful products'],
]
// Each chip filters the map to that category; choosing it again shows everything.
function MapIntro({ method, onChoose }) {
  return <div className="map-intro">
    <p>Find places across NYC to donate, recycle, compost, repair or safely drop off what you no longer need.</p>
    <div className="map-intro-chips" role="group" aria-label="Popular categories">{introCategories.map(([id, text]) =>
      <button key={id} type="button" title={text} aria-description={text} aria-pressed={method === id}
        onClick={() => onChoose(method === id ? '' : id)}>
        <i style={{ background: methodColors[id] }} aria-hidden="true"/>{browseMethods.find(m => m.id === id).label}
      </button>)}</div>
  </div>
}

function guideSelection(disposal, donation) {
  if (disposal) {
    const item = itemsById.get(disposal.itemId)
    const rule = item?.rules?.find(r => r.id === disposal.ruleId)
    if (!rule || rule.status === 'prohibited') return null
    const sites = matchingFacilities(item.id, rule.id)
    const special = sites.length && sites.every(site => site.type === 'Special Waste Drop-Off Site')
    return { item, name: item.name, method: special ? 'disposal' : ruleMethod(rule), guideMethod: ruleMethod(rule),
      scope: (_, service) => service.ruleId === rule.id && service.itemId === item.id && !service.directory }
  }
  if (donation) {
    const ids = new Set(donationLocations(donation).map(site => site.id))
    const item = guideItemByDonationSlug.get(donationByName.get(donation)?.slug)
    return { item, name: donation, method: 'donate',
      scope: (row, service) => service.directory && ids.has(row.key) && (!item || service.itemId === item.id) }
  }
  return null
}

// The full button row and the compact native picker use the same options and counts.
function Options({ name, label, value, options, onChange }) {
  return <div className={'map-options ' + name}>
    <div className="filter-caption"><strong>{label}</strong></div>
    <div className="cats filter-toggles" role="group" aria-label={label}>
      {options.map(({id, label, count: total, icon: Icon, color, dot}) => {
        const active = value === id
        return <button key={id} className={'chip' + (active ? ' on' : '') + (color ? ' tinted' : '')}
          style={color ? { '--chip-color': color } : undefined} aria-pressed={active}
          disabled={!!id && !active && !total} onClick={() => onChange(id)}>
          {Icon && <Icon size={16} aria-hidden="true" className="filter-icon" />}
          {dot && <span className="venue-dot" aria-hidden="true" />}
          <span>{label} <span className="map-chip-count">({count(total)})</span></span>
        </button>
      })}
    </div>
    <select className="minput" aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(({id, label, count: total}) =>
        <option key={id} value={id} disabled={!!id && id !== value && !total}>{label} ({count(total)})</option>)}
    </select>
  </div>
}

function FacilityBrowser({ data, theme, initial, selection, onOpenItem, onFilter }) {
  const [expanded, setExpanded] = useState(false)
  const dialog = useRef(null)
  useEffect(() => { if (expanded) dialog.current.showModal() }, [expanded])
  const closeFilters = () => dialog.current.close()
  const [guide, setGuide] = useState(selection)
  const [filters, setFilters] = useState(() => {
    const next = { ...blank }
    for (const key of Object.keys(blank)) next[key] = initial[key] ?? blank[key]
    if (selection) next.method = selection.method
    else if (isGiving(next.method) && !next.category && !next.material && !next.family && !next.source) next.method = 'give'
    return next
  })
  const { section, category, material, topic, place, venue, source, borough, query } = filters
  const giving = isGiving(filters.method)
  const method = giving ? 'give' : filters.method
  // Old donation and resale links can refer to a specific drive or guide rule.
  const via = giving && filters.method !== 'give' ? filters.method : ''
  const itemFamily = filters.family || (method === 'compost' ? '' : familyOf(category))
  const family = giving && itemFamily === 'Secondhand shops' ? '' : itemFamily
  const distance = usePlaceDistance()
  const [form, setForm] = useState(null)
  const criteria = useMemo(() => ({ method, via, section, family, topic, category, material, place, venue, source, borough, query }),
    [method, via, section, family, topic, category, material, place, venue, source, borough, query])
  const menu = useMemo(() => filterMap(data.rows, criteria), [data.rows, criteria])
  const scoped = useMemo(() => guide ? filterMap(data.rows, { ...criteria, scope: guide.scope }) : menu,
    [data.rows, guide, criteria, menu])
  const secondhand = place === 'secondhand' && !guide
  const listedShops = useMemo(() => secondhand ? scoped.results.filter(hasListedIntake) : [], [secondhand, scoped.results])
  const [results,condition] = useCondition(query, secondhand && filters.listed ? listedShops : scoped.results)
  const compost = method === 'compost'
  const compostColor = useMemo(() => compost ? mostCommonPinColor(results) : undefined, [compost, results])
  const programs = method === 'programs'
  const food = (section === 'Food and yard' || family === foodFamily) && !guide
  const categoryLabel = category === communityDropOffs ? communityCompost : category
  const linked = [family, via && (via === 'donate' ? 'Donation only' : 'Resale only'),
    material || (!compost && categoryLabel), compost && category === communityDropOffs && !venue && categoryLabel].filter(Boolean)
  const topics = [...scoped.topics].filter(([label]) => label).sort(([a], [b]) => a.localeCompare(b))
  if (topic && !scoped.topics.has(topic)) topics.unshift([topic, 0])
  const places = Object.entries(locationTypes).filter(([id]) => scoped.placeCounts.has(id) || id === place)
  const compostType = category === smartBin.label ? 'bin' : venue || place.replace(/^compost-/, '')
  const allIcon = active => active ? LayoutGrid : Check
  const active = [guide?.name || browseMethods.find(m => m.id === method)?.label, section, topic, family,
    venue ? venues[venue]?.label : categoryLabel, locationTypes[place], material,
    borough, datasets[source] || sources[source], filters.listed && 'Listed items only'].filter(Boolean)
  const narrowed = active.length > 0 || query || distance.position || distance.message
  function reset() {
    distance.clear()
    change(blank)
  }
  function change(patch) {
    const next = { ...filters, ...patch }
    if ((next.category || next.topic) !== communityDropOffs) next.venue = ''
    if ('method' in patch) next.place = ''
    if (next.place !== 'secondhand') next.listed = false
    setFilters(next)
    if (guide && !('method' in patch) && !('source' in patch)) {
      onFilter({ ...next, itemId: initial.itemId, ruleId: initial.ruleId, donation: initial.donation })
      return
    }
    setGuide(null)
    onFilter(next)
  }
  function chooseSection(label) {
    change({ section: label, family: '', topic: '', category: '', material: '' })
  }
  function chooseTopic(label) {
    change({ topic: label })
  }
  function chooseMethod(id) {
    if (id === method && !guide && !via && (compost || !category) && !material && !(programs && place)) return
    const nextFamily = family === 'Secondhand shops' ? '' : family
    change({ method: id, family: nextFamily, category: '', topic, material: '' })
  }
  const toolbar = <div className="map-controls">
    <h1 className="page-h">Find a place</h1>
    <MapIntro method={method} onChoose={chooseMethod}/>
    <div className={'bar2 search-tools map-search' + (expanded ? ' expanded' : '')}>
      <label className="dsearch"><Search size={20} aria-hidden="true" />
        <input type="search" value={query} onChange={e => change({ query: e.target.value })} placeholder="Search places, items or ZIP" aria-label="Search places" />
      </label>
      <button type="button" aria-haspopup="dialog" className={'btn filter-switch' + (expanded ? ' primary' : '')}
        aria-expanded={expanded} aria-controls={expanded ? 'place-filters' : undefined} onClick={() => setExpanded(!expanded)}>
        <SlidersHorizontal size={16} />Filters{active.length > 0 && ' (' + active.length + ')'}
      </button>
      <button className={'btn near-me' + (distance.position ? ' primary' : '')} aria-pressed={!!distance.position}
        disabled={distance.pending} onClick={distance.position ? distance.clear : distance.request}><LocateFixed size={16} />Near me</button>
      <button className="btn primary map-suggest" aria-haspopup="dialog" aria-label="Suggest a place" onClick={() => setForm({})}><Plus size={16} /><span>Suggest<span className="map-suggest-more"> a place</span></span></button>
    </div>
    {distance.message && <p className="muted small" role="status">{distance.message}</p>}
    {narrowed && <div className="map-mobile filter-recap">
      <span title={active.join(' · ')}>{active.join(' · ') || (distance.position ? 'Closest first' : 'Search results')}</span>
      <button className="linkish" onClick={reset}>Clear filters</button>
    </div>}
    {condition}
  </div>
  return <>
    {expanded && <dialog ref={dialog} id="place-filters" aria-label="Map filters" className="filter-panel map-filters"
      onClose={() => setExpanded(false)} onClick={e => { if (e.target === dialog.current) closeFilters() }}>
      <div className="filter-body">
        <header>
          <h2><SlidersHorizontal size={20} aria-hidden="true" />Filters</h2>
          {narrowed && <button className="linkish" onClick={reset}>Clear filters</button>}
          <button className="xbtn" aria-label="Close filters" onClick={closeFilters}><X size={20} /></button>
        </header>
        <Options name="map-methods" label="What would you like to do?" value={method} onChange={chooseMethod}
          options={[{ id: '', label: 'All methods', count: menu.methods.get(''), icon: allIcon(method) },
            ...(food ? foodMethods : browseMethods).map(({id, label}) => ({ id, label, icon: methodIcons[id],
              count: menu.methods.get(id), color: (id === 'compost' && compostColor) || methodColors[id] }))]} />
        {guide ? <div className="map-selected">
          <strong>Selected item</strong>
          {guide.item ? <button className="chip on" onClick={() => { closeFilters(); onOpenItem(guide.item.id, guide.guideMethod || guide.method) }}>{guide.name} · View item guidance</button> : <span>{guide.name}</span>}
          <button className="linkish" onClick={() => chooseMethod(method)}>Clear item filter</button>
        </div> : <Options name="map-categories" label="Filter by category" value={section} onChange={chooseSection}
          options={[{ id: '', label: 'All', count: scoped.sections.get(''), icon: allIcon(section) },
            ...mapSections.map(label => ({ id: label, label, count: scoped.sections.get(label),
              icon: section === label ? Check : categoryStyles[label]?.[1] }))]} />}
        {compost && !guide && <Options name="compost-locations" label="Location type" value={compostType}
          onChange={id => change({ category: '', venue: '', material: '', place: id && id !== 'bin' ? 'compost-' + id : id })}
          options={[{ id: '', label: 'All locations', icon: allIcon(compostType), count: scoped.categories.get('') },
            ...Object.entries(compostLocations).map(([id, type]) => ({ id, ...type, dot: true,
              count: id === 'bin' ? scoped.categories.get(smartBin.label) : scoped.venueCounts.get(id) }))]} />}
        <div className="map-fields">
          {!guide && (!compost || topics.length > 0) && <label>Subcategory
            <select className="minput" aria-label="Subcategory" value={topic} disabled={!topics.length}
              onChange={event => chooseTopic(event.target.value)}>
              <option value="">{topics.length ? 'All subcategories' : 'None listed'}</option>
              {topics.map(([label, n]) => <option key={label} value={label}>{label}{topic !== label && ' (' + count(n) + ')'}</option>)}
            </select>
          </label>}
          {(!compost || guide) && <label>Location type
            <select className="minput" aria-label="Location type" value={place} disabled={!places.length}
              onChange={event => change({ place: event.target.value })}>
              <option value="">All locations</option>
              {places.map(([id, label]) => <option key={id} value={id}>{label}{place !== id && ' (' + count(scoped.placeCounts.get(id)) + ')'}</option>)}
            </select>
          </label>}
          <label>Borough
            <select className="minput" id="borough-filter" aria-label="Borough" value={borough} onChange={e => change({ borough: e.target.value })}>
              <option value="">All boroughs</option>
              {boroughs.map(label => <option key={label}>{label}</option>)}
            </select>
          </label>
          {!guide && <label>Dataset sources
            <select className="minput" id="source-filter" aria-label="Dataset sources" value={source} onChange={e => change({ source: e.target.value })}>
              <option value="">All sources</option>
              {source && !datasets[source] && <option value={source}>{sources[source]}</option>}
              {Object.entries(datasets).filter(([key]) => menu.origins.has(key) || source === key).map(([key, name]) =>
                <option value={key} key={key}>{name} ({count(menu.origins.get(key))})</option>)}
            </select>
          </label>}
        </div>
        {secondhand && <label className="intake-toggle">
          <input type="checkbox" checked={filters.listed} onChange={e => change({ listed: e.target.checked })} />
          Only shops with listed items ({count(listedShops.length)})
        </label>}
        {!guide && linked.length > 0 && <div className="map-selected">
          <strong>{linked.join(' · ')}</strong>
          <button className="linkish" onClick={() => change({ method, category: '', material: '', family: '', topic: '' })}>Clear linked filter</button>
        </div>}
        <div className="filter-notes">
          {giving && !section && <p>All includes shops without an item list.</p>}
          {place === 'textile' && <p>Check drop-off hours before visiting. Some sites have scheduled collections.</p>}
          {method === 'goods' && family !== foodFamily && <p>These places offer goods. Check before bringing anything to donate or sell.</p>}
          {!guide && (food || (compost && !section)) && results.length > 0 && <p><FoodHint method={method} /></p>}
          {!guide && (section === 'Appliances' || section === 'Electronics') && results.some(row => row.services.some(s => s.material === 'Electronics & appliances')) &&
            <p>Some shops have a combined electronics and appliance repair license. Ask whether they repair your item.</p>}
          {(family === 'Plastic bags & film' || topic === 'Plastic bags & film') &&
            <p>Bring clean, dry bags. Check the bin label for other film. Call first where marked to confirm the branch has a bin.</p>}
        </div>
        <footer>
          <p className="muted map-credit">
            {data.date && <>Listings · {data.date} · NYC DCWP, donateNYC and <a href={data.license} target="_blank" rel="noreferrer">{data.attribution}</a>.<br /></>}
            <span>Confirm services and hours before visiting. Distances are straight-line.</span>
          </p>
          <button className="btn primary show-locations" onClick={closeFilters}>Show {count(results.length)} {results.length === 1 ? 'listing' : 'listings'}</button>
        </footer>
      </div>
    </dialog>}
    <MapResults toolbar={toolbar} rows={results} programs={programs} position={distance.position} theme={theme} date={data.date} onOpenItem={onOpenItem} fromGuide={Boolean(guide)} onReport={listing => setForm({ listing })} />
    {form && <SuggestForm type="place" listing={form.listing} onClose={() => setForm(null)} />}
  </>
}

export default function MapView({ presetLayer, presetShops, presetFilter, presetDisposal, presetDonation, onOpenItem, onFilter, theme }) {
  const [data, setData] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [initial] = useState(() => {
    const filter = presetFilter
      ? restoreMapFilter(presetFilter) : presetDisposal || (presetDonation ? { donation: presetDonation } : mapPreset({ layer: presetLayer, shops: presetShops }))
    // Old household links used an intermediate family before the item subcategory.
    if (filter.section === 'Household goods' && filter.family) return { ...filter, family: '' }
    if (filter.category === 'Books & hobbies') return { ...filter, family: filter.category, category: '' }
    if (filter.category === 'Food scraps' || filter.category === smartBin.label) {
      return { ...filter, category: smartBin.label, material: '' }
    }
    if (filter.category === 'Other listings') return { ...filter, method: '', category: '', source: 'donation' }
    return filter
  })
  const [selection] = useState(() => guideSelection(presetDisposal, presetDonation))
  useEffect(() => {
    let active = true
    loadDirectory().then(result => { if (active) setData(result) })
      .catch(() => { if (active) setData({ rows: mapDirectory([]), failed: 'Additional' }) })
    return () => { active = false }
  }, [attempt])
  return <section className="map-page shop-directory">
    {!data ? <p role="status">Loading locations…</p> : <>
      {data.failed && <p role="alert">{data.failed} listings could not be loaded. <button className="btn" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>}
      <FacilityBrowser data={data} theme={theme} initial={initial} selection={selection} onFilter={onFilter} onOpenItem={onOpenItem} />
    </>}
  </section>
}
