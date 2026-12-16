import { useRef, useState } from 'react'
import { FileText, Printer, Info } from 'lucide-react'
import { useDistrict } from '../hooks/useDistrict'
import { hasDistrict, useGenerated } from '../hooks/useGenerated'
import { districtWaste } from '../data/districts'
import { briefing } from '../data/terms'
import BoardReport, { BoardDetails } from './BoardReport'
import DistrictPicker from './DistrictPicker'
import ToolIntro from './ToolIntro'
import './boards.css'

function Intro({ district, onPick, onGenerate }) {
  const picked = hasDistrict()
  return <ToolIntro className="board-intro" title={briefing} onSubmit={onGenerate}
    lede="Create a two-page summary of waste collection, 311 requests, and community data for any of New York City’s 59 community districts. Use it to prepare for a board meeting, share with neighbors, or bring to a conversation with your elected official."
    cards={[
      ['Page 1 · Community', 'Tons collected and the diversion rate over the past 12 months, the most common 311 requests assigned to DSNY, who lives in the district, and contacts for the board office and City Council.'],
      ['Page 2 · Collection', 'The latest month by material, a monthly collection table, local service listings such as compost drop-offs and repair, health indicators and transfer station permits.'],
    ]}
    note="Figures come from NYC Open Data, NYC Health and DSNY. You can add your name before printing or saving the briefing as a PDF.">
    <DistrictPicker district={picked ? district : null} onPick={onPick} labels/>
    <button className="btn primary" disabled={!picked}><FileText size={16}/>Generate briefing</button>
  </ToolIntro>
}

export default function Boards() {
  const [district, select] = useDistrict()
  const [generated, generate] = useGenerated()
  const [page, setPage] = useState(1)
  const [author, setAuthor] = useState('')
  const details = useRef(null)
  const waste = districtWaste(district)
  const pick = code => code !== district.code || !hasDistrict() ? select({ target:{ value:code } }) : null
  if (!generated) return <Intro district={district} onPick={pick} onGenerate={generate}/>
  return <section className="boards" data-sheet={page}>
    <div className="board-tools noprint">
      <h1>{briefing}</h1>
      <DistrictPicker key={district.code} district={district} onPick={pick}/>
      <input aria-label="Prepared by (optional)" placeholder="Prepared by" value={author}
        onChange={e => setAuthor(e.target.value)} maxLength={60}/>
      <button className="btn" aria-haspopup="dialog" title="Details & Sources" onClick={() => {
        details.current.showModal()
        details.current.scrollTop = 0
      }}><Info size={16}/><span className="btn-text">Details &amp; Sources</span></button>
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
