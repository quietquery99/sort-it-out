import { useEffect, useId, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { publicSearchItems } from '../data/publicElectronics'
import { catalog, journeyMatches, suggestItems } from '../data/disposal'

const allItems = catalog.items.length ? catalog.items : publicSearchItems

// "Which item do you have?" pop-up, shown when a search matches several items.
function ChooseItem({ query, options, onPick, onClose }) {
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [onClose])
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet choose" role="dialog" aria-modal="true" aria-labelledby="choose-title" onClick={event => event.stopPropagation()}>
        <div className="choose-head">
          <h2 id="choose-title">Which item do you have?</h2>
          <button className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="muted">A few items match “{query}”. Pick the closest one.</p>
        <div className="choose-list">
          {options.map((option, i) => (
            <button key={option.id} className="chip" onClick={() => onPick(option)} ref={i === 0 ? button => button?.focus() : undefined}>
              {option.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// Search box with suggestions as you type. Calls onResult(query, itemId) once it knows the item,
// or onResult(query, null) when nothing matches (the results page then asks the AI).
export default function ItemSearch({ initial = '', placeholder, className = 'search', ideas, onResult }) {
  const [q, setQ] = useState(initial)
  const [open, setOpen] = useState(false)      // suggestion list visible?
  const [active, setActive] = useState(-1)     // highlighted suggestion (arrow keys)
  const [choices, setChoices] = useState(null) // options for the pop-up
  const listId = useId()
  const suggestions = useMemo(() => suggestItems(allItems, q), [q])
  const showList = open && suggestions.length > 0

  const pick = item => { setOpen(false); setChoices(null); setQ(item.name); onResult(item.name, item.id) }
  const find = value => {
    const text = value.trim()
    if (!text) return
    setOpen(false)
    const { item, options } = journeyMatches(text, allItems)
    if (item) onResult(text, item.id)
    else if (options.length > 1) setChoices({ query: text, options })
    else onResult(text, null)
  }

  function onKeyDown(event) {
    if (!showList) return
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(i => (i + 1) % suggestions.length) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(i => (i <= 0 ? suggestions.length : i) - 1) }
    else if (event.key === 'Escape') setOpen(false)
    else if (event.key === 'Enter' && active >= 0) { event.preventDefault(); pick(suggestions[active]) }
  }

  return (
    <>
      <div className="search-wrap">
        <form className={className} onSubmit={event => { event.preventDefault(); find(q) }}>
          <Search size={20} aria-hidden="true" />
          <input value={q} placeholder={placeholder} aria-label="Describe the item"
            role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
            onChange={event => { setQ(event.target.value); setOpen(true); setActive(-1) }}
            onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown} />
          <button type="submit" disabled={q.trim().length < 2}>Find out</button>
        </form>
        {showList && (
          <ul className="suggest" id={listId} role="listbox">
            {suggestions.map((item, i) => (
              <li key={item.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                className={i === active ? 'on' : ''} onMouseDown={event => { event.preventDefault(); pick(item) }} onMouseEnter={() => setActive(i)}>
                <b>{item.name}</b><span>{item.subcategory || item.cat}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {ideas && <div className="ideas">{ideas.map(x => <button key={x} className="chip" onClick={() => { setQ(x); find(x) }}>{x}</button>)}</div>}
      {choices && <ChooseItem {...choices} onPick={pick} onClose={() => setChoices(null)} />}
    </>
  )
}
