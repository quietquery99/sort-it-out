import { useRef, useState } from 'react'
import { CalendarDays, CircleHelp, FileText, Table2 } from 'lucide-react'
import { useDistrict } from '../hooks/useDistrict'
import { DISTRICTS, districtWaste, districtComparison, diversionLabel, monthName, WASTE_SOURCE } from '../data/districts'
import { districtDetailsLabel } from '../data/pageSources'

const districtLabel = 'This district'
const cityLabel = 'NYC this period'
const averageLabel = 'NYC district average'
const organicsLabel = 'Organics collection'
const monthlyTons = 'Monthly tons collected'
const monthlyDiversion = 'Monthly diversion rate'
const streams = [
  ['refuse','Trash'], ['paper','Paper & cardboard'],
  ['mgp','Metal, glass & plastic'], ['organics',organicsLabel],
]
const boroughs = [...new Set(DISTRICTS.map(d => d.borough))].sort()
const fmt = (n, digits = 0) => n.toLocaleString('en-US', {maximumFractionDigits:digits, minimumFractionDigits:digits})
const delta = n => (Math.abs(n)<.05 ? '' : n<0 ? '−' : '+') + fmt(Math.abs(n),1)
const short = ym => monthName(ym).slice(0,3) + ' ' + ym.slice(0,4)
const range = (a,b) => short(a) + ' – ' + short(b)

function Bar({ label, value, max = 100, percentDigits }) {
  return <div className="district-line">
    <span>{label}</span>
    <span className="district-track"><i style={{ width:value/max*100+'%' }}/></span>
    <b>{percentDigits == null ? fmt(value) : fmt(value,percentDigits)+'%'}</b>
  </div>
}

function Collection({ current, prior, dates, month, lastYear }) {
  const diff = current.total - prior.total
  const max = Math.max(...streams.map(([k])=>month[k]))
  return <section>
    <h2>How much was collected? <small>{dates}</small></h2>
    <small>{diff === 0 ? 'No change from the same period last year.' : fmt(Math.abs(diff),1)+(diff < 0 ? ' fewer' : ' more')+' tons collected than in the same period last year.'}</small>
    <div className="district-stat"><strong>{fmt(current.total)} tons</strong>
      <b>{delta(diff / prior.total * 100)}% vs last year</b></div>
    <h3>Tons collected · {monthName(month.month)}</h3>
    <div className="district-rows">{streams.map(([k,label])=>
      <Bar key={k} label={label} value={month[k]} max={max}/>)}</div>
    <small><b>{fmt(month.total)} tons</b> in total · {fmt(lastYear.total)} in {monthName(lastYear.month)} · <b className="month-rate">{diversionLabel(month)}</b> diversion rate.</small>
  </section>
}

function DiversionGroup({ label, data }) {
  return <div className="diversion-group" role="group" aria-label={label}>
    <Bar label={label} value={data.diversion} percentDigits={1}/>
    <Bar label="Recycling" value={(data.paper + data.mgp)*100/data.total} percentDigits={2}/>
    <Bar label={organicsLabel} value={data.organics*100/data.total} percentDigits={2}/>
  </div>
}

function Diversion({ current, nyc, dates }) {
  return <section className="diversion-summary">
    <h2>How much was diverted? <small>{dates}</small></h2>
    <small>Diversion rate = share collected for recycling or composting. Final recovery may be lower.</small>
    <div className="district-stat"><strong>{fmt(current.diversion,1)}%</strong>
      <b>{delta(current.diversion-nyc.diversion)} percentage points vs {cityLabel}</b></div>
    <h3>Share of collected weight <small>0–100%</small></h3>
    <div className="diversion-rows">
      <DiversionGroup label={districtLabel} data={current}/>
      <DiversionGroup label={cityLabel} data={nyc}/>
    </div>
  </section>
}

