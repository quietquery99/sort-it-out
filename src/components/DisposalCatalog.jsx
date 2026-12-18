import DataSources from './DataSources'
import { useCondition } from './Condition'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, ExternalLink, MapPin, Search, X, SlidersHorizontal, Check, LayoutGrid, List, ChevronRight } from 'lucide-react'
import { categoryStyles, methodIcons } from './methodIcons'
import { STREAMS } from '../data/streams'
import { GUIDES } from '../data/guides'
import { TIPS } from '../data/reuse'
import { donationLocations } from '../data/donationLocations'
import { categoryGroups, guideItems, groupItems, guidePreview, itemsById, methods, officialGuide, searchItems } from '../data/disposal'
import { guideOptions, optionDescription, optionFacts, optionLinks, optionPlaces } from '../lib/guideOptions'
import GuideLocations, { usePlaceDistance } from './GuideLocations'
import { sortGuideItems } from '../data/guideCatalog'
import BackToTop from './BackToTop'
import Pickup from './Pickup'
import { ruleStreams } from '../data/zones'

const methodLabels = new Map(methods.map(({ id, label }) => [id, label]))
const fieldLabels = { Conditions: 'When this applies', Preparation: 'How to prepare it' }
const directoryCounts = new Map()

function itemSummary(item, method) {
  if (method === 'donate' && item.donation) {
    const { name } = item.donation
    if (!directoryCounts.has(name)) directoryCounts.set(name, donationLocations(name).length)
    const count = directoryCounts.get(name)
    return count === 1 ? '1 directory listing' : `${count} directory listings`
  }
  return item.methods.map(id => methodLabels.get(id)).join('\u00a0· ') || 'Restricted methods'
}

function OfficialLink({ url, children }) {
  // Links within Sort It (e.g. "?events=…") stay in this tab.
  if (url.startsWith('?')) return <a className="btn" href={url}><CalendarDays size={16} aria-hidden="true" />{children}</a>
  return <a className="btn" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />{children}</a>
}

function Rule({ item, option, expanded, distance, onMap }) {
  const { rule, donation } = option
  const prohibited = rule?.status === 'prohibited'
  const restricted = donation?.eligibility_display_key === 'not_standard'
  const [show, setShow] = useState(expanded)
  const places = useMemo(() => optionPlaces(item, option), [item, option])
  const facts = optionFacts(option)
  const pickup = ruleStreams(rule)
  const links = optionLinks(option)
  return (
    <details className="disposal-rule" open={show} onToggle={event => setShow(event.currentTarget.open)}>
      <summary><b>{option.label}</b> <span className={prohibited || restricted ? 'disposal-warning' : 'muted'}>{rule?.status || (restricted ? 'Restricted' : 'Check acceptance')}</span>
      </summary>
      {show && <div className="guide-rule-body">
        <p className="journey-step">{optionDescription(option)}</p>
        {places.length > 0 && !donation && <span className="rule-place-count"><MapPin size={14} aria-hidden="true" />
          {places.length} {places.some(place => place.directory) ? (places.length === 1 ? 'listing' : 'listings') : places.length === 1 ? 'location' : 'locations'}
        </span>}
        {(facts.length > 0 || pickup.length > 0) && <div className="guide-facts">
          {facts.length > 0 && <dl>{facts.map(([field, value]) =>
            <div key={value}><dt>{fieldLabels[field] || field}</dt><dd>{value}</dd></div>)}</dl>}
          {pickup.length > 0 && <Pickup only={pickup} />}
        </div>}
        {option.directory && rule?.method !== 'Electronics Recycling' && <div className="guide-directory">
          <button className="btn" onClick={() => onMap(option.directory.filter)}><MapPin size={16} aria-hidden="true" />{option.directory.label}</button>
          <small className="muted">{option.directory.note}</small>
        </div>}
        {donation && !restricted && <h3 className="guide-directory-title">Donation directory for {donation.name.toLowerCase()}
          <span>{places.length} {places.length === 1 ? 'location' : 'locations'}</span>
        </h3>}
        {places.length > 0 && <GuideLocations places={places} onMap={onMap} distance={distance}
          contactMap={rule && { itemId: item.id, ruleId: rule.id }} />}
        {!places.length && !option.directory && !prohibited && !restricted && !rule?.action && (donation || rule?.facilityType) && <p className="small muted">No item-specific location is listed. Check the linked guidance for participating sites.</p>}
        {links.length > 0 && <div className="guide-official">
          <h4>{donation ? 'Official donation guidance' : 'Official guidance and services'}</h4>
          <div className="actions">{links.map(([url, label]) => <OfficialLink key={url} url={url}>{label}</OfficialLink>)}</div>
        </div>}
        {rule?.reviewed && <small className="muted">Source reviewed {rule.reviewed}</small>}
      </div>}
    </details>
  )
}

