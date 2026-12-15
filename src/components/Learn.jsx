import { lazy, Suspense } from 'react'
import Pickup from './Pickup'
import DistrictReport from './DistrictReport'
import { learnTitles } from '../data/terms'
import './learn.css'

const Quiz = lazy(()=>import('./Quiz'))

export default function Learn({ page = 'district', onPage }) {
  if (page === 'district') return <DistrictReport onPage={onPage} />
  if (page === 'pickup') return <section className="learn-dashboard">
    <header className="learn-heading">
      <h1 className="page-h">{learnTitles.pickup}</h1>
      <p className="muted">Find the regular DSNY collection days for your block in any of the five boroughs.</p>
    </header>
    <Pickup onPage={onPage} />
  </section>
  return (
    <section className="quiz-page">
      <header className="learn-heading">
      <h1 className="page-h">{learnTitles.quiz}</h1>
      <p className="muted">Six quick questions. Choose one listed option. Other routes may also apply.</p>
      </header>
      <Suspense fallback="Loading quiz…"><Quiz /></Suspense>
      <div className="learn-more">
        <div className="learn-links">
          <button className="btn" onClick={() => onPage('district')}>{learnTitles.district}</button>
          <button className="btn" onClick={() => onPage('pickup')}>{learnTitles.pickup}</button>
        </div>
      </div>
    </section>
  )
}
