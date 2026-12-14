import { useRef, useState } from 'react'
import { CalendarDays, CircleHelp, FileText, Table2 } from 'lucide-react'
import { useDistrict } from '../hooks/useDistrict'
import { DISTRICTS, districtWaste, districtComparison, diversionLabel, monthName, WASTE_SOURCE } from '../data/districts'

const streams = [
  ['refuse','Trash','#5f6b76'], ['paper','Paper & cardboard','#16804f'],
  ['mgp','Metal, glass & plastic','#2168c2'], ['organics','Organics','#85532d'],
]
const boroughs = [...new Set(DISTRICTS.map(d => d.borough))].sort()
const fmt = (n, digits = 0) => n.toLocaleString('en-US', {maximumFractionDigits:digits, minimumFractionDigits:digits})
const delta = n => (Math.abs(n)<.05 ? '' : n<0 ? '−' : '+') + fmt(Math.abs(n),1)
const short = ym => monthName(ym).slice(0,3) + ' ' + ym.slice(0,4)
const range = (a,b) => short(a) + ' – ' + short(b)

function Changes({ current, prior }) {
  const changes = streams.map(([key,label,color]) => ({ label, color, tons:current[key]-prior[key] }))
  const largest = changes.reduce((a,b) => Math.abs(a.tons) >= Math.abs(b.tons) ? a : b)
  const diff = current.total - prior.total
  return <section>
    <h2>What changed?</h2>
    <div className="district-stat"><strong>{fmt(current.total)} tons</strong>
      <b>{delta(diff / prior.total * 100)}% year over year</b></div>
    <p>{fmt(Math.abs(diff),1)} {diff < 0 ? 'fewer' : 'more'} tons collected than in the same period last year.</p>
    <h3>Change by material <small>in tons</small></h3>
    <div className="district-rows">{changes.map(({ label,color,tons }) => {
      const width = Math.abs(tons) / (Math.abs(largest.tons) || 1) * 50
      return <div key={label} className="district-line">{label}
        <span className="district-track split"><i style={{ background:color, width:width+'%', left:(tons<0?50-width:50)+'%' }}/></span>
        <b>{delta(tons)}</b>
      </div>
    })}</div>
    <p className="district-insight">{largest.label} had the largest change by weight, {largest.tons < 0 ? 'down' : 'up'} {fmt(Math.abs(largest.tons),1)} tons.</p>
  </section>
}

function Diversion({ current, prior, cityRate }) {
  const gap = current.diversion-cityRate
  const diff = (current.total-current.refuse) - (prior.total-prior.refuse)
  return <section>
    <h2>How much was diverted?</h2>
    <div className="district-stat"><strong>{fmt(current.diversion,1)}%</strong>
      <b>{delta(current.diversion-prior.diversion)} percentage points</b></div>
    <p>Per 100 lb collected, {fmt((current.paper+current.mgp)*100/current.total,2)} lb went to recycling and {fmt(current.organics*100/current.total,2)} lb to organics collection.</p>
    <h3>Share of collected weight <small>0–100%</small></h3>
    <div className="district-rows">{[['This district',current.diversion,'var(--accent)'],['Same period last year',prior.diversion,'#699e92'],['NYC this period',cityRate,'#6578a6']].map(([label,n,color]) =>
      <div className="district-line" key={label}>{label}
        <span className="district-track"><i style={{ width:n+'%', background:color }}/></span>
        <b>{fmt(n,1)}%</b>
      </div>)}</div>
    <p className="district-insight">{Math.abs(gap)<.05 ? 'Close to the NYC rate.' : fmt(Math.abs(gap),1)+' percentage points '+(gap<0?'below':'above')+' NYC.'} Recycling and organics combined {diff<0?'fell':'rose'} by {fmt(Math.abs(diff),1)} tons{diff>0 && current.diversion<prior.diversion?', but total collection grew faster.':'.'}</p>
  </section>
}

function WasteTrend({ trend, period, setPeriod }) {
  const [hover,setHover] = useState(null)
  const max = Math.max(...trend.flatMap(r => [r.total, r.average]))
  const top = Math.ceil(max * 1.08 / 1000) * 1000
  const y = n => 100 - n * 100 / top
  const points = key => trend.map((r,i) => i + ',' + y(r[key])).join(' ')
  const active = hover ?? trend.find(r => r.month === period)
  return <section className="district-trend">
    <h2>Tons collected each month <small>{range(trend[0].month,trend.at(-1).month)}</small></h2>
    <div className="district-key">
      <span>This district{active && ' · '+fmt(active.total)}</span>
      <span>NYC district average{active && ' · '+fmt(active.average)}</span>
    </div>
    <div className="district-plot" onMouseLeave={()=>setHover(null)}>
      {[top,top/2,0].map(n=><span key={n} style={{top:y(n)+'%'}}>{n ? n/1000+'k' : 0}</span>)}
      <svg viewBox="0 0 11 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points('average')} stroke="var(--muted)" strokeDasharray="6 5"/>
        <polyline points={points('total')} stroke="var(--series)"/>
      </svg>
      {trend.map((r,i) => <button key={r.month} type="button" style={{left:i*100/11+'%'}}
        aria-label={monthName(r.month)+', '+fmt(r.total)+' tons, NYC district average '+fmt(r.average)}
        aria-pressed={period===r.month} onClick={()=>setPeriod(period===r.month?'year':r.month)}
        onMouseEnter={()=>setHover(r)} onFocus={()=>setHover(r)} onBlur={()=>setHover(null)}>
        <i style={{top:y(r.total)+'%'}}/><span>{short(r.month).slice(0,3)}</span></button>)}
    </div>
  </section>
}