// An item's disposal options: used in the pop-up (tiles) and in the side panel (list).
function MapReturn({ onBack }) {
  return <button className="btn" onClick={onBack}><ArrowLeft size={17} aria-hidden="true" />Back to map</button>
}

function ItemDetail({ item: open, onBackToMap, method, onClose, autoFocus, onMap, onGuide }) {
  const distance = usePlaceDistance()
  const [options, condition, ordering] = useCondition(open.name, useMemo(() => guideOptions(open, method), [open, method]))
  const color = (categoryStyles[open.category] || categoryStyles['Other waste'])[0]
  return (
    <>
      <header className="lid" style={{ background: color }}>
        <h2>{open.name}</h2><span>{open.category} · {open.subcategory}</span>
        <button className="x" onClick={onClose} aria-label="Close" ref={button => autoFocus && button?.focus()}><X size={18} /></button>
      </header>
      <div className="body" style={{ '--item-color': color }}>
        <DataSources page="item" />
        {onBackToMap && <MapReturn onBack={onBackToMap} />}
        {open.material && <p className="muted small">DSNY material classification: {open.material}</p>}
        {condition}
        {options.map((option, index) => <Rule key={ordering + option.id} item={open} option={option} expanded={index === 0}
          onMap={onMap} distance={distance} />)}
        {open.steps && <details className="disposal-rule">
          <summary><b>{open.rules ? 'Item preparation and guidance' : STREAMS[open.stream].name}</b></summary>
          <ol>{open.steps.map(step => <li key={step}>{step}</li>)}</ol>
          {TIPS[open.id]?.filter(tip => tip.text !== 'TO WRITE').map(tip => <p key={tip.text}>{tip.text}</p>)}
          {open.impact && <p>{open.impact}</p>}
          <div className="actions">
            <OfficialLink url={open.source || officialGuide}>View DSNY Guide</OfficialLink>
            {open.link && <OfficialLink url={open.link.href}>{open.link.label}</OfficialLink>}
            {open.layer && !open.rules && <button className="btn" onClick={() => onMap(open.layer)}>Browse location directory</button>}
            {GUIDES[open.id] && <button className="btn" onClick={() => onGuide(open.id)}>Before you throw it…</button>}
          </div>
        </details>}
      </div>
    </>
  )
}

