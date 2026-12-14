import { useEffect, useRef, useState } from 'react'
import { Sun, Moon, ChevronDown } from 'lucide-react'
import { TABS } from '../data/tabs'

// Centered pill menu on computers; bottom bar with "More" on phones.
// Tabs with `sub` pages (e.g. Learn) open a drop-down on computers and list their pages in "More" on phones.
export default function Nav({ prepareMap, tab, sub, onTab, theme, onToggleTheme, children }) {
  const [more, setMore] = useState(false)
  const [drop, setDrop] = useState(null) // id of the tab whose drop-down is open
  const dropRef = useRef(null)
  const main = TABS.slice(0, 5)
  const extra = TABS.slice(5)
  const go = (id, page) => { setMore(false); setDrop(null); onTab(id, page) }

  // Close the drop-down on an outside click or Escape.
  useEffect(() => {
    if (!drop) return
    const onDown = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setDrop(null) }
    const onKey = e => { if (e.key === 'Escape') setDrop(null) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [drop])

  return (
    <>
      <header className="topbar">
        <button className="brand" onClick={() => go('home')}>
          <span className="logo3" aria-hidden="true"><i /><i /><i /></span>
          Sort It
        </button>

        <nav className="tabs-desktop" aria-label="Main">
          {TABS.map(({ id, label, Icon, sub: pages }) => pages ? (
            <div key={id} className="tab-drop" ref={drop === id ? dropRef : undefined}>
              <button className={'tab' + (tab === id ? ' on' : '')} onClick={() => setDrop(d => d === id ? null : id)}
                aria-haspopup="menu" aria-expanded={drop === id} aria-current={tab === id ? 'page' : undefined} aria-label={label} title={label}>
                <Icon size={17} aria-hidden="true" /><span className="lbl">{label}</span>
                <ChevronDown size={14} className={'chev' + (drop === id ? ' open' : '')} aria-hidden="true" />
              </button>
              {drop === id && (
                <div className="drop-menu" role="menu">
                  {pages.map(p => (
                    <button key={p.id} role="menuitem" className={tab === id && sub === p.id ? 'on' : ''} onClick={() => go(id, p.id)}>
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button key={id} className={'tab' + (tab === id ? ' on' : '')} onFocus={id === 'map' ? prepareMap : undefined} onMouseEnter={id === 'map' ? prepareMap : undefined} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined} aria-label={label} title={label}>
              <Icon size={17} aria-hidden="true" /><span className="lbl">{label}</span>
            </button>
          ))}
        </nav>

        <div className="nav-tools">
        {children}
        <button className="theme-switch" onClick={onToggleTheme} role="switch" aria-checked={theme === 'dark'} aria-label="Dark mode">
          <span className="knob" />
          <Sun size={15} className="s" aria-hidden="true" />
          <Moon size={15} className="m" aria-hidden="true" />
        </button>
        </div>
      </header>

      <nav className="tabs-mobile" aria-label="Main">
        {main.map(({ id, label, Icon }) => (
          <button key={id} className={'mtab' + (tab === id ? ' on' : '')} onClick={() => go(id)}>
            <Icon size={20} aria-hidden="true" />{label}
          </button>
        ))}
        <button className={'mtab' + (extra.some(t => t.id === tab) || more ? ' on' : '')} onClick={() => setMore(m => !m)}>
          <span className="dots" aria-hidden="true">•••</span>More
        </button>
      </nav>

      {more && (
        <div className="more-sheet">
          {extra.map(({ id, label, Icon, sub: pages }) => pages ? (
            <div key={id} className="more-group">
              <span className="more-head"><Icon size={18} aria-hidden="true" />{label}</span>
              {pages.map(p => (
                <button key={p.id} className={'more-sub' + (tab === id && sub === p.id ? ' on' : '')} onClick={() => go(id, p.id)}>{p.label}</button>
              ))}
            </div>
          ) : (
            <button key={id} onClick={() => go(id)}><Icon size={18} aria-hidden="true" />{label}</button>
          ))}
        </div>
      )}
    </>
  )
}
