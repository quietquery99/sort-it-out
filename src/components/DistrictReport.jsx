import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChartColumn, CircleHelp, FileText, Table2 } from 'lucide-react'
import { useDistrict } from '../hooks/useDistrict'
import { hasDistrict, useGenerated } from '../hooks/useGenerated'
import DistrictPicker from './DistrictPicker'
import ToolIntro from './ToolIntro'
import { BOROUGHS, DISTRICTS, boroughWaste, districtWaste, districtComparison, diversionLabel, monthName, WASTE_SOURCE } from '../data/districts'
import { districtDetailsLabel } from '../data/pageSources'
import {
  briefing, collectionStreams as streams, diversionNote, diversionRateLabel, learnTitles, materials,
  monthlySummary, monthlyTons, recycling, recyclingNote, thisBorough, thisDistrict, totalTons,
} from '../data/terms'

const cityLabel = 'NYC this period'
const averages = { district:'NYC district average', borough:'NYC borough average' }
const locals = { district:thisDistrict, borough:thisBorough }
const monthlyDiversion = 'Monthly diversion rate'
const yearLabel = 'Whole year'
const fmt = (n, digits = 0) => n.toLocaleString('en-US', {maximumFractionDigits:digits, minimumFractionDigits:digits})
const delta = n => (Math.abs(n)<.05 ? '' : n<0 ? '−' : '+') + fmt(Math.abs(n),1)
const short = ym => monthName(ym).slice(0,3) + ' ' + ym.slice(0,4)
const range = (a,b) => short(a) + ' – ' + short(b)
const viewFromUrl = () => new URLSearchParams(location.search).get('view') === 'borough' ? 'borough' : 'district'

