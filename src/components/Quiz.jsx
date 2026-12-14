import { useState } from 'react'
import { labels, makeRound } from '../lib/quiz'
import ShortGuides from './ShortGuides'

export default function Quiz() {
  const [round, setRound] = useState(makeRound)
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const [tips, setTips] = useState(false)
  const q = round[i]

  const choose = k => { if (pick) return; setTips(false); setPick(k); if (k === q.answer) setScore(s => s + 1) }
  const again = () => { setRound(makeRound()); setI(0); setPick(null); setScore(0) }

  return <div className={'quiz-layout' + (pick ? ' answered' : '')}>
    {!q ? (
      <div className="vcard" style={{ '--c': '#0E8F8F' }}>
        <b>You got {score} of {round.length}</b>
        <span className="muted">{score >= 5 ? 'Sorting pro!' : 'Look up anything you missed in the Disposal tab.'}</span>
        <button className="btn primary" onClick={again}>Play again</button>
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
        <button className="btn primary quiz-next" disabled={!pick} onClick={() => { setPick(null); setI(i + 1) }}>Next</button>
      </div>
    )}
    <div className="quiz-side">
      {pick && <div className="quiz-switch">
        <button className="chip" aria-pressed={!tips} onClick={() => setTips(false)}>Why?</button>
        <button className="chip" aria-pressed={tips} onClick={() => setTips(true)}>Tips for you</button>
      </div>}
      {pick && !tips ? (
            <div role="status" className="vcard quiz-answer" style={{ '--c': 'var(--accent)' }}>
              <strong>{pick === q.answer ? 'Correct!' : 'Not quite.'} {q.title}</strong>
              <p>{q.tip}</p>
              {q.condition && q.condition!==q.tip && <p>{q.condition}</p>}
              <a href={'?item='+encodeURIComponent(q.item.id)}>All options for {q.item.name}</a>
            </div>
      ) : <ShortGuides key={i + '-' + !!pick} question={pick ? q : null} index={i} />}
    </div>
  </div>
}