function WasteTrend({ trend, period, setPeriod, rate = false }) {
  const [hover,setHover] = useState(null)
  const local = rate ? 'diversion' : 'total'
  const benchmark = rate ? 'cityRate' : 'average'
  const compare = rate ? cityLabel : averageLabel
  const label = n => rate ? fmt(n,1)+'%' : fmt(n)
  const max = Math.max(...trend.flatMap(r => [r[local], r[benchmark]]))
  const step = rate ? 5 : 1000
  const top = Math.ceil(max * 1.08 / step) * step
  const y = n => 100 - n * 100 / top
  const points = key => trend.map((r,i) => i + ',' + y(r[key])).join(' ')
  const active = hover ?? trend.find(r => r.month === period)
  return <section className="district-trend" data-metric={local}>
    <h2>{rate ? monthlyDiversion : monthlyTons} <small>{range(trend[0].month,trend.at(-1).month)}</small></h2>
    <div className="district-key">
      <span>{districtLabel}{active && ' · '+label(active[local])}</span>
      <span>{compare}{active && ' · '+label(active[benchmark])}</span>
    </div>
    <div className="district-plot" onMouseLeave={()=>setHover(null)}>
      {[top,top/2,0].map(n=><span key={n} style={{top:y(n)+'%'}}>{rate ? n+'%' : n ? n/1000+'k' : 0}</span>)}
      <svg viewBox="0 0 11 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points(benchmark)} stroke="var(--muted)" strokeDasharray="6 5"/>
        <polyline points={points(local)} stroke="var(--series)"/>
      </svg>
      {trend.map((r,i) => <button key={r.month} type="button" style={{left:i*100/11+'%'}}
        aria-label={monthName(r.month)+', '+districtLabel+' '+label(r[local])+(rate?'':' tons')+', '+compare+' '+label(r[benchmark])+(rate?'':' tons')}
        aria-pressed={period===r.month} onClick={()=>setPeriod(period===r.month?'year':r.month)}
        onMouseEnter={()=>setHover(r)} onFocus={()=>setHover(r)} onBlur={()=>setHover(null)}>
        <i style={{top:y(r[local])+'%'}}/><span>{short(r.month).slice(0,3)}</span></button>)}
    </div>
  </section>
}

function DistrictDetails({ district, w, report }) {
  const [name,count] = w.requests[0]
  return <>
    <form method="dialog"><h2 id="district-details-title">{district.code} · {districtDetailsLabel}</h2><button className="btn">Close</button></form>
    <h3>What residents reported to 311 · {range(w.start,w.month)}</h3>
    <p>Of {fmt(w.calls)} requests assigned to DSNY in this district, {fmt(count)} ({fmt(count/w.calls*100,1)}%) concerned “{name}”, the most reported category. Multiple people may report the same issue. <a href={report}>All 311 categories in the district report</a></p>
    <h3>{monthlyTons} · 24 months</h3>
    <p><b>{averageLabel}</b> is the average number of tons collected per district each month. <b>{cityLabel}</b> is the diversion rate for all 59 districts combined, calculated from their total weights.</p>
    <p>Recycling includes paper, cardboard, metal, glass and plastic. The diversion rate combines the shares collected for recycling and composting.</p>
    <div className="district-table"><table><thead><tr>{['Month',...streams.map(([,label])=>label),'Total tons','Diversion rate'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{[...w.history].reverse().map(r=><tr key={r.month}><th scope="row">{short(r.month)}</th>
        {streams.map(([k])=><td key={k}>{fmt(r[k],2)}</td>)}<td>{fmt(r.total,2)}</td><td>{diversionLabel(r)}</td></tr>)}</tbody>
    </table></div>
    <p>Updated {WASTE_SOURCE.updated} · <a href="https://data.cityofnewyork.us/d/ebb7-mvp5">DSNY Monthly Tonnage</a> · <a href="https://data.cityofnewyork.us/d/erm2-nwe9">NYC 311 service requests</a></p>
  </>
}

export default function DistrictReport({ onPage }) {
  const [d,select] = useDistrict()
  const [period,setPeriod] = useState('year')
  const details = useRef(null)
  const w = districtWaste(d)
  const { current,prior,nyc,trend,month,lastYear } = districtComparison(w.history,period)
  const dates = period === 'year' ? range(w.start,w.month) : monthName(period)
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
    <span className="sr-only" role="status">{d.name} · {dates} · {fmt(current.total)} tons collected, {fmt(current.diversion,1)}% diversion rate</span>
    <div className="district-grid">
      <Collection current={current} prior={prior} dates={dates} month={month} lastYear={lastYear}/>
      <Diversion current={current} nyc={nyc} dates={dates}/>
      <WasteTrend key={d.code} trend={trend} period={period} setPeriod={setPeriod}/>
      <WasteTrend key={d.code+'-rate'} trend={trend} period={period} setPeriod={setPeriod} rate/>
    </div>
    <footer className="district-links noprint">
      <button className="btn" onClick={()=>{details.current.showModal();details.current.scrollTop=0}}><Table2 size={17}/>{districtDetailsLabel}</button>
      <button className="btn" onClick={()=>onPage('pickup')}><CalendarDays size={17}/>Pick Up Times</button>
      <button className="btn" onClick={()=>onPage('quiz')}><CircleHelp size={17}/>How well do you know your trash?</button>
    </footer>
    <dialog ref={details} className="learn-dialog noprint" aria-labelledby="district-details-title">
      <DistrictDetails district={d} w={w} report={report}/>
    </dialog>
  </article>
}