// Keep the view in the URL next to the district so links and Back restore it.
function useView() {
  const [view,setView] = useState(viewFromUrl)
  useEffect(() => {
    const restore = () => setView(viewFromUrl())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const change = (next, { replace = false } = {}) => {
    const url = new URL(location.href)
    if (next === 'borough') url.searchParams.set('view', next)
    else url.searchParams.delete('view')
    history[replace ? 'replaceState' : 'pushState'](history.state, '', url)
    setView(next)
  }
  return [view, change]
}

function Bar({ label, value, max = 100, percentDigits }) {
  return <div className="district-line">
    <span>{label}</span>
    <span className="district-track"><i style={{ width:value/max*100+'%' }}/></span>
    <b>{percentDigits == null ? fmt(value) : fmt(value,percentDigits)+'%'}</b>
  </div>
}

// The whole-year view breaks down the 12-month totals; a single month shows that month.
function Collection({ current, prior, dates, month, lastYear, year }) {
  const diff = current.total - prior.total
  const shown = year ? current : month
  const max = Math.max(...streams.map(([k])=>shown[k]))
  return <section>
    <h2>How much was collected? <small>{dates}</small></h2>
    <small>{diff === 0 ? 'No change from the same period last year.' : fmt(Math.abs(diff),1)+(diff < 0 ? ' fewer' : ' more')+' tons collected than in the same period last year.'}</small>
    <div className="district-stat"><strong>{fmt(current.total)} tons</strong>
      <b>{delta(diff / prior.total * 100)}% vs last year</b></div>
    <h3>Tons collected · {year ? yearLabel : monthName(month.month)}</h3>
    <div className="district-rows">{streams.map(([k,label])=>
      <Bar key={k} label={label} value={shown[k]} max={max}/>)}</div>
    {year
      ? <small><b>{fmt(current.total)} tons</b> in total · {fmt(prior.total)} the year before · <b className="month-rate">{fmt(current.diversion,1)}%</b> diversion rate.</small>
      : <small><b>{fmt(month.total)} tons</b> in total · {fmt(lastYear.total)} in {monthName(lastYear.month)} · <b className="month-rate">{diversionLabel(month)}</b> diversion rate.</small>}
  </section>
}

function DiversionGroup({ label, data }) {
  return <div className="diversion-group" role="group" aria-label={label}>
    <Bar label={label} value={data.diversion} percentDigits={1}/>
    <Bar label={recycling} value={(data.paper + data.mgp)*100/data.total} percentDigits={2}/>
    <Bar label={materials.organics} value={data.organics*100/data.total} percentDigits={2}/>
  </div>
}

function Diversion({ current, nyc, dates, local }) {
  return <section className="diversion-summary">
    <h2>How much was diverted? <small>{dates}</small></h2>
    <small>{diversionNote}</small>
    <div className="district-stat"><strong>{fmt(current.diversion,1)}%</strong>
      <b>{delta(current.diversion-nyc.diversion)} percentage points vs {cityLabel}</b></div>
    <h3>Share of collected weight <small>0–100%</small></h3>
    <div className="diversion-rows">
      <DiversionGroup label={local} data={current}/>
      <DiversionGroup label={cityLabel} data={nyc}/>
    </div>
  </section>
}

function WasteTrend({ trend, period, setPeriod, rate = false, here, averageLabel }) {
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
      <span>{here}{active && ' · '+label(active[local])}</span>
      <span>{compare}{active && ' · '+label(active[benchmark])}</span>
    </div>
    <div className="district-plot" onMouseLeave={()=>setHover(null)}>
      {[top,top/2,0].map(n=><span key={n} style={{top:y(n)+'%'}}>{rate ? n+'%' : n ? n/1000+'k' : 0}</span>)}
      <svg viewBox="0 0 11 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points(benchmark)} stroke="var(--benchmark)" strokeDasharray="6 5"/>
        <polyline points={points(local)} stroke="var(--series)"/>
      </svg>
      {trend.map((r,i) => <button key={r.month} type="button" style={{left:i*100/11+'%'}}
        aria-label={monthName(r.month)+', '+here+' '+label(r[local])+(rate?'':' tons')+', '+compare+' '+label(r[benchmark])+(rate?'':' tons')}
        aria-pressed={period===r.month} onClick={()=>setPeriod(period===r.month?'year':r.month)}
        onMouseEnter={()=>setHover(r)} onFocus={()=>setHover(r)} onBlur={()=>setHover(null)}>
        <i style={{top:y(r[local])+'%'}}/><span>{short(r.month).slice(0,3)}</span></button>)}
    </div>
  </section>
}

function DistrictDetails({ title, w, report, view }) {
  const [name,count] = w.requests[0]
  return <>
    <form method="dialog"><h2 id="district-details-title">{title} · {districtDetailsLabel}</h2><button className="btn">Close</button></form>
    <h3>311 requests assigned to DSNY · {range(w.start,w.month)}</h3>
    <p>Of {fmt(w.calls)} requests in this {view}{view === 'borough' && ' (all '+w.districts+' community districts)'}, {fmt(count)} ({fmt(count/w.calls*100,1)}%) concerned “{name}”, the most reported category. One problem may prompt multiple requests. {report && <a href={report}>All 311 categories in the community board briefing</a>}</p>
    <h3>{monthlySummary} · 24 months</h3>
    <p><b>{averages[view]}</b> is the average number of tons collected per {view} each month. <b>{cityLabel}</b> is the diversion rate for all 59 districts combined, calculated from their total weights.</p>
    <p>{recyclingNote} The diversion rate combines the shares of recycling and organics collection.</p>
    <div className="district-table"><table><thead><tr>{['Month',...streams.map(([,label])=>label),totalTons,diversionRateLabel].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{[...w.history].reverse().map(r=><tr key={r.month}><th scope="row">{short(r.month)}</th>
        {streams.map(([k])=><td key={k}>{fmt(r[k],2)}</td>)}<td>{fmt(r.total,2)}</td><td>{diversionLabel(r)}</td></tr>)}</tbody>
    </table></div>
    <p>Updated {WASTE_SOURCE.updated} · <a href="https://data.cityofnewyork.us/d/ebb7-mvp5">DSNY Monthly Tonnage</a> · <a href="https://data.cityofnewyork.us/d/erm2-nwe9">NYC 311 service requests</a></p>
  </>
}

function Intro({ district, onPick, onDistrict, onBorough }) {
  const picked = hasDistrict()
  const [borough, setBorough] = useState(picked ? district.borough : '')
  return <ToolIntro className="district-intro" title={learnTitles.district} onSubmit={onDistrict}
    lede="See how much trash, recycling, and organics your community district produces each month, and how much of it is diverted from landfills compared with the rest of New York City."
    cards={[
      ['How much waste was collected', 'Total Waste: tons of trash, paper, metal, glass, plastic, and organics.'],
      ['How much was diverted', 'Diverted Waste: The amount of recycling and compostable material collected.'],
      ['Monthly trends', 'Month-by-month charts compared with NYC benchmarks, most common 311 requests, and more.'],
    ]}
    note="Figures come from DSNY Monthly Tonnage and NYC 311 from NYC OpenData. If you'd like to see certain metrics added, please submit a request to the Sort It Team.">
    <DistrictPicker district={picked ? district : null} onPick={onPick} onBorough={setBorough} labels/>
    <button className="btn primary" disabled={!picked}><ChartColumn size={16}/>Show district numbers</button>
    {borough && <button type="button" className="btn" onClick={() => onBorough(borough)}>All of {borough}</button>}
  </ToolIntro>
}

export default function DistrictReport({ onPage }) {
  const [d,select] = useDistrict()
  const [view,setView] = useView()
  const [generated,generate] = useGenerated()
  const borough = view === 'borough'
  const [period,setPeriod] = useState('year')
  const details = useRef(null)
  const w = borough ? boroughWaste(d.borough) : districtWaste(d)
  const { current,prior,nyc,trend,month,lastYear } = districtComparison(w.history,period,view)
  const year = period === 'year'
  const dates = year ? yearLabel+' · '+range(w.start,w.month) : monthName(period)
  const report = borough ? null : '?page=officials&generated=1&district='+d.code
  const place = borough ? d.borough : d.name
  const here = locals[view]
  // One menu holds whole boroughs and districts. A borough keeps the current district when it contains it,
  // so switching back returns there. Each choice adds one history entry.
  function choosePlace(value) {
    if (value.startsWith('borough:')) {
      const b = value.slice(8), moved = d.borough !== b
      if (moved) select({ target:{ value:DISTRICTS.find(x=>x.borough===b).code } })
      return setView('borough', { replace:moved })
    }
    select({ target:{ value } })
    if (borough) setView('district', { replace:true })
  }
  if (!generated) {
    const pick = code => (code !== d.code || !hasDistrict()) && select({ target:{ value:code } })
    // One history entry from the intro to the report, so Back returns to the intro.
    const showDistrict = () => { if (borough) setView('district', { replace:true }); generate() }
    const showBorough = b => {
      const moved = d.borough !== b || !hasDistrict()
      if (moved) select({ target:{ value: d.borough === b ? d.code : DISTRICTS.find(x=>x.borough===b).code } })
      setView('borough', { replace:moved })
      generate({ replace:true })
    }
    return <Intro district={d} onPick={pick} onDistrict={showDistrict} onBorough={showBorough}/>
  }
  return <article className="learn-dashboard district-report">
    <header className="learn-heading">
      <h1 className="page-h">{learnTitles.district}</h1>
      <select className="input" value={borough ? 'borough:'+d.borough : d.code} aria-label="District or borough" onChange={e=>choosePlace(e.target.value)}>
        <optgroup label="Whole borough">{BOROUGHS.map(b=><option key={b} value={'borough:'+b}>All of {b}</option>)}</optgroup>
        {BOROUGHS.map(b=><optgroup key={b} label={b}>{DISTRICTS.filter(x=>x.borough===b).map(x=>
          <option key={x.code} value={x.code}>{x.name}</option>)}</optgroup>)}
      </select>
      <select className="input" aria-label="Collection period" value={period} onChange={e=>setPeriod(e.target.value)}>
        <option value="year">{yearLabel}</option>
        {[...trend].reverse().map(r=><option key={r.month} value={r.month}>{monthName(r.month)}</option>)}
      </select>
      {report && <a className="btn primary" href={report}><FileText size={17}/>{briefing}</a>}
    </header>
    <span className="sr-only" role="status">{place} · {dates} · {fmt(current.total)} tons collected, {fmt(current.diversion,1)}% diversion rate</span>
    <div className="district-grid">
      <Collection current={current} prior={prior} dates={dates} month={month} lastYear={lastYear} year={year}/>
      <Diversion current={current} nyc={nyc} dates={dates} local={here}/>
      <WasteTrend key={place} trend={trend} period={period} setPeriod={setPeriod} here={here} averageLabel={averages[view]}/>
      <WasteTrend key={place+'-rate'} trend={trend} period={period} setPeriod={setPeriod} rate here={here}/>
    </div>
    <footer className="district-links noprint">
      <button className="btn" onClick={()=>{details.current.showModal();details.current.scrollTop=0}}><Table2 size={17}/>{districtDetailsLabel}</button>
      <button className="btn" onClick={()=>onPage('pickup')}><CalendarDays size={17}/>{learnTitles.pickup}</button>
      <button className="btn" onClick={()=>onPage('quiz')}><CircleHelp size={17}/>{learnTitles.quiz}</button>
    </footer>
    <dialog ref={details} className="learn-dialog noprint" aria-labelledby="district-details-title">
      <DistrictDetails title={borough ? d.borough : d.code} w={w} report={report} view={view}/>
    </dialog>
  </article>
}
