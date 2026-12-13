import { useState } from 'react'
import Pickup from './Pickup'
import { ITEMS } from '../data/items'
import { STREAMS } from '../data/streams'
import { districts } from '../data/zones'
import { districtWaste, monthName, WASTE_SOURCE, AVERAGE_HISTORY } from '../data/districts'

/* ---------------- Quick Disposal Check (the game) ---------------- */
const MAIN = ['org', 'mgp', 'pap', 'ecy', 'don', 'safe']
const SKIP = new Set(['fridge', 'ac', 'smallapp', 'bike', 'sharps'])   // answers that need more than one bin
const POOL = ITEMS.filter(i => MAIN.includes(i.stream) && !SKIP.has(i.id))
const shuffle = a => [...a].sort(() => Math.random() - 0.5)
const makeRound = () => shuffle(POOL).slice(0, 6).map(item => ({
  item,
  options: shuffle([item.stream, ...shuffle(MAIN.filter(k => k !== item.stream)).slice(0, 3)]),
}))

function Quiz() {
  const [round, setRound] = useState(makeRound)
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const q = round[i]

  const choose = k => { if (pick) return; setPick(k); if (k === q.item.stream) setScore(s => s + 1) }
  const again = () => { setRound(makeRound()); setI(0); setPick(null); setScore(0) }

  if (i >= round.length) return (
    <div className="vcard" style={{ '--c': '#0E8F8F' }}>
      <b style={{ fontSize: 24 }}>You got {score} of {round.length}</b>
      <span className="muted">{score >= 5 ? 'Sorting pro!' : 'Look up anything you missed in the Disposal tab.'}</span>
      <button className="btn primary" onClick={again}>Play again</button>
    </div>
  )

  return (
    <div className="vcard" style={{ '--c': '#0E8F8F' }}>
      <span className="muted small">Question {i + 1} of {round.length}</span>
      <b style={{ fontSize: 22 }}>Where does “{q.item.name}” go?</b>
      {q.options.map(k => {
        const state = pick ? (k === q.item.stream ? 'right' : k === pick ? 'wrong' : '') : ''
        return (
          <button key={k} className={'opt ' + state} onClick={() => choose(k)}>
            <span className="cdot" style={{ background: STREAMS[k].color }} />{STREAMS[k].name}
          </button>
        )
      })}
      {pick && (
        <>
          <p className="impact" style={{ margin: 0, '--c': STREAMS[q.item.stream].color }}>
            <b>{pick === q.item.stream ? 'Correct! ' : 'Not quite. '}</b>{q.item.steps[0]} {q.item.impact}
          </p>
          <button className="btn primary" onClick={() => { setPick(null); setI(i + 1) }}>Next</button>
        </>
      )}
    </div>
  )
}

/* ---------------- Short guides ---------------- */
const GUIDES = [
  ['Brown bin basics', 'All food scraps go in: fruit, vegetables, meat, bones, dairy, coffee grounds. So do food-soiled paper like pizza boxes and napkins, and yard waste. Keep plastic bags out. Use a lidded bin to keep pests away.'],
  ['Why batteries start fires', 'Lithium-ion batteries (e-bikes, power banks, laptops, vapes) can spark when crushed in a garbage truck. Never put them in trash or recycling. Tape the terminals and bring them to a SAFE event or a store take-back.'],
  ['Blue and green bins', 'Blue is for metal, glass and plastic. Green is for paper and cardboard. Rinse containers, keep paper dry, and put everything in loose, not in bags.'],
  ['Reuse before you recycle', 'Furniture, clothes, books and working appliances can have a second life. Donate or repair first. It saves more resources than recycling does.'],
]

/* ---------------- Your district in numbers ---------------- */
// 7854.9 -> '7.9k', 140.3 -> '140'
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

const DISTRICTS = Object.entries(districts).map(([code, d]) => ({ id: code, code, name: d.label }))
function District() {
  const [id, setId] = useState(DISTRICTS[0].id)
  const d = DISTRICTS.find(x => x.id === id)
  const w = districtWaste(d)
  return (
    <>
      <select className="input" style={{ maxWidth: 420 }} value={id} onChange={e => setId(e.target.value)} aria-label="Community district">
        {DISTRICTS.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      {w ? (
        <>
          <div className="big3">
            <div className="vcard" style={{ '--c': '#7A4A27' }}><span className="num">{fmt(w.total)} tons</span><span>of waste collected at the curb in {monthName(w.month)}.</span></div>
            <div className="vcard" style={{ '--c': '#23904F' }}><span className="num">{w.diversion}%</span><span>was collected for recycling or composting.</span></div>
            <div className="vcard" style={{ '--c': '#0E8F8F' }}>
              <b>Where it went</b>
              <span>{fmt(w.refuse)} tons trash</span>
              <span>{fmt(w.paper)} tons paper and cardboard</span>
              <span>{fmt(w.mgp)} tons metal, glass and plastic</span>
              <span>{fmt(w.organics)} tons food and yard waste</span>
            </div>
          </div>
          <WasteTrend history={w.history} />
          <p className="muted small">Source: {WASTE_SOURCE.label}, {monthName(w.month)}. Updated {WASTE_SOURCE.updated}.</p>
        </>
      ) : (
        <p className="warn">DSNY doesn’t report household collection for {d.name.replace(/^\S+ /, '').replace(/ \(.*\)$/, '')}. It’s mostly parkland.</p>
      )}
    </>
  )
}

const PAGES = {
  district: { title: 'Your district in numbers', intro: 'Check out how much waste your community produces every month.' },
  pickup:   { title: 'Pick Up Times', intro: 'Find the regular DSNY collection days for your block in any of the five boroughs.' },
  quiz:     { title: 'How well do you know your trash?', intro: 'Six quick questions. Pick the right bin for each item.' },
  guides:   { title: 'Guides', intro: 'Short explainers on sorting, safety and reuse.' },
}

export default function Learn({ page = 'district', onPage }) {
  const p = PAGES[page] ? page : 'district'
  return (
    <section>
      <span className="muted small">Learn</span>
      <h1 className="page-h">{PAGES[p].title}</h1>
      <p className="muted">{PAGES[p].intro}</p>

      {p === 'district' && <District />}
      {p === 'pickup' && <Pickup />}
      {p === 'quiz' && <div style={{ maxWidth: 560 }}><Quiz /></div>}
      {p === 'guides' && (
        <div className="guides">
          {GUIDES.map(([title, body]) => (
            <details key={title}><summary>{title}</summary><p>{body}</p></details>
          ))}
        </div>
      )}

      {onPage && (
        <div className="learn-more">
          <span className="muted small">More in Learn</span>
          <div className="learn-links">
            {Object.entries(PAGES).filter(([id]) => id !== p).map(([id, x]) => (
              <button key={id} className="btn" onClick={() => onPage(id)}>{x.title}</button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
