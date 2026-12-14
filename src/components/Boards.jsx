import { useLayoutEffect, useRef, useState } from 'react'
import { Download, FileText, Maximize2, Minimize2 } from 'lucide-react'
import { DISTRICTS } from '../data/districts'
import BoardReport from './BoardReport'
import './boards.css'

export default function Boards() {
  const initial = DISTRICTS.find(d => d.code === new URLSearchParams(location.search).get('district'))
  const [code, setCode] = useState(initial?.code || DISTRICTS[0].code)
  const [author, setAuthor] = useState('')
  const [report, setReport] = useState(initial)
  const [fit, setFit] = useState(true)
  const preview = useRef(null)
  useLayoutEffect(() => {
    if (!report || !fit) return
    const box = preview.current, pages = box.firstElementChild
    const resize = () => {
      const room = window.innerHeight - (box.getBoundingClientRect().top + window.scrollY) - 16
      const scale = Math.min(1, box.clientWidth / pages.offsetWidth, Math.max(300, room) / pages.offsetHeight)
      box.style.setProperty('--scale', scale)
      box.style.setProperty('--height', Math.ceil(pages.offsetHeight * scale) + 'px')
    }
    const observer = new ResizeObserver(resize)
    for (const element of [pages, box.parentElement.querySelector('.noprint'), document.querySelector('.coat-banner')]) {
      if (element) observer.observe(element)
    }
    window.addEventListener('resize', resize)
    resize()
    return () => { observer.disconnect(); window.removeEventListener('resize', resize) }
  }, [report, fit])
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
      {!report && <p className="muted">Generate a two-page sanitation report for a board meeting. Choose “Save as PDF” in the print dialog to download a copy.</p>}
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
        {report && <button type="button" className="btn board-fit" onClick={() => setFit(!fit)}>
          {fit ? <><Maximize2 size={16}/>Enlarge</> : <><Minimize2 size={16}/>Fit pages</>}
        </button>}
        {report && <button type="button" className="btn" title="Choose Save as PDF in the print dialog" onClick={() => window.print()}><Download size={16}/>Download PDF</button>}
      </form>
    </div>
    {report && <div className={fit ? 'board-preview fit' : 'board-preview'} ref={preview}>
      <BoardReport district={report} author={author.trim()} />
    </div>}
  </section>
}