export default function DisposalCatalog({ onBackToMap, saved, initialId, initialMethod, onMap, onChange, onGuide }) {
  const [q, setQ] = useState(saved?.query || '')
  const [category, setCategory] = useState(saved?.category ?? itemsById.get(initialId)?.category ?? '')
  const [subcategory, setSubcategory] = useState(saved?.subcategory ?? itemsById.get(initialId)?.subcategory ?? '')
  const [open, setOpen] = useState(() => itemsById.get(initialId) || null)
  const [expanded, setExpanded] = useState(false)
  const toggle = useRef(null)
  const detail = useRef(null)
  const results = useRef(null)
  const list = useRef(null)
  const [method, setMethod] = useState(initialMethod || '')
  const active = [[category, () => filterCategory('')], [subcategory, () => setSubcategory('')], [methodLabels.get(method), () => filterMethod('')]].filter(([name]) => name)
  const [sort, setSort] = useState(saved?.sort || 'subcategory')
  const [busy, setBusy] = useState(false)
  const [layout, setLayout] = useState(saved?.layout || 'list')   // 'list' or 'tiles' (the switch above the items)
  const [message, setMessage] = useState('')
  function collapse() {
    setExpanded(false)
    toggle.current.focus({ preventScroll: true })
  }
  useEffect(() => {
    for (const panel of [list.current, results.current]) if (panel) panel.scrollTop = 0
  }, [q, method, category, subcategory, sort, layout])
  useEffect(() => {
    if (!initialId || !detail.current || getComputedStyle(detail.current).position === 'fixed') return
    list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [initialId])
  // A browser history entry keeps the search private to this tab, including on reload.
  useEffect(() => {
    onChange({ item: open?.id, method, query: q, category, subcategory, sort, layout })
  }, [open, method, q, category, subcategory, sort, layout, onChange])
  const matches = useMemo(() => searchItems(guideItems, q), [q])
  const methodMatches = method ? matches.filter(item => item.methods.includes(method)) : matches
  const counts = groupItems(methodMatches)
  const subcategories = [...categoryGroups].filter(([name]) => !category || name === category)
  const categoryCount = name => [...(counts.get(name)?.values() || [])].reduce((sum, items) => sum + items.length, 0)
  const scoped = useMemo(() => matches.filter(item => (!category || item.category === category) && (!subcategory || item.subcategory === subcategory)),
    [matches, category, subcategory])
  const visible = useMemo(() => sortGuideItems(method ? scoped.filter(item => item.methods.includes(method)) : scoped,
    sort, categoryGroups.keys()), [scoped, method, sort])

  function filterCategory(name) {
    setCategory(name)
    setSubcategory('')
    setMessage('')
    close()
  }

  function filterMethod(value) {
    close()
    setMethod(value)
    setMessage('')
  }

  function select(item) {
    setOpen(item)
  }

  function close() {
    setOpen(null)
  }

  function switchLayout(next) {
    if (layout === next) return
    if (open) close()
    setLayout(next)
  }

  useEffect(() => {
    if (!open) return
    const escape = event => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open])

  async function ask(event) {
    event.preventDefault()
    if (busy || q.trim().length < 2) return
    if (visible.length === 1) { select(visible[0]); return }
    if (visible.length > 1) { setMessage('Choose the item that matches what you have.'); return }
    if (guidePreview) { setMessage('Try a shorter item name or check the official DSNY guide.'); return }
    setBusy(true)
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, catalog: 'guide' }) })
      if (!response.ok) throw new Error('Lookup unavailable')
      const { id } = await response.json()
      const match = itemsById.get(id)
      if (match) setMessage(`Try searching for “${match.name}”.`)
      else setMessage('Try a shorter item name or check the official DSNY guide.')
    } catch {
      setMessage('Try a shorter item name or check the official DSNY guide.')
    } finally { setBusy(false) }
  }

  return (
    <section className="disposal-page" onKeyDown={e => { if (e.key === 'Escape' && expanded) collapse() }}>
      <BackToTop />
      <div className="guide-rail">
      {onBackToMap && !open && <MapReturn onBack={onBackToMap} />}
      <h1 className="page-h">Where does it go?</h1>
      <div className="search-tools layout-switch guide-toolbar">
        <form className="dsearch" role="search" onSubmit={ask} aria-busy={busy}>
          <Search size={20} aria-hidden="true" />
          <input type="search" value={q} onChange={event => { setQ(event.target.value); close(); setMessage('') }}
            placeholder="Search items" aria-label="Search items" />
        </form>
        <button ref={toggle} className="btn guide-toggle" aria-expanded={expanded} aria-controls="guide-filters"
          onClick={() => setExpanded(!expanded)}><SlidersHorizontal size={16} /> Filters{active.length > 0 && ' (' + active.length + ')'}</button>
      </div>
      {!expanded && active.length > 0 && <div className="guide-recap">{active.map(([value, remove]) =>
        <button key={value} className="chip" onClick={remove}>{value}<X size={14} /></button>)}</div>}
      <div id="guide-filters" className={'filter-panel' + (expanded ? ' expanded' : '')}>
        <div className="filter-caption">
          <strong><SlidersHorizontal size={17} className="filter-icon" aria-hidden="true" />Filter by category</strong>
        </div>
        <div className="cats disposal-filters filter-toggles" role="group" aria-label="Filter by category">
          <button className={'chip' + (!category ? ' on' : '')} aria-pressed={!category} onClick={() => filterCategory('')}>
            {!category ? <Check size={16} className="filter-icon" aria-hidden="true" /> : <LayoutGrid size={16} className="filter-icon" aria-hidden="true" />}All ({methodMatches.length})
          </button>
          {[...categoryGroups.keys()].map(name => {
            const [color, Icon] = categoryStyles[name] || categoryStyles['Other waste']
            const active = category === name
            return (
            <button key={name} className={'chip tinted' + (active ? ' on' : '')} style={{ '--chip-color': color }}
              aria-pressed={active} disabled={!active && !counts.has(name)} onClick={() => filterCategory(name)}>
              {active ? <Check size={16} className="filter-icon" aria-hidden="true" /> : <Icon size={16} className="filter-icon" aria-hidden="true" />}{name} ({categoryCount(name)})
            </button>
            )
          })}
        </div>
        <div className="guide-sort">
          <select className="minput guide-subcategory" aria-label="Choose subcategory" value={subcategory}
            onChange={event => { setSubcategory(event.target.value); setMessage(''); close() }}>
            <option value="">{subcategory ? 'All subcategories' : 'Choose subcategory'}</option>
            {subcategories.map(([parent, groups]) => {
              const options = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'en')).map(name => {
                const count = counts.get(parent)?.get(name)?.length || 0
                if (!count && name !== subcategory) return null
                return <option key={name} value={name}>{name === subcategory ? name : `${name} (${count})`}</option>
              })
              if (category) return options
              return options.some(Boolean) && <optgroup key={parent} label={parent}>{options}</optgroup>
            })}
          </select>
        </div>
        <div className="filter-caption filter-sub"><strong>What would you like to do?</strong><span>Counts show items with guidance.</span></div>
        <div className="cats disposal-filters filter-toggles" role="group" aria-label="Filter by method">
          <button className={'chip' + (!method ? ' on' : '')} aria-pressed={!method} onClick={() => filterMethod('')}>{method ? <LayoutGrid className="filter-icon" aria-hidden="true" /> : <Check className="filter-icon" aria-hidden="true" />}All methods</button>
          {methods.map(({ id, label }) => {
            const Icon = methodIcons[id]
            const count = scoped.filter(item => item.methods.includes(id)).length
            return <button key={id} className={'chip' + (method === id ? ' on' : '')} aria-pressed={method === id}
              disabled={!count && id !== method} onClick={() => filterMethod(id)}>
              <Icon size={16} className="filter-icon" aria-hidden="true" />{label} ({count})
            </button>
          })}
        </div>
        <button className="btn primary guide-toggle" onClick={collapse}>Show {visible.length} {visible.length === 1 ? 'item' : 'items'}</button>
      </div>
      </div>
      <div className="guide-results" ref={results}>
      <div className="layout-switch guide-toolbar">
        <div className="guide-views" role="group" aria-label="Show items as">
          <button className={'chip' + (layout === 'list' ? ' on' : '')} aria-pressed={layout === 'list'} onClick={() => switchLayout('list')}><List size={16} aria-hidden="true" />List</button>
          <button className={'chip' + (layout === 'tiles' ? ' on' : '')} aria-pressed={layout === 'tiles'} onClick={() => switchLayout('tiles')}><LayoutGrid size={16} aria-hidden="true" />Tiles</button>
        </div>
        <div className="guide-sort">
          <div className="guide-order" role="group" aria-label="Sort by">
            <span>Sort by</span>
            <button className={'chip' + (sort === 'subcategory' ? ' on' : '')}
              aria-pressed={sort === 'subcategory'} onClick={() => setSort('subcategory')}>Subcategory <span className="sort-direction">A–Z</span></button>
            <button className={'chip' + (sort === 'item' ? ' on' : '')}
              aria-pressed={sort === 'item'} onClick={() => setSort('item')}>Item name <span className="sort-direction">A–Z</span></button>
          </div>
          <select className="minput compact-sort" aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="subcategory">Subcategory A–Z</option>
            <option value="item">Item name A–Z</option>
          </select>
        </div>
      </div>
      {(busy || message) && <p className="note" role="status">{busy ? 'Searching…' : message}</p>}
      {layout === 'list' && (
        <div className={'disposal-split' + (open ? ' has-open' : '')}>
        <ul ref={list} className="disposal-list">
          {visible.map(item => {
            const [color, Icon] = categoryStyles[item.category] || categoryStyles['Other waste']
            return (
              <li key={item.id}>
                <button className={'disposal-row' + (open?.id === item.id ? ' on' : '')} aria-current={open?.id === item.id || undefined} style={{ '--c': color }} onClick={() => select(item)}>
                  <span className="disposal-card-icon"><Icon size={17} aria-hidden="true" /></span>
                  <span className="disposal-row-text"><b>{item.name}</b><span className="muted small">{item.subcategory}</span></span>
                  <span className="muted small disposal-row-count">{itemSummary(item, method)}</span>
                  <ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" className="disposal-row-arrow" />
                </button>
              </li>
            )
          })}
        </ul>
        {/* Details for the clicked item, beside the list (full screen on phones). */}
        {open && <aside ref={detail} key={open.id} className="sheet disposal-detail" aria-label={open.name}>
          <ItemDetail onBackToMap={onBackToMap} key={open.id} item={open} method={method} onClose={close} onMap={onMap} onGuide={onGuide} />
        </aside>}
        </div>
      )}
      {layout === 'tiles' && <div className="dgrid disposal-cards">
        {visible.map(item => {
          const [color, Icon] = categoryStyles[item.category] || categoryStyles['Other waste']
          return (
            <button key={item.id} className="icard" style={{ '--c': color }} onClick={() => select(item)}>
              <span className="disposal-card-icon"><Icon size={19} aria-hidden="true" /></span>
              <b>{item.name}</b>
              <span className="muted small">{item.subcategory}</span>
              <span className="stream">{itemSummary(item, method)}</span>
            </button>
          )
        })}
      </div>}
      {!visible.length && <p className="muted">No items match. <a href={officialGuide} target="_blank" rel="noreferrer">View the official DSNY guide</a>.</p>}
      </div>
      {/* Tiles: details open as a pop-up. (In list view they show in the side panel above.) */}
      {open && layout === 'tiles' && (
        <div className="overlay" onClick={close}>
          <div className="sheet disposal-dialog" role="dialog" aria-modal="true" aria-label={open.name} onClick={event => event.stopPropagation()}>
            <ItemDetail onBackToMap={onBackToMap} item={open} method={method} onClose={close} autoFocus onMap={onMap} onGuide={onGuide} />
          </div>
        </div>
      )}
    </section>
  )
}