function MonthBreakdown({ month, lastYear }) {
  const max = Math.max(...streams.map(([k])=>month[k]))
  return <section>
    <h2>Collection in tons · {monthName(month.month)}</h2>
    <div className="district-rows">{streams.map(([k,label])=>
      <div className="district-line" key={k}>{label}
        <span className="district-track"><i style={{width:month[k]/max*100+'%'}}/></span>
        <b>{fmt(month[k])}</b>
      </div>)}</div>
    <p><b>{fmt(month.total)} tons</b> in total · {fmt(lastYear.total)} in {monthName(lastYear.month)} · <b className="month-rate">{diversionLabel(month)}</b> diverted.</p>
    <small>Diversion measures collection for recycling or composting. Final recovery may be lower.</small>
  </section>
}

function DistrictDetails({ district, w, report }) {
  const [name,count] = w.requests[0]
  return <>
    <form method="dialog"><h2 id="district-details-title">{district.code} data &amp; sources</h2><button className="btn">Close</button></form>
    <h3>What residents reported to 311 · {range(w.start,w.month)}</h3>
    <p>Of {fmt(w.calls)} requests assigned to DSNY in this district, {fmt(count)} ({fmt(count/w.calls*100,1)}%) concerned “{name}”, the most reported category. Multiple people may report the same issue. <a href={report}>All 311 categories in the district report</a></p>
    <h3>24 months of collection by material</h3>
    <p>All weights are in tons. Rates use total collected weight for each period. NYC combines all 59 districts by weight. The trend line compares tons with the average district.</p>
    <div className="district-table"><table><thead><tr>{['Month','Trash','Paper','Metal, glass & plastic','Organics','Total','Diversion rate'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{[...w.history].reverse().map(r=><tr key={r.month}><th scope="row">{short(r.month)}</th>
        {['refuse','paper','mgp','organics','total'].map(k=><td key={k}>{fmt(r[k],2)}</td>)}<td>{diversionLabel(r)}</td></tr>)}</tbody>
    </table></div>
    <p>Updated {WASTE_SOURCE.updated} · <a href="https://data.cityofnewyork.us/d/ebb7-mvp5">DSNY monthly tonnage</a> · <a href="https://data.cityofnewyork.us/d/erm2-nwe9">NYC 311</a></p>
  </>
}

export default function DistrictReport({ onPage }) {
  const [d,select] = useDistrict()
  const [period,setPeriod] = useState('year')
  const details = useRef(null)
  const w = districtWaste(d)
  const { current,prior,cityRate,trend,month,lastYear } = districtComparison(w.history,period)
  const report = '?page=officials&district='+d.code
  return <article className="learn-dashboard district-report">
    <header className="learn-heading">
      <h1 className="page-h">Your district in numbers</h1>
      <select className="input" value={d.code} aria-label="Community district" onChange={select}>
        {boroughs.map(b=><optgroup key={b} label={b}>{DISTRICTS.filter(x=>x.borough===b).map(x=>
          <option key={x.code} value={x.code}>{x.name}</option>)}</optgroup>)}
      </select>
      <select className="input" aria-label="Collection period" value={period} onChange={e=>setPeriod(e.target.value)}>
        <option value="year">{range(w.start,w.month)}</option>
        {[...trend].reverse().map(r=><option key={r.month} value={r.month}>{monthName(r.month)}</option>)}
      </select>
      <a className="btn primary" href={report}><FileText size={17}/>Full district report</a>
    </header>
    <span className="sr-only" role="status">{d.name} · {period==='year'?range(w.start,w.month):monthName(period)} · {fmt(current.total)} tons, {fmt(current.diversion,1)}% diverted</span>
    <div className="district-grid">
      <Changes current={current} prior={prior}/>
      <Diversion current={current} prior={prior} cityRate={cityRate}/>
      <WasteTrend key={d.code} trend={trend} period={period} setPeriod={setPeriod}/>
      <MonthBreakdown month={month} lastYear={lastYear}/>
    </div>
    <footer className="district-links noprint">
      <button className="btn" onClick={()=>{details.current.showModal();details.current.scrollTop=0}}><Table2 size={17}/>311, 24 months &amp; sources</button>
      <button className="btn" onClick={()=>onPage('pickup')}><CalendarDays size={17}/>Pick Up Times</button>
      <button className="btn" onClick={()=>onPage('quiz')}><CircleHelp size={17}/>How well do you know your trash?</button>
    </footer>
    <dialog ref={details} className="learn-dialog noprint" aria-labelledby="district-details-title">
      <DistrictDetails district={d} w={w} report={report}/>
    </dialog>
  </article>
}
