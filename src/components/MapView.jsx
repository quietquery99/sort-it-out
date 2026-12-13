import { useEffect, useMemo, useState } from 'react'
import { Check, LayoutGrid, LocateFixed, MapPin, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { guideItemByDonationSlug, itemsById, matchingFacilities, ruleMethod } from '../data/disposal'
import { donationByName } from '../data/donate'
import { donationLocations } from '../data/donationLocations'
import { filterMap, mapDirectory, mapMethods, mapPreset, sources, families, familyOf, topicLabel, compostTypes } from '../data/mapPlaces'
import { smartBin, venues } from '../data/compostVenues'
import { loadDirectory } from '../data/loadDirectory'
import { usePlaceDistance } from './GuideLocations'
import { methodIcons, categoryIcons } from './methodIcons'
import MapResults from './MapResults'
import PublicBaskets from './PublicBaskets'
import SuggestForm from './SuggestForm'

const count = n => (n || 0).toLocaleString('en-US')
const blank = { method: '', family: '', category: '', material: '', venue: '', source: '', borough: '', query: '' }
const boroughs = ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']

const questions = {
  donate: 'What would you like to donate?',
  recycle: 'What would you like to recycle?',
  'take-back': 'What would you like to return?',
  disposal: 'What are you dropping off?',
  compost: 'Where would you like to compost?',
  repair: 'What needs fixing?',
  reuse: 'What would you like to reuse or sell?',
  goods: 'What are you looking for?',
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
    return { item, name: donation, method: 'donate', scope: (row, service) => service.directory && ids.has(row.key) }
  }
  return null
}

function Chip({ active, icon: Icon, number, children, ...props }) {
  return <button className={'chip' + (active ? ' on' : '')} aria-pressed={active} {...props}>
    {Icon && <Icon size={16} aria-hidden="true" className="filter-icon" />}{children}
    {number != null && <> <span className="map-chip-count">({count(number)})</span></>}
  </button>
}

