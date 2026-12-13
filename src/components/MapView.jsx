import { useEffect, useMemo, useState } from 'react'
import { Check, LayoutGrid, LocateFixed, MapPin, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { guideItemByDonationSlug, itemsById, matchingFacilities, ruleMethod } from '../data/disposal'
import { donationByName } from '../data/donate'
import { donationLocations } from '../data/donationLocations'
import { filterMap, mapDirectory, mapSections, browseMethods, methodColors, mostCommonPinColor, mapPreset, sources, familyOf,
  communityDropOffs, foodMethods, foodFamily, restoreFoodFilter, restoreProgramFilter } from '../data/mapPlaces'
import { datasets, givePlaces, isGiving, programPlaces } from '../data/mapFacets'
import { smartBin, venues } from '../data/compostVenues'
import { loadDirectory } from '../data/loadDirectory'
import { usePlaceDistance } from './GuideLocations'
import { categoryStyles, methodIcons } from './methodIcons'
import MapResults from './MapResults'
import SuggestForm from './SuggestForm'

const count = n => (n || 0).toLocaleString('en-US')
const blank = { method: '', section: '', family: '', topic: '', category: '', material: '', place: '', venue: '', source: '', borough: '', query: '' }
const boroughs = ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']
const compostLocations = { bin: smartBin, ...venues }

function FoodHint({ method }) {
  if (method === 'compost') return 'Bring food scraps like fruit peels and coffee grounds. Check what each site accepts.'
  if (method === 'goods') return 'Check pickup hours and eligibility before you go.'
  if (method === 'give') return 'Check which unopened groceries, drinks or fresh produce each site accepts.'
  return 'Share food that’s still good to eat, find food for pickup, or compost scraps like fruit peels.'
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

function Chip({ active, icon: Icon, number, color, children, ...props }) {
  return <button className={'chip' + (active ? ' on' : '') + (color ? ' tinted' : '')}
    style={color ? { '--chip-color': color } : undefined} aria-pressed={active} {...props}>
    {Icon && <Icon size={16} aria-hidden="true" className="filter-icon" />}
    <span>{children}{number != null && <> <span className="map-chip-count">({count(number)})</span></>}</span>
  </button>
}

function FacilityBrowser({ data, theme, initial, selection, onOpenItem, onFilter }) {
  const [guide, setGuide] = useState(selection)
  const [filters, setFilters] = useState(() => {
    const next = { ...blank, ...initial }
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
  const [form, setForm] = useState(false)
  const criteria = useMemo(() => ({ method, via, section, family, topic, category, material, place, venue, source, borough, query }),
    [method, via, section, family, topic, category, material, place, venue, source, borough, query])
  const menu = useMemo(() => filterMap(data.rows, criteria), [data.rows, criteria])
  const scoped = useMemo(() => guide ? filterMap(data.rows, { ...criteria, scope: guide.scope }) : menu,
    [data.rows, guide, criteria, menu])
  const results = scoped.results
  const compost = method === 'compost'
  const compostColor = useMemo(() => compost ? mostCommonPinColor(results) : undefined, [compost, results])
  const programs = method === 'programs'
  const food = (section === 'Food and yard' || family === foodFamily) && !guide
  const linked = [programPlaces[place], family, via && (via === 'donate' ? 'Donation only' : 'Resale only'),
    material || (!compost && category), category === communityDropOffs && !venue && category].filter(Boolean)
  // Offer direct refinements only when they narrow the current result set.
  const topics = [...scoped.topics].filter(([label, n]) => label && n < scoped.topics.get(''))
    .sort(([a], [b]) => a.localeCompare(b))
  const selectedOnly = topic && !topics.some(([label]) => label === topic)
  if (selectedOnly && topics.length) topics.push([topic, scoped.topics.get(topic) || 0])
  const showTopics = !guide && !compost && !programs && !food && topics.length > 0
  const places = Object.entries(givePlaces).filter(([id]) => scoped.placeCounts.has(id) || id === place)
  const narrowed = method || section || family || category || source || query || borough || material || guide
  function change(patch) {
    const next = { ...filters, ...patch }
    if ((next.category || next.topic) !== communityDropOffs) next.venue = ''
    if ('method' in patch || 'section' in patch || 'family' in patch || 'category' in patch || 'topic' in patch) next.place = ''
    setFilters(next)
    if (guide && !('method' in patch) && !('source' in patch)) return
    if (['method', 'source', 'section', 'family', 'category', 'topic', 'material', 'venue', 'place'].some(key => key in patch)) {
      setGuide(null)
      onFilter(next)
    }
  }
  function chooseSection(label) {
    change({ section: label, family: '', topic: '', category: '', material: '' })
  }
  function chooseTopic(label) {
    change({ family, topic: label, category: '', material: '' })
  }
  function chooseMethod(id) {
    if (id === method && !guide && !via && (compost || !category) && !material && !(programs && place)) return
    const nextFamily = family === 'Secondhand shops' ? '' : family
    change({ method: id, family: nextFamily, category: '', topic, material: '' })
  }
  return <>
    <div className="bar2 search-tools map-search">
      <label className="dsearch"><Search size={20} aria-hidden="true" />
        <input type="search" value={query} onChange={e => change({ query: e.target.value })} placeholder="Search places, items or ZIP" aria-label="Search places" />
      </label>
      <select className="minput" aria-label="Borough" value={borough} onChange={e => change({ borough: e.target.value })}>
        <option value="">All boroughs</option>
        {boroughs.map(label => <option key={label}>{label}</option>)}
      </select>
      {!guide && <select className="minput" aria-label="Dataset sources" value={source}
        onChange={e => change({ source: e.target.value })}>
        <option value="">Dataset sources</option>
        {source && !datasets[source] && <option value={source}>{sources[source]}</option>}
        {Object.entries(datasets).filter(([key]) => menu.origins.has(key) || source === key).map(([key, name]) =>
          <option value={key} key={key}>{name} ({count(menu.origins.get(key))})</option>)}
      </select>}
      <button className="btn" disabled={distance.pending} onClick={distance.request}><LocateFixed size={16} />Near me</button>
      <button className="btn primary" onClick={() => setForm(true)}><Plus size={16} />Suggest a place</button>
    </div>
    {distance.message && <p className="muted small" role="status">{distance.message}</p>}
    <div className={'filter-panel map-filters' + (giving ? ' map-giving' : '')}>
      <div className="filter-caption">
        <strong>What would you like to do?</strong>
        {narrowed && <button className="linkish" onClick={() => change(blank)}>Clear filters</button>}
      </div>
      <div className="cats filter-toggles map-methods" role="group" aria-label="Filter by method">
        <Chip active={!method} number={menu.methods.get('') || 0} icon={method ? LayoutGrid : Check} onClick={() => chooseMethod('')}>All methods</Chip>
        {(food ? foodMethods : browseMethods).map(m => <Chip key={m.id} active={method === m.id} icon={methodIcons[m.id]} number={menu.methods.get(m.id) || 0}
          color={(m.id === 'compost' && compostColor) || methodColors[m.id]}
          disabled={method !== m.id && !menu.methods.has(m.id)}
          onClick={() => chooseMethod(m.id)}>{m.label}</Chip>)}
      </div>
      {method === 'goods' && family !== foodFamily && <p className="filter-status">These places offer goods. Check with the provider before bringing anything to donate or sell.</p>}
      {guide ? <div className="map-selected">
        <strong>Selected item</strong>
        {guide.item ? <button className="chip on" onClick={() => onOpenItem(guide.item.id, guide.guideMethod || guide.method)}>{guide.name} · View item guidance</button> : <span>{guide.name}</span>}
        <button className="linkish" onClick={() => chooseMethod(method)}>Clear item filter</button>
      </div> : <>
        <div className="filter-caption filter-sub">
          <strong><SlidersHorizontal size={17} className="filter-icon" aria-hidden="true" />Filter by category</strong>
          {giving && !section && <span>All includes shops without an item list.</span>}
          {selectedOnly && !showTopics && <button className="linkish" onClick={() => change({ topic: '' })}>Clear {topic}</button>}
        </div>
        <div className="cats filter-toggles map-categories" role="group" aria-label="Filter by category">
          <Chip active={!section} icon={section ? LayoutGrid : Check} number={scoped.sections.get('') || 0}
            onClick={() => chooseSection('')}>All</Chip>
          {mapSections.map(label => <Chip key={label} active={section === label}
            number={scoped.sections.get(label) || 0} icon={section === label ? Check : categoryStyles[label]?.[1]}
            disabled={section !== label && !scoped.sections.has(label)} onClick={() => chooseSection(label)}>{label}</Chip>)}
        </div>
        {compost && <div>
          <div className="filter-caption filter-sub"><strong>Where would you like to compost?</strong></div>
          <div className="cats filter-toggles compost-locations" role="group" aria-label="Composting location">
            <Chip active={!category} icon={category ? LayoutGrid : Check} number={scoped.categories.get('') || 0}
              onClick={() => change({ category: '', venue: '', material: '' })}>All locations</Chip>
            {Object.entries(compostLocations).map(([id, type]) => {
              const bin = id === 'bin'
              const active = bin ? category === smartBin.label : venue === id
              const number = (bin ? scoped.categories.get(smartBin.label) : scoped.venueCounts.get(id)) || 0
              return <Chip key={id} active={active} color={type.color}
                number={number} disabled={!active && !number}
                onClick={() => change({ category: bin ? smartBin.label : communityDropOffs, venue: bin ? '' : id, material: '' })}>
                <span className="venue-dot" aria-hidden="true" />{type.label}
              </Chip>
            })}
          </div>
        </div>}
      </>}
      {!guide && (food || (compost && !section)) && results.length > 0 && <p className="filter-status">
        <FoodHint method={method} />
      </p>}
      {!guide && (section === 'Appliances' || section === 'Electronics') && results.some(row => row.services.some(s => s.material === 'Electronics & appliances')) &&
        <p className="filter-status">Some shops have a combined electronics and appliance repair license. Ask whether they repair your item.</p>}
      {(family === 'Plastic bags & film' || topic === 'Plastic bags & film' || (section === 'Other waste' && method === 'take-back')) &&
        <p className="filter-status">Bring clean, dry bags. Check the bin label for other film. Call first where marked to confirm the branch has a bin.</p>}
      {showTopics && <div className={topics.length > 10 ? 'many-topics' : undefined}>
        <div className="filter-caption filter-sub"><strong>Subcategory</strong></div>
        <div className="cats filter-toggles map-topics" role="group" aria-label="Subcategory">
          <Chip active={!topic} icon={topic ? LayoutGrid : Check} onClick={() => chooseTopic('')}>All</Chip>
          {topics.map(([label, n]) => <Chip key={label} active={topic === label} number={n}
            onClick={() => chooseTopic(label)}>{label}</Chip>)}
        </div>
        {topics.length > 10 && <select className="minput topic-select" aria-label="Subcategory" value={topic}
          onChange={event => chooseTopic(event.target.value)}>
          <option value="">All subcategories</option>
          {topics.map(([label, n]) => <option key={label} value={label}>{label} ({count(n)})</option>)}
        </select>}
      </div>}
      {giving && (places.length > 1 || place) && <div>
        <div className="filter-caption filter-sub"><strong>Where would you like to go?</strong></div>
        <div className="cats filter-toggles map-places" role="group" aria-label="Where would you like to go?">
          <Chip active={!place} icon={place ? MapPin : Check}
            onClick={() => change({ place: '' })}>All places</Chip>
          {places.map(([id, label]) => <Chip key={id} active={place === id} number={scoped.placeCounts.get(id) || 0}
            onClick={() => change({ place: id })}>{label}</Chip>)}
        </div>
        {place === 'textile' && <p className="filter-status">Check drop-off hours before visiting. Some sites have scheduled collections.</p>}
      </div>}
      {!guide && linked.length > 0 && <div className="map-selected">
        <strong>{linked.join(' · ')}</strong>
        <button className="linkish" onClick={() => change({ method, category: '', material: '', family: '', topic: '' })}>Clear linked filter</button>
      </div>}
    </div>
    <MapResults rows={results} programs={programs} section={section} family={family} topic={topic} position={distance.position} theme={theme} date={data.date} onOpenItem={onOpenItem} fromGuide={Boolean(guide)} />
    <p className="muted small map-credit">
      {data.date && <>Shop listings · {data.date} · NYC DCWP, donateNYC and <a href={data.license} target="_blank" rel="noreferrer">{data.attribution}</a>. </>}
      Confirm services and hours before visiting. Distances are straight-line.
    </p>
    {form && <SuggestForm onClose={() => setForm(false)} />}
  </>
}

export default function MapView({ presetLayer, presetShops, presetFilter, presetDisposal, presetDonation, onOpenItem, onFilter, theme }) {
  const [data, setData] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [initial] = useState(() => {
    const filter = presetFilter
      ? restoreProgramFilter(restoreFoodFilter(presetFilter)) : mapPreset({ layer: presetLayer, shops: presetShops })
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
      .catch(() => { directoryRequest = null; if (active) setData({ rows: mapDirectory([]), failed: 'Additional' }) })
    return () => { active = false }
  }, [attempt])
  function changeFilter(next) {
    onFilter({ method: next.method, section: next.section, family: next.family, topic: next.topic, category: next.category, place: next.place, venue: next.venue, source: next.source, material: next.material })
  }
  return <section className="map-page shop-directory">
    <h1 className="page-h">Find a place</h1>
    {!data ? <p role="status">Loading locations…</p> : <>
      {data.failed && <p role="alert">{data.failed} listings could not be loaded. <button className="btn" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>}
      <FacilityBrowser data={data} theme={theme} initial={initial} selection={selection} onFilter={changeFilter} onOpenItem={onOpenItem} />
    </>}
  </section>
}
