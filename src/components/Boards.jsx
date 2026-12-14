import { useRef, useState } from 'react'
import { Printer, Info } from 'lucide-react'
import { useDistrict } from '../hooks/useDistrict'
import { DISTRICTS, districtWaste } from '../data/districts'
import BoardReport, { BoardDetails } from './BoardReport'
import './boards.css'

export default function Boards() {
  const [district, select] = useDistrict()
  const [author, setAuthor] = useState('')
  const details = useRef(null)
  const waste = districtWaste(district)
  return <section className="boards">
    <div className="board-tools noprint">
      <h1>Community board briefing</h1>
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
    <BoardReport district={district} author={author.trim()} w={waste}/>
    <dialog className="board-details noprint" ref={details} aria-labelledby="board-details-title">
      <BoardDetails district={district} w={waste}/>
    </dialog>
  </section>
}