function FacilityBrowser({ data, theme, initial, selection, onOpenItem, onFilter }) {
  const [guide, setGuide] = useState(selection)
  const [filters, setFilters] = useState(() => ({ ...blank, ...initial, ...(selection && { method: selection.method }) }))
  const { method, category, material, venue, source, borough, query } = filters
  const family = filters.family || familyOf(category)
  const distance = usePlaceDistance()
  const [form, setForm] = useState(false)
  // Method totals reflect the area and search. Narrower choices count unique branches
  // still eligible for that exact service, including any item-specific guide scope.
  const menu = useMemo(() => filterMap(data.rows, { method, family, category, venue, source, borough, query }),
    [data.rows, method, family, category, venue, source, borough, query])
  const scoped = useMemo(() => guide ? filterMap(data.rows, {
    method, family, category, venue, source, borough, query, scope: guide.scope,
  }) : menu, [data.rows, guide, method, family, category, venue, source, borough, query, menu])
  const results = useMemo(() => material ? filterMap(data.rows, { ...filters, family, scope: guide?.scope }).results
    : scoped.results, [data.rows, filters, family, guide, material, scoped])
  // Compost has just one item family. Go straight to its two location types.
  const compost = method === 'compost'
  const selected = compost ? category : family
  const counts = compost ? scoped.categories : scoped.groups
  const choices = compost ? compostTypes : Object.keys(families).filter(label => counts.has(label) || label === family)
  const topics = (families[family] || []).filter(label => scoped.categories.has(label) || label === category)
  const showTopics = !compost && family && (topics.length > 1 || (category && families[family]?.length > 1))
  const materials = [...scoped.materials].sort(([a], [b]) => a.localeCompare(b))
  // All Smart Bin materials lead to the same locations, even under All methods.
  const topic = category || (topics.length === 1 ? topics[0] : '')
  const refine = !guide && !compost && family && topic && topic !== smartBin.label && (materials.length > 1 || material)
  const community = category === 'Community drop-offs'
  const narrowed = method || family || category || source || query || borough || material || guide

  function change(patch) {
    const next = { ...filters, ...patch }
    if (next.category !== 'Community drop-offs') next.venue = ''
    setFilters(next)
    if (guide && !('method' in patch) && !('source' in patch)) return
    if ('method' in patch || 'source' in patch || 'family' in patch || 'category' in patch || 'material' in patch || 'venue' in patch) {
      setGuide(null)
      onFilter(next)
    }
  }
  function chooseCategory(label) {
    if (compost) {
      change({ family: '', category: label, material: '' })
    } else {
      change({ family: label, category: families[label]?.length === 1 ? label : '', material: '' })
    }
  }
  function chooseMethod(id) {
    change({ method: id, family: '', category: '', material: '', source: '' })
  }
  return <>
    <div className="filter-panel map-filters">
      <div className="filter-caption"><strong>What would you like to do?</strong></div>
      <div className="cats filter-toggles map-methods" role="group" aria-label="Filter by method">
        <Chip active={!method} number={menu.methods.get('') || 0} icon={method ? LayoutGrid : Check} onClick={() => chooseMethod('')}>All methods</Chip>
        {mapMethods.map(m => <Chip key={m.id} active={method === m.id} icon={methodIcons[m.id]} number={menu.methods.get(m.id) || 0}
          onClick={() => chooseMethod(m.id)}>{m.label}</Chip>)}
      </div>
      {method === 'goods' && <p className="filter-status">These places offer goods. Check with the provider before bringing anything to donate or sell.</p>}
      <div className="filter-caption filter-sub"><strong>{questions[method] || 'What are you looking for?'}</strong></div>
      <div className="cats filter-toggles map-categories" role="group" aria-label="Facility category">
        <Chip active={!selected} icon={selected ? SlidersHorizontal : Check} number={counts.get('') || 0}
          onClick={() => chooseCategory('')}>All</Chip>
        {choices.map(label => <Chip key={label} active={selected === label} number={counts.get(label) || 0} icon={categoryIcons[label]}
          disabled={compost && !counts.has(label) && label !== selected}
          onClick={() => chooseCategory(label)}>{label}</Chip>)}
      </div>
      {showTopics && <div>
        <div className="filter-caption filter-sub"><strong>Subcategory</strong></div>
        <div className="cats filter-toggles" role="group" aria-label="Subcategory">
          <Chip active={!category} icon={category ? LayoutGrid : Check} number={scoped.categories.get('') || 0}
            onClick={() => change({ family, category: '', material: '' })}>All {family.toLowerCase()}</Chip>
          {topics.map(label => <Chip key={label} active={category === label} number={scoped.categories.get(label) || 0}
            onClick={() => change({ family, category: label, material: '' })}>{topicLabel[label] || label}</Chip>)}
        </div>
      </div>}
      {community && <div>
        <div className="filter-caption filter-sub"><strong>What kind of place?</strong></div>
        <div className="cats filter-toggles" role="group" aria-label="Community venue">
          <Chip active={!venue} icon={venue ? LayoutGrid : Check} number={scoped.categories.get(category) || 0}
            onClick={() => change({ venue: '' })}>All venues</Chip>
          {Object.entries(venues).map(([id, type]) => <Chip key={id} active={venue === id}
            number={scoped.venueCounts.get(id) || 0} disabled={!scoped.venueCounts.has(id) && venue !== id}
            onClick={() => change({ venue: id })}>
            <span className="venue-dot" style={{ background: type.color }} aria-hidden="true" />{type.label}
          </Chip>)}
        </div>
      </div>}
      {refine && materials.length <= 9 && <div>
        <div className="filter-caption filter-sub"><strong>{showTopics ? 'Material or specialty' : 'Subcategory'}</strong></div>
        <div className="cats filter-toggles" role="group" aria-label="Material or specialty">
          <Chip active={!material} icon={material ? LayoutGrid : Check} onClick={() => change({ family, material: '' })}>All</Chip>
          {materials.map(([label, n]) => <Chip key={label} active={material === label} number={n}
            onClick={() => change({ family, material: label })}>{label}</Chip>)}
          {material && !scoped.materials.has(material) && <Chip active number={0} onClick={() => change({ family, material: '' })}>{material}</Chip>}
        </div>
      </div>}
      {guide && <div className="map-selected">
        <strong>Selected item</strong>
        {guide.item ? <button className="chip on" onClick={() => onOpenItem(guide.item.id, guide.guideMethod || guide.method)}>{guide.name} · View item guidance</button> : <span>{guide.name}</span>}
        <button className="linkish" onClick={() => chooseMethod(method)}>Clear item filter</button>
      </div>}
      <div className="bar2 map-search">
        <label className="place-search"><Search size={17} aria-hidden="true" />
          <input value={query} onChange={e => change({ query: e.target.value })} placeholder="Search places, items or ZIP code" aria-label="Search places" />
        </label>
        <select className="minput" aria-label="Borough" value={borough} onChange={e => change({ borough: e.target.value })}>
          <option value="">All boroughs</option>
          {boroughs.map(label => <option key={label}>{label}</option>)}
        </select>
        {refine && materials.length > 9 &&
          <select className="minput" aria-label="Material or specialty" value={material} onChange={e => change({ family, material: e.target.value })}>
            <option value="">{method === 'repair' || method === 'reuse' ? 'All specialties' : 'All materials'}</option>
            {materials.map(([label, n]) => <option value={label} key={label}>{label === 'Thrift & consignment' ? 'donateNYC thrift shops' : label} ({count(n)})</option>)}
          </select>}
        {!guide && <select className="minput" aria-label="Dataset sources" value={source}
          onChange={e => change({ source: e.target.value, family: '', category: '', material: '' })}>
          <option value="">Dataset sources</option>
          {Object.entries(sources).filter(([key]) => menu.origins.has(key) || source === key).map(([key, name]) =>
            <option value={key} key={key}>{name} ({count(menu.origins.get(key))})</option>)}
        </select>}
        <button className="btn" disabled={distance.pending} onClick={distance.request}><LocateFixed size={16} />Near me</button>
        {narrowed && <button className="linkish" onClick={() => change(blank)}>Clear filters</button>}
        <button className="btn primary" onClick={() => setForm(true)}><Plus size={16} />Suggest a place</button>
      </div>
      {distance.message && <p className="muted small" role="status">{distance.message}</p>}
    </div>
    <MapResults rows={results} position={distance.position} theme={theme} date={data.date} onOpenItem={onOpenItem} fromGuide={Boolean(guide)} />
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
    const filter = presetFilter && presetFilter.method !== 'baskets' ? presetFilter : mapPreset({ layer: presetLayer, shops: presetShops })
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
    onFilter({ method: next.method, family: next.family, category: next.category, venue: next.venue, source: next.source, material: next.material })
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
