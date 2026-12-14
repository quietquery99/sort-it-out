import { useState } from 'react'
import { Copy, ExternalLink, LocateFixed } from 'lucide-react'
import { locate } from '../lib/geo'

const issues = [
  ['Overflowing litter basket', 'A public litter basket is overflowing.', '02143'],
  ['Missed pickup', 'A scheduled collection was missed.', '01788', 'NYC311 accepts reports starting at 8 AM the day after collection. Check for service delays first.'],
  ['Past illegal dumping', 'I found dumped items.', '02097', 'For illegal dumping in progress, call 911.'],
  ['Dirty sidewalk', 'There is litter on the sidewalk.', '01803'],
  ['Trash in the street', 'There is trash in the street.', '02356'],
]

export default function SanitationDraft() {
  const [index, setIndex] = useState(0)
  const [where, setWhere] = useState('')
  const [when, setWhen] = useState('')
  const [details, setDetails] = useState('')
  const [msg, setMsg] = useState('')
  const [, statement, article, note] = issues[index]
  const summary = [statement, where.trim() && 'Location · ' + where.trim(),
    when.trim() && 'Observed · ' + when.trim(), details.trim()].filter(Boolean).join('\n')

  async function copy() {
    try { await navigator.clipboard.writeText(summary); setMsg('Copied. Paste your draft into the NYC311 form.') }
    catch { setMsg('Select the draft above and copy it manually.') }
  }
  function useLocation() {
    setMsg('Finding you…')
    locate(([la, ln]) => { setWhere(`https://www.google.com/maps?q=${la.toFixed(5)},${ln.toFixed(5)}`); setMsg('') }, setMsg)
  }

  return <div className="body" onChange={() => setMsg('')}>
    <p className="muted">Your draft stays on this device. Submit the request on NYC311.</p>
    <label className="field">What happened?
      <select className="input" value={index} onChange={e => setIndex(Number(e.target.value))}>
        {issues.map(([label], i) => <option key={label} value={i}>{label}</option>)}
      </select>
    </label>
    {note && <p className="muted small">{note}</p>}
    <div className="actions">
      <label className="field">Address or cross streets
        <input className="input" value={where} onChange={e => setWhere(e.target.value)} />
      </label>
      <button className="btn" onClick={useLocation}><LocateFixed size={16} />Use my location</button>
    </div>
    <label className="field">When did you notice it? (optional)
      <input className="input" value={when} onChange={e => setWhen(e.target.value)} placeholder="Day and approximate time" />
    </label>
    <label className="field">Additional details (optional)
      <textarea rows={2} className="input" value={details} onChange={e => setDetails(e.target.value)} />
    </label>
    <div><b>Your draft</b><pre className="draft">{summary}</pre></div>
    <div className="actions">
      <button className="btn" disabled={!where.trim()} onClick={copy}><Copy size={16} />Copy draft</button>
      <a className="btn primary" href={'https://portal.311.nyc.gov/article/?kanumber=KA-' + article} target="_blank" rel="noreferrer"><ExternalLink size={16} />Continue to NYC311</a>
    </div>
    {msg && <p className="muted small" role="status">{msg}</p>}
    <a href="https://portal.311.nyc.gov/article/?kanumber=KA-01066" target="_blank" rel="noreferrer">Check an existing NYC311 request ↗</a>
  </div>
}
