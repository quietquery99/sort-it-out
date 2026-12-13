import { useEffect, useMemo, useState } from 'react'
import { Check, LayoutGrid, LocateFixed, MapPin, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { categoryGroups, guideItemByDonationSlug, itemsById, matchingFacilities, ruleMethod } from '../data/disposal'
import { donationByName } from '../data/donate'
import { donationLocations } from '../data/donationLocations'
import { filterMap, mapDirectory, browseMethods, methodColors, mostCommonPinColor, mapPreset, sources, families, familyOf,
  compostTypes, foodMethods, foodFamily, restoreFoodFilter, restoreProgramFilter } from '../data/mapPlaces'
import { datasets, giveFamilyLabel, givePlaces, isGiving, programPlaces } from '../data/mapFacets'
import { smartBin, venues } from '../data/compostVenues'
import { loadDirectory } from '../data/loadDirectory'
import { usePlaceDistance } from './GuideLocations'
import { categoryStyles, methodIcons, categoryIcons } from './methodIcons'
import MapResults from './MapResults'
import PublicBaskets from './PublicBaskets'
import SuggestForm from './SuggestForm'

const count = n => (n || 0).toLocaleString('en-US')
const blank = { method: '', section: '', family: '', topic: '', category: '', material: '', place: '', venue: '', source: '', borough: '', query: '' }
const boroughs = ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']

const familyLabel = label => label === 'Household goods' ? 'Home & tools' : giveFamilyLabel(label)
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
  const pinColor = useMemo(() => method ? mostCommonPinColor(results) : undefined, [method, results])
  const compost = method === 'compost'
  const programs = method === 'programs'
  const food = (section === 'Food and yard' || family === foodFamily) && !guide
  const household = section === 'Household goods'
  const choices = Object.keys(families).filter(label =>
    label !== 'Secondhand shops' && (scoped.groups.has(label) || label === family))
  const showFamilies = household && (choices.length > 1 || family) && !programs
  const showLocations = compost && (compostTypes.every(label => scoped.categories.has(label)) || category)
  const linked = [programPlaces[place], !showFamilies && family, via && (via === 'donate' ? 'Donation only' : 'Resale only'),
    material || (!compost && category)].filter(Boolean)
  // Never offer the whole result set again as a narrower choice. Singletons
  // remain searchable and a selected filter always has a way back to All.
  const topics = [...scoped.topics].filter(([label, n]) => label && n > 1 && n < scoped.topics.get(''))
    .sort(([a], [b]) => a.localeCompare(b))
  const selectedOnly = topic && !topics.some(([label]) => label === topic)
  if (selectedOnly && topics.length) topics.push([topic, scoped.topics.get(topic) || 0])
  const showTopics = !guide && !compost && !programs && !food && (family || (section && !showFamilies)) && topics.length > 0
  const places = Object.entries(givePlaces).filter(([id]) => scoped.placeCounts.has(id) || id === place)
  const community = (category || topic) === 'Community drop-offs'
  const narrowed = method || section || family || category || source || query || borough || material || guide
  function change(patch) {
    const next = { ...filters, ...patch }
    if ((next.category || next.topic) !== 'Community drop-offs') next.venue = ''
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
  function chooseMethod(id) {
    if (id === method && !guide && !via && (compost || !category) && !material && !(programs && place)) return
    const nextFamily = family === 'Secondhand shops' ? '' : family
    change({ method: id, family: nextFamily, category: '', topic, material: '' })
  }
  return <>
    <div className={'filter-panel map-filters' + (giving ? ' map-giving' : '')}>
      <div className="filter-caption"><strong>What would you like to do?</strong></div>
      <div className="cats filter-toggles map-methods" role="group" aria-label="Filter by method">
        <Chip active={!method} number={menu.methods.get('') || 0} icon={method ? LayoutGrid : Check} onClick={() => chooseMethod('')}>All methods</Chip>
        {(food ? foodMethods : browseMethods).map(m => <Chip key={m.id} active={method === m.id} icon={methodIcons[m.id]} number={menu.methods.get(m.id) || 0}
          color={(method === m.id && pinColor) || methodColors[m.id === 'give' ? 'donate' : m.id]}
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
          {[...categoryGroups.keys()].map(label => <Chip key={label} active={section === label}
            number={scoped.sections.get(label) || 0} icon={section === label ? Check : categoryStyles[label]?.[1]}
            disabled={section !== label && !scoped.sections.has(label)} onClick={() => chooseSection(label)}>{label}</Chip>)}
        </div>
        {showFamilies && <div>
          <div className="filter-caption filter-sub"><strong>Type of household goods</strong></div>
          <div className="cats filter-toggles" role="group" aria-label="Type of household goods">
            <Chip active={!family} icon={family ? LayoutGrid : Check}
              onClick={() => chooseSection(section)}>All</Chip>
            {choices.map(label => <Chip key={label} active={family === label} number={scoped.groups.get(label) || 0}
              icon={categoryIcons[label]} disabled={family !== label && !scoped.groups.has(label)}
              onClick={() => change({ family: label, category: '', topic: '', material: '' })}>{familyLabel(label)}</Chip>)}
          </div>
        </div>}
        {showLocations && <div>
          <div className="filter-caption filter-sub"><strong>Where would you like to compost?</strong></div>
          <div className="cats filter-toggles" role="group" aria-label="Composting location">
            <Chip active={!category} icon={category ? LayoutGrid : Check}
              onClick={() => change({ category: '', material: '' })}>All locations</Chip>
            {compostTypes.map(label => <Chip key={label} active={category === label}
              color={category === label ? pinColor : undefined}
              number={scoped.categories.get(label) || 0} icon={categoryIcons[label]}
              disabled={category !== label && !scoped.categories.has(label)}
              onClick={() => change({ category: label, material: '' })}>{label}</Chip>)}
          </div>
        </div>}
      </>}
      {!guide && (food || (compost && !section)) && results.length > 0 && <p className="filter-status">
        <FoodHint method={method} />
      </p>}
      {!guide && (section === 'Appliances' || section === 'Electronics') && results.some(row => row.services.some(s => s.material === 'Electronics & appliances')) &&
        <p className="filter-status">Some shops have a combined electronics and appliance repair license. Ask whether they repair your item.</p>}
      {!guide && section === 'Recyclables' && results.some(row => row.site.type === 'Smart Composting Bin') &&
        <p className="filter-status">Smart composting bins are listed here for food-soiled pizza boxes only.</p>}
      {(family === 'Plastic bags & film' || topic === 'Plastic bags & film' || (section === 'Other waste' && method === 'take-back')) &&
        <p className="filter-status">Bring clean, dry bags. Check the bin label for other film. Call first where marked to confirm the branch has a bin.</p>}
      {showTopics && <div>
        <div className="filter-caption filter-sub"><strong>Subcategory</strong></div>
        <div className="cats filter-toggles" role="group" aria-label="Subcategory">
          <Chip active={!topic} icon={topic ? LayoutGrid : Check}
            onClick={() => change({ family, topic: '', category: '', material: '' })}>All</Chip>
          {topics.map(([label, n]) => <Chip key={label} active={topic === label} number={n}
            onClick={() => change({ family, topic: label, category: '', material: '' })}>{label}</Chip>)}
        </div>
      </div>}
      {giving && (places.length > 1 || place) && <div>
        <div className="filter-caption filter-sub"><strong>Where would you like to go?</strong></div>
        <div className="cats filter-toggles map-places" role="group" aria-label="Type of place">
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
      {community && <div>
        <div className="filter-caption filter-sub"><strong>What kind of place?</strong></div>
        <div className="cats filter-toggles" role="group" aria-label="Community venue">
          <Chip active={!venue} icon={venue ? LayoutGrid : Check} number={scoped.categories.get('Community drop-offs') || 0}
            onClick={() => change({ venue: '' })}>All venues</Chip>
          {Object.entries(venues).map(([id, type]) => <Chip key={id} active={venue === id}
            color={venue === id ? type.color : undefined} icon={venue === id ? Check : undefined}
            number={scoped.venueCounts.get(id) || 0} disabled={!scoped.venueCounts.has(id) && venue !== id}
            onClick={() => change({ venue: id })}>
            {venue !== id && <span className="venue-dot" style={{ background: type.color }} aria-hidden="true" />}{type.label}
          </Chip>)}
        </div>
      </div>}
      <div className="bar2 map-search">
        <label className="place-search"><Search size={17} aria-hidden="true" />
          <input value={query} onChange={e => change({ query: e.target.value })} placeholder="Search places, items or ZIP code" aria-label="Search places" />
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
        {narrowed && <button className="linkish" onClick={() => change(blank)}>Clear filters</button>}
        <button className="btn primary" onClick={() => setForm(true)}><Plus size={16} />Suggest a place</button>
      </div>
      {distance.message && <p className="muted small" role="status">{distance.message}</p>}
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
  const [baskets, setBaskets] = useState(presetFilter?.method === 'baskets')
  const [data, setData] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [initial, setInitial] = useState(() => {
    const filter = presetFilter && presetFilter.method !== 'baskets'
      ? restoreProgramFilter(restoreFoodFilter(presetFilter)) : mapPreset({ layer: presetLayer, shops: presetShops })
    if (filter.category === 'Books & hobbies') return { ...filter, family: filter.category, category: '' }
    if (filter.category === 'Food scraps' || filter.category === smartBin.label) {
      return { ...filter, category: smartBin.label, material: '' }
    }
    if (filter.category === 'Other listings') return { ...filter, method: '', category: '', source: 'donation' }
    return filter
  })
  const [selection, setSelection] = useState(() => guideSelection(presetDisposal, presetDonation))
  useEffect(() => {
    if (baskets) return
    let active = true
    loadDirectory().then(result => { if (active) setData(result) })
      .catch(() => { directoryRequest = null; if (active) setData({ rows: mapDirectory([]), failed: 'Additional' }) })
    return () => { active = false }
  }, [attempt, baskets])
  function changeFilter(next) {
    setInitial(next)
    setSelection(null)
    onFilter({ method: next.method, section: next.section, family: next.family, topic: next.topic, category: next.category, place: next.place, venue: next.venue, source: next.source, material: next.material })
  }
  function toggle(value) {
    setBaskets(value)
    onFilter(value ? { method: 'baskets' } : initial)
  }
  return <section className="map-page shop-directory">
    <div className="map-heading">
      <h1 className="page-h">Find a place</h1>
      <div className="map-scope" role="group" aria-label="Location type">
        <Chip active={!baskets} icon={MapPin} onClick={() => toggle(false)}>Facilities &amp; shops</Chip>
        <Chip active={baskets} icon={Trash2} onClick={() => toggle(true)}>Public Litter Baskets</Chip>
      </div>
    </div>
    {baskets ? <PublicBaskets theme={theme} /> : !data ? <p role="status">Loading locations…</p> : <>
      {data.failed && <p role="alert">{data.failed} listings could not be loaded. <button className="btn" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>}
      <FacilityBrowser data={data} theme={theme} initial={initial} selection={selection} onFilter={changeFilter} onOpenItem={onOpenItem} />
    </>}
  </section>
}
