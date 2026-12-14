import { useState } from 'react'
import { DISTRICTS, districtWaste, monthName, WASTE_SOURCE, AVERAGE_HISTORY } from '../data/districts'
import coverage from '../data/coverage.generated.json'

const fmt = n => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: n < 1000 ? 0 : 1 }).format(n).toLowerCase()

// Line chart of a district's monthly curbside tons, from w.history ({ month, total }, oldest first),
// with the NYC district average for the same months as a dashed line.
function WasteTrend({ history }) {
  const [hover, setHover] = useState(null)
  if (!history?.length) return null
  const W = 640, H = 220, L = 44, R = 12, T = 14, B = 28
  const avg = history.map(h => AVERAGE_HISTORY.find(a => a.month === h.month)?.total ?? null)
  const max = Math.max(...history.map(h => h.total), ...avg.filter(v => v != null))
  const step = 10 ** Math.floor(Math.log10(max)) / 2
  const top = Math.ceil(max * 1.05 / step) * step
  const x = i => L + (history.length === 1 ? 0 : i * (W - L - R) / (history.length - 1))
  const y = v => T + (1 - v / top) * (H - T - B)
  const ticks = [0, top / 2, top]
  const short = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
  const pts = history.map((h, i) => `${x(i)},${y(h.total)}`).join(' ')
  const avgPts = avg.map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(Boolean).join(' ')
  const h = hover != null ? history[hover] : null
  const label = (v, a) => a == null ? '' : v > a * 1.05 ? 'above average' : v < a * 0.95 ? 'below average' : 'about average'
  return (
    <figure className="trend">
      <figcaption>
        <b>Tons collected each month</b> <span className="muted small">{monthName(history[0].month)} to {monthName(history.at(-1).month)}</span>
        <span className="trend-key small"><i className="k-district" /> This district <i className="k-avg" /> NYC district average</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Monthly curbside waste: ${history.map((h, i) => `${monthName(h.month)} ${fmt(h.total)} tons${avg[i] != null ? `, NYC district average ${fmt(avg[i])}` : ''}`).join('; ')}`} onMouseLeave={() => setHover(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" />
            <text x={L - 8} y={y(t)} dy="0.35em" textAnchor="end">{fmt(t)}</text>
          </g>
        ))}
        {history.map((h, i) => <text key={h.month} x={x(i)} y={H - 8} textAnchor="middle">{short(h.month)}</text>)}
        {avgPts && <polyline points={avgPts} className="avg" />}
        <polyline points={pts} className="line" />
        {history.map((h, i) => (
          <g key={h.month} onMouseEnter={() => setHover(i)}>
            <rect x={x(i) - (W - L - R) / history.length / 2} y={T} width={(W - L - R) / history.length} height={H - T - B} fill="transparent" />
            <circle cx={x(i)} cy={y(h.total)} r={hover === i ? 5 : 3} className="dot" />
          </g>
        ))}
        {h && (
          <text x={Math.min(Math.max(x(hover), L + 130), W - R - 130)} y={y(h.total) - 12} textAnchor="middle" className="tip">{short(h.month)}: {fmt(h.total)} tons{avg[hover] != null ? `, ${label(h.total, avg[hover])} (${fmt(avg[hover])})` : ''}</text>
        )}
      </svg>
    </figure>
  )
}


const number = n => Math.round(n).toLocaleString('en-US')
const boroughs = [...new Set(DISTRICTS.map(d => d.borough))].sort()

function Bars({ rows }) {
  const max = Math.max(1,...rows.map(([,n]) => n))
  return rows.map(([name,n]) => <div key={name} className="report-line">
    <span>{name}</span><strong>{number(n)}</strong><i style={{width: n/max*100+'%'}}/>
  </div>)
}

export default function DistrictReport({ officials, children }) {
  const [d,set] = useState(() => DISTRICTS.find(x=>x.code === new URLSearchParams(location.search).get('district')) || DISTRICTS[0])
  const w = districtWaste(d), local = coverage[d.code]
  const range = monthName(w.start) + ' – ' + monthName(w.month)
  return <>
    <div className="bar2 noprint">
      <select className="minput" value={d.code} aria-label="Community district" onChange={e=>set(DISTRICTS.find(x=>x.code===e.target.value))}>
        {boroughs.map(b=><optgroup key={b} label={b}>{DISTRICTS.filter(x=>x.borough===b).map(x=>
          <option key={x.code} value={x.code}>{x.name}</option>)}</optgroup>)}
      </select>
      {children || <a className="btn" href={'?page=officials&district='+d.code}>Full district report</a>}
    </div>
    <article className="district-report">
      <header><div className="muted small">{d.borough} · {range}</div><h2>{d.name}</h2></header>
      <div className="big3">
        {[[number(w.current),'tons collected in 12 months'],[w.change == null ? '—' : (w.change>0?'+':'')+w.change.toFixed(1)+'%', 'change from the previous 12 months'],[w.diversion+'%', 'collected for recycling or compost in '+monthName(w.month)]].map(([v,k])=>
          <div className="vcard" key={k} style={{'--c':'var(--accent)'}}><strong>{v}</strong>{k}</div>)}
      </div>
      <div className="report-grid">
        <WasteTrend key={d.code} history={w.history.slice(-12)} />
        <section><h3>Collection in tons · {monthName(w.month)}</h3>
          <Bars rows={[['Trash',w.refuse],['Paper & cardboard',w.paper],['Metal, glass & plastic',w.mgp],['Organics',w.organics]]}/>
          <p className="small">{number(w.total)} tons in total · {number(w.lastYear)} in {monthName(w.history.at(-13).month)}.</p>
          <small>Collection weights do not measure final recycling outcomes.</small>
        </section>
        {officials && <>
          <section><h3>{number(w.calls)} DSNY service requests</h3>
            <p className="muted small">Top 311 topics · {range}. Reporting varies by neighborhood. {number(WASTE_SOURCE.unassigned)} citywide requests outside the 59 district codes are excluded.</p>
            <Bars rows={w.requests.slice(0,5)}/>
          </section>
          <section><h3>Local services on the map</h3>
            <p className="muted small">Locations can offer multiple services. License-only listings and ambiguous boundaries are excluded.</p>
            <Bars rows={Object.entries(local)} />
          </section>
        </>}
      </div>
      <details className="noprint"><summary>24 months of collection by stream (tons)</summary>
        <div style={{overflowX:'auto'}}><table><thead><tr>{['Month','Trash','Paper','Metal, glass & plastic','Organics','Total'].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{[...w.history].reverse().map(h=><tr key={h.month}>{['month','refuse','paper','mgp','organics','total'].map(k=><td style={{padding:'6px 12px'}} key={k}>{h[k]}</td>)}</tr>)}</tbody>
        </table></div>
      </details>
      <footer className="small">Updated {WASTE_SOURCE.updated} · <a href="https://data.cityofnewyork.us/d/ebb7-mvp5">DSNY monthly tonnage</a>
        {officials && <> · <a href="https://data.cityofnewyork.us/d/erm2-nwe9">311 service requests</a> · <a href="?map=all">Location directory</a> · <a href="https://www.nyc.gov/site/communityboards/find-your-community-board/find-your-community-board.page">Find your community board</a></>}
      </footer>
    </article>
  </>
}
