import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { labels, makeRound } from '../lib/quiz'
import ShortGuides from './ShortGuides'

// A "select all" question is right only when every recyclable item, and nothing else, is chosen.
const allRight = (q, chosen) => q.options.every(o => o.ok === chosen.includes(o.name))

function MultiAnswer({ q, chosen }) {
  const count = q.options.filter(o => o.ok).length
  return <div role="status" className="vcard quiz-answer" style={{ '--c': 'var(--accent)' }}>
    <strong>{allRight(q, chosen) ? 'Correct!' : 'Not quite.'} {count} of {q.options.length} can be recycled.</strong>
    <ul className="quiz-reasons">{q.options.map(o => <li key={o.name} className={o.ok ? 'yes' : 'no'}>
      {o.ok ? <Check size={18} aria-hidden="true"/> : <X size={18} aria-hidden="true"/>}
      <p><b>{o.name}</b> · {o.ok ? 'Recyclable' : 'Not recyclable'}<br/>{o.why}</p>
    </li>)}</ul>
  </div>
}

export default function Quiz() {
  const [round, setRound] = useState(makeRound)
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [chosen, setChosen] = useState([])
  const [score, setScore] = useState(0)
  const [tips, setTips] = useState(false)
  const q = round[i]
  const multi = q?.type === 'multi'

  const choose = k => { if (pick) return; setTips(false); setPick(k); if (k === q.answer) setScore(s => s + 1) }
  const toggle = name => setChosen(c => c.includes(name) ? c.filter(n => n !== name) : [...c, name])
  const check = () => { setTips(false); setPick('checked'); if (allRight(q, chosen)) setScore(s => s + 1) }
  const next = () => { setPick(null); setChosen([]); setI(i + 1) }
  const again = () => { setRound(makeRound()); setI(0); setPick(null); setChosen([]); setScore(0) }

  return <div className={'quiz-layout' + (pick ? ' answered' : '')}>
    {!q ? (
      <div className="vcard" style={{ '--c': '#0E8F8F' }}>
        <b>You got {score} of {round.length}</b>
        <span className="muted">{score >= 5 ? 'Sorting pro!' : 'Look up anything you missed in the Disposal tab.'}</span>
        <button className="btn primary" onClick={again}>Play again</button>
      </div>
    ) : multi ? (
      <div className="vcard" style={{ '--c': '#0E8F8F' }}>
        <span className="muted small">Question {i + 1} of {round.length}</span>
        <b>{q.prompt}</b>
        <span className="muted small">Select all that apply. Count drop-offs and special programs, not just your recycling bin.</span>
        {pick && <span className="quiz-choice">Your choices · {chosen.join(', ') || 'none'}</span>}
        {q.options.map(o => {
          const on = chosen.includes(o.name)
          const state = pick ? (o.ok ? 'right' : on ? 'wrong' : '') : ''
          return <button key={o.name} disabled={!!pick} aria-pressed={on} className={'opt multi ' + state} onClick={() => toggle(o.name)}>
            <span className="opt-box" aria-hidden="true">{on && <Check size={15}/>}</span>{o.name}
          </button>
        })}
        {pick
          ? <button className="btn primary quiz-next" onClick={next}>Next</button>
          : <button className="btn primary quiz-next" disabled={!chosen.length} onClick={check}>Check answers</button>}
      </div>
    ) : (
      <div className="vcard" style={{ '--c': '#0E8F8F' }}>
        <span className="muted small">Question {i + 1} of {round.length}</span>
        <b>Which option is listed for “{q.item.name}”?</b>
        {pick && <span className="quiz-choice">Your choice · {labels[pick]}</span>}
        {q.options.map(k => {
          const state = pick ? (k === q.answer ? 'right' : k === pick ? 'wrong' : '') : ''
          return (
            <button key={k} disabled={!!pick} className={'opt ' + state} onClick={() => choose(k)}>
              {labels[k]}
            </button>
          )
        })}
        <button className="btn primary quiz-next" disabled={!pick} onClick={next}>Next</button>
      </div>
    )}
    <div className="quiz-side">
      {pick && <div className="quiz-switch">
        <button className="chip" aria-pressed={!tips} onClick={() => setTips(false)}>Why?</button>
        <button className="chip" aria-pressed={tips} onClick={() => setTips(true)}>Tips for you</button>
      </div>}
      {pick && !tips ? (multi ? <MultiAnswer q={q} chosen={chosen}/> :
            <div role="status" className="vcard quiz-answer" style={{ '--c': 'var(--accent)' }}>
              <strong>{pick === q.answer ? 'Correct!' : 'Not quite.'} {q.title}</strong>
              <p>{q.tip}</p>
              {q.condition && q.condition!==q.tip && <p>{q.condition}</p>}
              <a href={'?item='+encodeURIComponent(q.item.id)}>All options for {q.item.name}</a>
            </div>
      ) : <ShortGuides key={i + '-' + !!pick} question={pick && !multi ? q : null} index={i} />}
    </div>
  </div>
}
