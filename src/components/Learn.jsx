import { useState } from 'react'
import { ITEMS } from '../data/items'
import { STREAMS } from '../data/streams'
import { DISTRICTS, districtWaste, monthName, WASTE_SOURCE } from '../data/districts'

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
            <div className="vcard" style={{ '--c': '#23904F' }}><span className="num">{w.diversion}%</span><span>of it was recycled or composted. The city could reach 75%.</span></div>
            <div className="vcard" style={{ '--c': '#0E8F8F' }}>
              <b>Where it went</b>
              <span>{fmt(w.refuse)} tons trash</span>
              <span>{fmt(w.paper)} tons paper and cardboard</span>
              <span>{fmt(w.mgp)} tons metal, glass and plastic</span>
              <span>{fmt(w.organics)} tons food and yard waste</span>
            </div>
          </div>
          <p className="muted small">Source: {WASTE_SOURCE.label}, {monthName(w.month)}. Updated {WASTE_SOURCE.updated}.</p>
        </>
      ) : (
        <p className="warn">DSNY doesn’t report household collection for {d.name.replace(/^\S+ /, '').replace(/ \(.*\)$/, '')}. It’s mostly parkland.</p>
      )}
    </>
  )
}

const PAGES = {
  district: { title: 'Your district in numbers', intro: 'What’s going on with waste in your community district.' },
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
