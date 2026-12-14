import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { DISTRICTS } from '../data/districts'
import BoardReport from './BoardReport'
import './boards.css'

export default function Boards() {
  const initial = DISTRICTS.find(d => d.code === new URLSearchParams(location.search).get('district'))
  const [code, setCode] = useState(initial?.code || DISTRICTS[0].code)
  const [author, setAuthor] = useState('')
  const [report, setReport] = useState(initial)
  const district = DISTRICTS.find(d => d.code === code)
  function generate(event) {
    event.preventDefault()
    setReport(district)
    const url = new URL(location.href)
    url.searchParams.set('district',code)
    history.replaceState(history.state,'',url)
  }
  return <section className="boards">
    <div className="noprint">
      <h1 className="page-h">For community boards &amp; officials</h1>
      <p className="muted">Generate a two-page sanitation report for a board meeting. Choose “Save as PDF” in the print dialog to download a copy.</p>
      <form className="bar2" onSubmit={generate}>
        <label>Community district
          <select aria-label="Community district" className="minput" value={code} onChange={e => { setCode(e.target.value); setReport(null) }}>
            {DISTRICTS.map(x => <option key={x.code} value={x.code}>{x.name}</option>)}
          </select>
        </label>
        <label>Prepared by (optional)
          <input className="minput" value={author} placeholder="Name or committee" maxLength={60} onChange={e => setAuthor(e.target.value)} />
        </label>
        <button className="btn primary"><FileText size={16}/>Generate</button>
        {report && <button type="button" className="btn" onClick={() => window.print()}><Download size={16}/>Download PDF</button>}
      </form>
    </div>
    {report && <BoardReport district={report} author={author.trim()} />}
  </section>
}
