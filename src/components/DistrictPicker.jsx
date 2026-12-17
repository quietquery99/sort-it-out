import { useState } from 'react'
import { X } from 'lucide-react'
import { DISTRICTS } from '../data/districts'
import zipData from '../data/zip-districts.generated.json'
import './intro.css'

const boroughs = [...new Set(DISTRICTS.map(d => d.borough))].sort()
const byCode = Object.fromEntries(DISTRICTS.map(d => [d.code, d]))

// Borough filter, community district list and ZIP lookup. `district` is null until one is chosen.
// With `labels`, each control gets a visible label; otherwise aria-labels keep a toolbar compact.
export default function DistrictPicker({ district, onPick, onBorough, labels = false }) {
  const [borough, setFilter] = useState(district?.borough || '')
  const setBorough = b => { setFilter(b); onBorough?.(b) }
  const [zip, setZip] = useState('')
  const [found, setFound] = useState(null)
  const current = district && (!borough || district.borough === borough) ? district.code : ''
  const shown = borough ? [borough] : boroughs

  function pick(code) {
    setBorough(byCode[code].borough)
    setFound(null)
    onPick(code)
  }
  // ZIP codes often cross district lines, so a ZIP with several districts asks which one.
  function lookUp(value) {
    const digits = value.replace(/\D/g, '').slice(0, 5)
    setZip(digits)
    if (digits.length < 5) return setFound(null)
    const matches = zipData.zips[digits]
    if (matches?.length === 1) {
      pick(matches[0][0])
      return setFound({ zip: digits, matches })
    }
    setFound({ zip: digits, matches: matches || [] })
  }
  const field = (id, label, control) => labels
    ? <div className="picker-field"><label htmlFor={id}>{label}</label>{control}</div>
    : control

  return <>
    {/* ZIP first: people who don't know their district can start there. */}
    {field('pick-zip', 'ZIP code',
      <div className="picker-zip">
        <input id="pick-zip" aria-label={labels ? undefined : 'ZIP code'} placeholder="ZIP code" inputMode="numeric"
          autoComplete="postal-code" value={zip} onChange={e => lookUp(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') setFound(null) }}/>
        <ZipResult found={found} onPick={pick} onClose={() => setFound(null)}/>
      </div>)}
    {field('pick-borough', 'Borough',
      <select id="pick-borough" aria-label={labels ? undefined : 'Borough'} value={borough} onChange={e => setBorough(e.target.value)}>
        <option value="">All boroughs</option>
        {boroughs.map(b => <option key={b} value={b}>{b}</option>)}
      </select>)}
    {field('pick-district', 'Community district',
      <select id="pick-district" aria-label={labels ? undefined : 'Community district'} value={current} required
        onChange={e => pick(e.target.value)}>
        {!current && <option value="" disabled>Choose a district</option>}
        {shown.map(b => <optgroup key={b} label={b}>{DISTRICTS.filter(d => d.borough === b).map(d =>
          <option key={d.code} value={d.code}>{d.name}</option>)}</optgroup>)}
      </select>)}
  </>
}

function ZipResult({ found, onPick, onClose }) {
  if (!found) return null
  const { zip, matches } = found
  if (matches.length === 1) {
    const d = byCode[matches[0][0]]
    return <p className="sr-only" role="status">{zip} is in {d.name}.</p>
  }
  return <div className="picker-zip-result" role="status">
    <button type="button" className="picker-close" aria-label="Close" onClick={onClose}><X size={15}/></button>
    {matches.length
      ? <><p><b>{zip}</b> crosses {matches.length} community districts. Choose yours:</p>
          <ul>{matches.map(([code, share]) => <li key={code}>
            <button type="button" onClick={() => onPick(code)}>{byCode[code].name}<small>{share}% of the ZIP code</small></button>
          </li>)}</ul>
          <p className="picker-note">Not sure? Search your address on <a href="https://communityprofiles.planning.nyc.gov/" target="_blank" rel="noopener noreferrer">NYC Community District Profiles</a>.</p></>
      : <p>No NYC community district found for <b>{zip}</b>. Choose your borough and district instead.</p>}
  </div>
}
