import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { makeRound } from '../lib/quiz'
import ShortGuides from './ShortGuides'

// Every question is "select all": right only when every correct option, and nothing else, is chosen.
const allRight = (q, chosen) => q.options.every(o => o.ok === chosen.includes(o.name))

function Answer({ q, chosen }) {
  const count = q.options.filter(o => o.ok).length
  const summary = q.item
    ? count + ' of ' + q.options.length + (count === 1 ? ' option works' : ' options work') + ' for ' + q.item.name + '.'
    : count + ' of ' + q.options.length + ' can be recycled.'
  return <div role="status" className="vcard quiz-answer" style={{ '--c': 'var(--accent)' }}>
    <strong>{allRight(q, chosen) ? 'Correct!' : 'Not quite.'} {summary}</strong>
    <ul className="quiz-reasons">{q.options.map(o => <li key={o.name} className={o.ok ? 'yes' : 'no'}>
      {o.ok ? <Check size={18} aria-hidden="true"/> : <X size={18} aria-hidden="true"/>}
      <p><b>{o.name}</b> · {q.item ? (o.ok ? 'Yes' : 'No') : (o.ok ? 'Recyclable' : 'Not recyclable')}<br/>{o.why}</p>
    </li>)}</ul>
    {q.item && <a href={'?item='+encodeURIComponent(q.item.id)}>All options for {q.item.name}</a>}
  </div>
}

export default function Quiz() {
  const [round, setRound] = useState(makeRound)
  const [i, setI] = useState(0)
  const [checked, setChecked] = useState(false)
  const [chosen, setChosen] = useState([])
  const [score, setScore] = useState(0)
  const [tips, setTips] = useState(false)
  const q = round[i]

  const toggle = name => setChosen(c => c.includes(name) ? c.filter(n => n !== name) : [...c, name])
  const check = () => { setTips(false); setChecked(true); if (allRight(q, chosen)) setScore(s => s + 1) }
  const next = () => { setChecked(false); setChosen([]); setI(i + 1) }
  const again = () => { setRound(makeRound()); setI(0); setChecked(false); setChosen([]); setScore(0) }

  return <div className={'quiz-layout' + (checked ? ' answered' : '')}>
    {!q ? (
      <div className="vcard" style={{ '--c': '#0E8F8F' }}>
        <b>You got {score} of {round.length}</b>
        <span className="muted">{score >= 5 ? 'Sorting pro!' : 'Look up anything you missed in the Disposal tab.'}</span>
        <button className="btn primary" onClick={again}>Play again</button>
      </div>
    ) : (
      <div className="vcard" style={{ '--c': '#0E8F8F' }}>
        <span className="muted small">Question {i + 1} of {round.length}</span>
        <b>{q.prompt}</b>
        <span className="muted small">{q.hint}</span>
        {checked && <span className="quiz-choice">Your choices · {chosen.join(', ') || 'none'}</span>}
        {q.options.map(o => {
          const on = chosen.includes(o.name)
          const state = checked ? (o.ok ? 'right' : on ? 'wrong' : '') : ''
          return <button key={o.name} disabled={checked} aria-pressed={on} className={'opt multi ' + state} onClick={() => toggle(o.name)}>
            <span className="opt-box" aria-hidden="true">{on && <Check size={15}/>}</span>{o.name}
          </button>
        })}
        {checked
          ? <button className="btn primary quiz-next" onClick={next}>Next</button>
          : <button className="btn primary quiz-next" disabled={!chosen.length} onClick={check}>Check answers</button>}
      </div>
    )}
    <div className="quiz-side">
      {checked && <div className="quiz-switch">
        <button className="chip" aria-pressed={!tips} onClick={() => setTips(false)}>Why?</button>
        <button className="chip" aria-pressed={tips} onClick={() => setTips(true)}>Tips for you</button>
      </div>}
      {checked && !tips ? <Answer q={q} chosen={chosen}/>
        : <ShortGuides key={i + '-' + checked} question={checked && q.item ? q : null} index={i} />}
    </div>
  </div>
}
