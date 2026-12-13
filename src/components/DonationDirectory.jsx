import { useEffect, useMemo, useState } from 'react'
import { Search, SlidersHorizontal, Check, LayoutGrid, LocateFixed, Navigation, ExternalLink, List, ChevronRight, Gift, X, Clock, MapPin } from 'lucide-react'
import { loadDirectory } from '../data/loadDirectory'
import { filterMap } from '../data/mapPlaces'
import { distMiles, directionsUrl, locate } from '../lib/geo'
import BackToTop from './BackToTop'

// Use exactly the same branch and intake filters as Donate on the map.
function directory(rows) {
  const sites = filterMap(rows, { method: 'donate' }).results.map(({ key, site, services, mapped }) => {
    const tags = [...new Set(services.map(s => s.material || s.category).filter(Boolean))]
    return { ...site, id: key, mapped, tags, accepts: tags.join(', ') }
  })
  const counts = new Map()
  for (const site of sites) for (const tag of site.tags) counts.set(tag, (counts.get(tag) || 0) + 1)
  return { sites, counts, tags: [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)) }
}

// How many kinds of things a site takes, for the count at the end of each list row.
const typeCount = site => site.tags.length

const PAGE = 24   // sites shown before "Show more"
const COLOR = '#C42675'

// Where a site is: neighborhood and borough, plus distance once the user has shared their location.
const placeLine = site => site.programOnly ? "Building program" : (site.nta ? `${site.nta}, ${site.borough}` : site.borough) + (site.miles != null ? ` · ${site.miles.toFixed(1)} mi` : '')

function SiteActions({ site }) {
  return (
    <div className="actions">
      {site.website && <a className="btn" href={site.website} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Website</a>}
      {site.mapped && <a className="btn" href={directionsUrl(site)} target="_blank" rel="noreferrer"><Navigation size={14} aria-hidden="true" />Directions</a>}
    </div>
  )
}

// A site's details, shown in the side panel beside the list (full screen on phones).
function SiteDetail({ site, onClose }) {
  return (
    <>
      <header className="lid" style={{ background: COLOR }}>
        <h2>{site.name}</h2><span>{placeLine(site)}</span>
        <button className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </header>
      <div className="body">
        {site.accepts && <p><b>Takes:</b> {site.accepts}</p>}
        {site.hours && <p className="small"><Clock size={14} aria-hidden="true" /> {site.hours}</p>}
        {site.address && <p className="small"><MapPin size={14} aria-hidden="true" /> {site.address}</p>}
        {site.description && <p>{site.description}</p>}
        <p className="muted small">Call or check the website first to confirm they take your item and its condition.</p>
        <SiteActions site={site} />
      </div>
    </>
  )
}

export default function DonationDirectory() {
  const [data, setData] = useState(null)
  useEffect(() => {
    let active = true
    loadDirectory().then(({ rows, failed }) => {
      if (active) setData({ ...directory(rows), failed })
    }).catch(() => { if (active) setData({ failed: 'Directory' }) })
    return () => { active = false }
  }, [])
  if (!data) return <p role="status">Loading donation sites…</p>
  if (!data.sites) return <p role="alert">Directory unavailable. Please try again later.</p>
  return <DonationSites {...data} />
}

