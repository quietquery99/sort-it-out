import { useEffect, useMemo, useState } from 'react'
import { Armchair, BatteryCharging, ExternalLink, Leaf, MapPin, Monitor, Recycle, Refrigerator, Search, Trash2, X, SlidersHorizontal, Check, LayoutGrid, Gift, Phone, Mail, Clock, List, ChevronRight, Navigation, LocateFixed } from 'lucide-react'
import { STREAMS } from '../data/streams'
import { GUIDES } from '../data/guides'
import { TIPS } from '../data/reuse'
import { DONATE } from '../data/donate'
import { donationLocations } from '../data/donationLocations'
import { distMiles, directionsUrl, locate } from '../lib/geo'
import { guideItems, groupItems, guidePreview, itemsById, matchingFacilities, officialGuide, searchItems, statusLabel } from '../data/disposal'

const categoryStyles = {
  Electronics: ['#7B3FE4', Monitor],
  'Special waste': ['#B26A00', BatteryCharging],
  Appliances: ['#4B6584', Refrigerator],
  'Household goods': ['#C42675', Armchair],
  Recyclables: ['#23904F', Recycle],
  'Food and yard': ['#7A4A27', Leaf],
  'Other waste': ['#5F6B76', Trash2],
}

// Donation-page item for each disposal "Donate" option (linked by rule id).
const donationByRule = new Map(DONATE.filter(d => d.source_rule_id).map(d => [d.source_rule_id, d]))
// Items with at least one donation option, for the "Can be donated" filter.
const canDonate = item => item.rules?.some(rule => rule.method === 'Donate' && rule.status !== 'prohibited')
const donatableCount = guideItems.filter(canDonate).length

// Friendlier headings for rule details (the data keeps the original names).
const fieldLabels = { Preparation: 'How to prepare your item for disposal' }

export function OfficialLink({ url, children }) {
  return <a className="btn" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />{children}</a>
}

export function sourceLabel(url) {
  const host = new URL(url).hostname
  if (host === 'portal.311.nyc.gov') return 'View NYC311 Guide'
  if (new URL(url).pathname.startsWith('/site/dsny/')) return 'View DSNY Guide'
  return 'View Official Guide'
}

function Rule({ item, rule, onMap }) {
  const prohibited = rule.status === 'prohibited'
  const donation = !prohibited && rule.method === 'Donate' ? donationByRule.get(rule.id) : null
  const facilities = matchingFacilities(item.id, rule.id)
  return (
    <details className="disposal-rule" open={rule.sites?.length > 0}>
      <summary><b>{rule.method}</b> <span className={prohibited ? 'disposal-warning' : 'muted'}>{prohibited ? '⚠ ' : ''}{statusLabel(rule.status)}</span></summary>
      <dl>
        {Object.entries(rule.details).filter(([field]) => field !== 'Conditions').map(([field, value]) => <div key={field}><dt>{fieldLabels[field] || field}</dt><dd>{value}</dd></div>)}
      </dl>
      {rule.sites?.length > 0 && <RepairSites sites={rule.sites} />}
      {donation && <DonationSites donation={donation} />}
      <div className="actions">
        {rule.sources.map(([url, section]) => <OfficialLink key={url} url={url}>{sourceLabel(url)}{section && ` · ${section}`}</OfficialLink>)}
        {!prohibited && rule.collection && <OfficialLink url={rule.collection[1]}>{rule.collection[0]}</OfficialLink>}
        {!prohibited && facilities.length > 0 && <button className="btn primary" onClick={() => onMap({ itemId: item.id, ruleId: rule.id })}><MapPin size={16} aria-hidden="true" />Find nearby facilities</button>}
      </div>
      {!donation && !prohibited && (rule.facilityType || rule.method === 'Donate') && !facilities.length && <p className="muted small">No verified facility is listed for this option. Check the official guidance for other choices.</p>}
      {rule.reviewed && <p className="muted small">Source review date {rule.reviewed}</p>}
    </details>
  )
}

