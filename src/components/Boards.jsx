import { useRef, useState } from 'react'
import { Printer, Info } from 'lucide-react'
import { useDistrict } from '../hooks/useDistrict'
import { DISTRICTS, districtWaste } from '../data/districts'
import { briefing } from '../data/terms'
import BoardReport, { BoardDetails } from './BoardReport'
import './boards.css'

export default function Boards() {
  const [district, select] = useDistrict()
  const [page, setPage] = useState(1)
  const [author, setAuthor] = useState('')
  const details = useRef(null)
  const waste = districtWaste(district)
  return <section className="boards" data-sheet={page}>
    <div className="board-tools noprint">
      <h1>{briefing}</h1>
      <select aria-label="Community district" value={district.code} onChange={select}>
        {DISTRICTS.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}
      </select>
      <input aria-label="Prepared by (optional)" placeholder="Prepared by (optional)" value={author}
        onChange={e => setAuthor(e.target.value)} maxLength={60}/>
      <button className="btn" aria-haspopup="dialog" onClick={() => {
        details.current.showModal()
        details.current.scrollTop = 0
      }}><Info size={16}/>Details &amp; Sources</button>
      <button className="btn primary" onClick={() => window.print()}><Printer size={16}/>Print / Save PDF</button>
    </div>
    <div className="board-switch noprint" role="group" aria-label="Report page">
      {['1 · Community', '2 · Collection'].map((label,i) =>
        <button key={label} className={'btn'+(page===i+1?' primary':'')} aria-pressed={page===i+1} onClick={()=>setPage(i+1)}>{label}</button>)}
    </div>
    <BoardReport district={district} author={author.trim()} w={waste}/>
    <dialog className="board-details noprint" ref={details} aria-labelledby="board-details-title">
      <BoardDetails district={district} w={waste}/>
    </dialog>
  </section>
}