function DonationSites({ sites, counts, tags, failed }) {
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [user, setUser] = useState(null)
  const [msg, setMsg] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [layout, setLayout] = useState('list')   // 'list' or 'tiles'
  const [openId, setOpenId] = useState(null)

  const list = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return sites
      .filter(site => !tag || site.tags.includes(tag))
      .filter(site => {
        const text = [site.name, site.accepts, site.address, site.nta, site.borough, site.description].join(' ').toLowerCase()
        return terms.every(term => text.includes(term))
      })
      .map(site => ({ ...site, miles: user && site.mapped ? distMiles(user, [site.lat, site.lng]) : null }))
      .sort((a, b) => user ? (a.miles ?? Infinity) - (b.miles ?? Infinity) : a.name.localeCompare(b.name))
  }, [q, tag, user, sites])

  const pickTag = name => { setOpenId(null); setTag(name); setLimit(PAGE) }
  // Look the open site up in the current list so its distance stays up to date.
  const open = openId && (list.find(site => site.id === openId) || sites.find(site => site.id === openId))

  useEffect(() => {
    if (!openId) return
    const escape = event => { if (event.key === 'Escape') setOpenId(null) }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [openId])

  return (
    <section className="donation-page">
      <BackToTop />
      <h1 className="page-h">Donation Directory</h1>
      <p className="muted">Search by name, neighborhood or item. Confirm acceptance with the organization before visiting.</p>
      {failed && <p role="alert">{failed} listings could not load.</p>}

      <div className="dsearch">
        <Search size={20} aria-hidden="true" />
        <input value={q} onChange={e => { setOpenId(null); setQ(e.target.value); setLimit(PAGE) }} placeholder="Try a name, neighborhood, or “books”" aria-label="Search donation sites" />
      </div>

      <div className="filter-panel">
        <div className="filter-caption">
          <strong><SlidersHorizontal size={17} className="filter-icon" aria-hidden="true" />What they take</strong>
          <span>Tap a type to show only places that take it.</span>
        </div>
        <div className="cats disposal-filters filter-toggles" role="group" aria-label="Filter by what they take">
          <button className={'chip' + (!tag ? ' on' : '')} aria-pressed={!tag} onClick={() => pickTag('')}>
            {!tag ? <Check size={16} className="filter-icon" aria-hidden="true" /> : <LayoutGrid size={16} className="filter-icon" aria-hidden="true" />}All ({sites.length})
          </button>
          {tags.map(name => (
            <button key={name} className={'chip' + (tag === name ? ' on' : '')} aria-pressed={tag === name} onClick={() => pickTag(name)}>
              {tag === name && <Check size={16} className="filter-icon" aria-hidden="true" />}{name.replace('/', ' / ')} ({counts.get(name)})
            </button>
          ))}
        </div>
        <p className="filter-status" role="status">
          Showing {list.length} {list.length === 1 ? 'place' : 'places'}{tag && <> that take <b>{tag}</b></>}
          {tag && <button className="linkish" onClick={() => pickTag('')}>Clear filter</button>}
        </p>
      </div>

      <div className="bar2">
        <button className="btn" onClick={() => { setMsg('Finding you…'); locate(p => { setUser(p); setMsg('') }, setMsg) }}><LocateFixed size={16} aria-hidden="true" />Sort by distance</button>
      </div>
      {msg && <p className="muted small">{msg}</p>}

      <div className="layout-switch" role="group" aria-label="Show places as">
        <button className={'chip' + (layout === 'list' ? ' on' : '')} aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={16} aria-hidden="true" />List</button>
        <button className={'chip' + (layout === 'tiles' ? ' on' : '')} aria-pressed={layout === 'tiles'} onClick={() => setLayout('tiles')}><LayoutGrid size={16} aria-hidden="true" />Tiles</button>
      </div>

      {layout === 'list' && list.length > 0 && (
        <div className={'disposal-split donation-directory' + (open ? ' has-open' : '')}>
          <ul className="disposal-list">
            {list.slice(0, limit).map(site => (
              <li key={site.id}>
                <button className={'disposal-row' + (open?.id === site.id ? ' on' : '')} aria-current={open?.id === site.id || undefined} onClick={() => setOpenId(site.id)}>
                  <span className="disposal-card-icon"><Gift size={17} aria-hidden="true" /></span>
                  <span className="disposal-row-text"><b>{site.name}</b><span className="muted small">{placeLine(site)}</span></span>
                  {typeCount(site) > 0 && <span className="muted small disposal-row-count">{typeCount(site)} {typeCount(site) === 1 ? 'type' : 'types'}</span>}
                  <ChevronRight size={18} aria-hidden="true" className="muted" />
                </button>
              </li>
            ))}
          </ul>
          <aside className="sheet disposal-detail" aria-label={open ? open.name : 'Place details'}>
            {open
              ? <SiteDetail key={open.id} site={open} onClose={() => setOpenId(null)} />
              : <p className="muted disposal-detail-empty">Choose a place to see what it takes and how to get there.</p>}
          </aside>
        </div>
      )}

      {layout === 'tiles' && (
        <div className="dgrid donation-directory">
          {list.slice(0, limit).map(site => (
            <div key={site.id} className="vcard">
              <b>{site.name}</b>
              <span className="muted small">{placeLine(site)}{site.hours ? ` · ${site.hours}` : ''}</span>
              {site.accepts && <span className="small"><b className="small">Takes:</b> {site.accepts}</span>}
              {site.address && <span className="small">{site.address}</span>}
              {site.description && <p className="small">{site.description}</p>}
              <SiteActions site={site} />
            </div>
          ))}
        </div>
      )}
      {list.length > limit && <button className="btn more-btn" onClick={() => setLimit(limit + PAGE)}>Show more ({list.length - limit} more)</button>}
      {!list.length && <p className="muted">No places match. Try a shorter search or clear the filter.</p>}
    </section>
  )
}