// Organizations that take this item, shown in a scrolling list inside the Donate option.
function DonationSites({ donation }) {
  const [user, setUser] = useState(null)
  const [msg, setMsg] = useState('')
  const sites = useMemo(() => donationLocations(donation.name)
    .map(site => ({ ...site, miles: user ? distMiles(user, [site.lat, site.lng]) : null }))
    .sort((a, b) => user ? a.miles - b.miles : (b.borough === 'Brooklyn') - (a.borough === 'Brooklyn'))
    , [user, donation])
  if (!sites.length) return <p className="muted small">No donation sites are listed for this item yet. Check with local thrift stores or donateNYC.</p>
  return (
    <div className="donation-sites">
      <div className="donation-sites-head">
        <b>Where to donate ({sites.length} {sites.length === 1 ? 'place' : 'places'})</b>
        <button className="btn" onClick={() => { setMsg('Finding you…'); locate(p => { setUser(p); setMsg('') }, setMsg) }}><LocateFixed size={14} aria-hidden="true" />Sort by distance</button>
      </div>
      {msg && <p className="muted small">{msg}</p>}
      <p className="muted small">Call or check the website first to confirm they take your item and its condition.</p>
      <ul className="donation-sites-scroll" tabIndex={0} aria-label={`Places to donate ${donation.name.toLowerCase()}`}>
        {sites.map(site => (
          <li key={site.id} className="repair-site">
            <b>{site.name}</b>
            <span className="muted small">{site.nta ? `${site.nta}, ${site.borough}` : `${site.borough} ${site.cd}`}{site.miles != null ? ` · ${site.miles.toFixed(1)} mi` : ''}{site.hours ? ` · ${site.hours}` : ''}</span>
            {site.address && <span className="small">{site.address}</span>}
            {site.description && <p className="small">{site.description}</p>}
            <div className="actions">
              {site.website && <a className="btn" href={site.website} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Website</a>}
              <a className="btn" href={directionsUrl(site)} target="_blank" rel="noreferrer"><Navigation size={14} aria-hidden="true" />Directions</a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Shops listed on a rule (e.g. wheelchair repair). Each one expands to show its details.
const mapsSearch = address => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
const REPAIR_SHOW = 5   // shops shown before "Show more"
export function RepairSites({ sites }) {
  const [limit, setLimit] = useState(REPAIR_SHOW)
  return (
    <div className="repair-sites">
      {sites.slice(0, limit).map(site => (
        <details key={site.name} className="repair-site">
          <summary><b>{site.name}</b>{site.address && <span className="muted small">{site.address}</span>}</summary>
          {[].concat(site.note || []).map(line => <p key={line} className="small">{line}</p>)}
          {site.hours && <p className="small"><Clock size={14} aria-hidden="true" /> {site.hours}</p>}
          <div className="actions">
            {site.phone && <a className="btn" href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}><Phone size={14} aria-hidden="true" />{site.phone}</a>}
            {site.email && <a className="btn" href={`mailto:${site.email}`}><Mail size={14} aria-hidden="true" />Email</a>}
            {site.href && <a className="btn" href={site.href} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Website</a>}
            {site.address && <a className="btn" href={mapsSearch(site.address)} target="_blank" rel="noreferrer"><MapPin size={14} aria-hidden="true" />Directions</a>}
          </div>
        </details>
      ))}
      {sites.length > limit && <button className="btn more-btn" onClick={() => setLimit(limit + REPAIR_SHOW)}>Show more ({sites.length - limit} more)</button>}
    </div>
  )
}

// An item's disposal options: used in the pop-up (tiles) and in the side panel (list).
function ItemDetail({ item: open, onClose, autoFocus, onMap, onGuide }) {
  return (
    <>
      <header className="lid" style={{ background: (categoryStyles[open.category] || categoryStyles['Other waste'])[0] }}>
        <h2>{open.name}</h2><span>{open.category} · {open.subcategory}</span>
        <button className="x" onClick={onClose} aria-label="Close" ref={button => autoFocus && button?.focus()}><X size={18} /></button>
      </header>
      <div className="body">
        {open.material && <p className="muted small">DSNY material classification: {open.material}</p>}
        {open.rules?.map(rule => <Rule key={rule.id} item={open} rule={rule} onMap={onMap} />)}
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

export default function DisposalCatalog({ initial, initialId, onMap, onItemUrl, onGuide }) {
  const [q, setQ] = useState(initial || '')
  const [category, setCategory] = useState(itemsById.get(initialId)?.category || '')
  const [subcategory, setSubcategory] = useState(itemsById.get(initialId)?.subcategory || '')
  const [open, setOpen] = useState(() => itemsById.get(initialId) || null)
  const [busy, setBusy] = useState(false)
  const [layout, setLayout] = useState('list')   // 'list' or 'tiles' (the switch above the items)
  const [message, setMessage] = useState('')
  const [donatable, setDonatable] = useState(false)   // "Can be donated" filter
  const counts = useMemo(() => groupItems(donatable ? guideItems.filter(canDonate) : guideItems), [donatable])
  const matches = useMemo(() => searchItems(donatable ? guideItems.filter(canDonate) : guideItems, q), [q, donatable])
  const subcategories = groupItems(matches).get(category)
  const categoryItems = category ? [...(subcategories?.values() || [])].flat() : matches
  const visible = subcategory ? subcategories?.get(subcategory) || [] : categoryItems

  function filterCategory(name) {
    setCategory(name)
    setSubcategory('')
    setMessage('')
  }

  function select(item) {
    setOpen(item)
    onItemUrl(item.id)
  }

  function close() {
    setOpen(null)
    onItemUrl(null)
  }

  useEffect(() => {
    if (!open) return
    const escape = event => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open, onItemUrl])

  async function ask(event) {
    event.preventDefault()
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
    <section className="disposal-page">
      <h1 className="page-h">Where does it go?</h1>
      <p className="muted">Search for an item or browse by category to see its disposal rules.</p>
      <form className="dsearch" onSubmit={ask}>
        <Search size={20} aria-hidden="true" />
        <input value={q} onChange={event => { setQ(event.target.value); filterCategory('') }} placeholder={`Search ${guideItems.length} items`} aria-label="Search items" />
        <button className="ai-btn" disabled={busy || q.trim().length < 2}><Search size={16} aria-hidden="true" />{busy ? 'Searching…' : 'Find item'}</button>
      </form>
      {/* Filter panel: clearly marked on/off buttons plus a results line. */}
      <div className="filter-panel">
        <div className="filter-caption">
          <strong><SlidersHorizontal size={17} className="filter-icon" aria-hidden="true" />Filter by category</strong>
          <span>Tap a category to show only those items.</span>
        </div>
        <div className="cats disposal-filters filter-toggles" role="group" aria-label="Filter by category">
          <button className={'chip' + (!category ? ' on' : '')} aria-pressed={!category} onClick={() => filterCategory('')}>
            {!category ? <Check size={16} className="filter-icon" aria-hidden="true" /> : <LayoutGrid size={16} className="filter-icon" aria-hidden="true" />}All ({guideItems.length})
          </button>
          {[...counts].map(([name, groups]) => {
            const [color, Icon] = categoryStyles[name] || categoryStyles['Other waste']
            const active = category === name
            return (
            <button key={name} className={'chip' + (active ? ' on' : '')} aria-pressed={active} onClick={() => filterCategory(name)}>
              {active ? <Check size={16} className="filter-icon" aria-hidden="true" /> : <Icon size={16} className="filter-icon" color={color} aria-hidden="true" />}{name} ({[...groups.values()].flat().length})
            </button>
            )
          })}
        </div>
        <div className="filter-caption filter-sub"><strong><Gift size={17} className="filter-icon" aria-hidden="true" />Donation</strong><span>Show only items you can donate.</span></div>
        <div className="cats disposal-filters filter-toggles" role="group" aria-label="Filter by donation">
          <button className={'chip' + (donatable ? ' on' : '')} aria-pressed={donatable} onClick={() => { setDonatable(d => !d); setSubcategory(''); setMessage('') }}>
            {donatable ? <Check size={16} className="filter-icon" aria-hidden="true" /> : <Gift size={16} className="filter-icon" color="#C42675" aria-hidden="true" />}Can be donated ({donatableCount})
          </button>
        </div>
        {category && subcategories?.size > 0 && (
          <>
          <div className="filter-caption filter-sub"><strong>Narrow it down</strong><span>Pick a type within {category.toLowerCase()}.</span></div>
          <div className="cats disposal-filters filter-toggles" role="group" aria-label="Filter by subcategory">
            <button className={'chip' + (!subcategory ? ' on' : '')} aria-pressed={!subcategory} onClick={() => setSubcategory('')}>
              {!subcategory && <Check size={16} className="filter-icon" aria-hidden="true" />}All {category.toLowerCase()} ({categoryItems.length})
            </button>
            {[...subcategories].map(([name, items]) => (
              <button key={name} className={'chip' + (subcategory === name ? ' on' : '')} aria-pressed={subcategory === name} onClick={() => { setSubcategory(name); setMessage('') }}>
                {subcategory === name && <Check size={16} className="filter-icon" aria-hidden="true" />}{name} ({items.length})
              </button>
            ))}
          </div></>
        )}
        <p className="filter-status" role="status">
          Showing {visible.length} {donatable ? 'donatable ' : ''}{visible.length === 1 ? 'item' : 'items'}{category && <> in <b>{subcategory || category}</b></>}
          {(category || donatable) && <button className="linkish" onClick={() => { filterCategory(''); setDonatable(false) }}>Clear filter</button>}
        </p>
      </div>
      {message && <p className="note" role="status">{message}</p>}
      <div className="layout-switch" role="group" aria-label="Show items as">
        <button className={'chip' + (layout === 'list' ? ' on' : '')} aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={16} aria-hidden="true" />List</button>
        <button className={'chip' + (layout === 'tiles' ? ' on' : '')} aria-pressed={layout === 'tiles'} onClick={() => setLayout('tiles')}><LayoutGrid size={16} aria-hidden="true" />Tiles</button>
      </div>
      {layout === 'list' && (
        <div className={'disposal-split' + (open ? ' has-open' : '')}>
        <ul className="disposal-list">
          {visible.map(item => {
            const [color, Icon] = categoryStyles[item.category] || categoryStyles['Other waste']
            return (
              <li key={item.id}>
                <button className={'disposal-row' + (open?.id === item.id ? ' on' : '')} aria-current={open?.id === item.id || undefined} style={{ '--c': color }} onClick={() => select(item)}>
                  <span className="disposal-card-icon"><Icon size={17} aria-hidden="true" /></span>
                  <span className="disposal-row-text"><b>{item.name}</b><span className="muted small">{item.subcategory}</span></span>
                  <span className="muted small disposal-row-count">{item.rules ? item.rules.length + (item.rules.length === 1 ? ' option' : ' options') : STREAMS[item.stream].name}</span>
                  <ChevronRight size={18} aria-hidden="true" className="muted" />
                </button>
              </li>
            )
          })}
        </ul>
        {/* Details for the clicked item, beside the list (full screen on phones). */}
        <aside className="sheet disposal-detail" aria-label={open ? open.name : 'Item details'}>
          {open
            ? <ItemDetail key={open.id} item={open} onClose={close} onMap={onMap} onGuide={onGuide} />
            : <p className="muted disposal-detail-empty">Choose an item to see how to get rid of it.</p>}
        </aside>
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
              <span className="stream"><i />{item.rules ? item.rules.length + (item.rules.length === 1 ? ' option' : ' options') : STREAMS[item.stream].name}</span>
            </button>
          )
        })}
      </div>}
      {!visible.length && <p className="muted">No items match. <a href={officialGuide} target="_blank" rel="noreferrer">View the official DSNY guide</a>.</p>}
      {/* Tiles: details open as a pop-up. (In list view they show in the side panel above.) */}
      {open && layout === 'tiles' && (
        <div className="overlay" onClick={close}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={open.name} onClick={event => event.stopPropagation()}>
            <ItemDetail item={open} onClose={close} autoFocus onMap={onMap} onGuide={onGuide} />
          </div>
        </div>
      )}
    </section>
  )
}
