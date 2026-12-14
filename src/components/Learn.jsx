import { lazy, Suspense } from 'react'
import Pickup from './Pickup'
import DistrictReport from './DistrictReport'
import ShortGuides from './ShortGuides'

const Quiz = lazy(()=>import('./Quiz'))

const PAGES = {
  district: { title: 'Your district in numbers', intro: 'Explore curbside collection across New York City.' },
  pickup:   { title: 'Pick Up Times', intro: 'Find the regular DSNY collection days for your block in any of the five boroughs.' },
  quiz:     { title: 'How well do you know your trash?', intro: 'Six quick questions. Choose one listed option. Other routes may also apply.' },
  guides:   { title: 'Short Guides', intro: 'Short explainers on sorting, safety and reuse.' },
}

export default function Learn({ page = 'district', onPage }) {
  const p = PAGES[page] ? page : 'district'
  return (
    <section>
      <span className="muted small">Learn</span>
      <h1 className="page-h">{PAGES[p].title}</h1>
      <p className="muted">{PAGES[p].intro}</p>

      {p === 'district' && <DistrictReport />}
      {p === 'pickup' && <Pickup />}
      {p === 'quiz' && <div style={{ maxWidth: 560 }}><Suspense fallback="Loading quiz…"><Quiz /></Suspense></div>}
      {p === 'guides' && <ShortGuides />}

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
