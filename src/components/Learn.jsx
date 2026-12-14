import { lazy, Suspense } from 'react'
import Pickup from './Pickup'
import DistrictReport from './DistrictReport'
import './learn.css'

const Quiz = lazy(()=>import('./Quiz'))

export default function Learn({ page = 'district', onPage }) {
  if (page === 'district') return <DistrictReport onPage={onPage} />
  if (page === 'pickup') return <section className="learn-dashboard">
    <header className="learn-heading">
      <h1 className="page-h">Pick Up Times</h1>
      <p className="muted">Find the regular DSNY collection days for your block in any of the five boroughs.</p>
    </header>
    <Pickup onPage={onPage} />
  </section>
  return (
    <section>
      <span className="muted small">Learn</span>
      <h1 className="page-h">How well do you know your trash?</h1>
      <p className="muted">Six quick questions. Choose one listed option. Other routes may also apply.</p>
      <Suspense fallback="Loading quiz…"><Quiz /></Suspense>
      <div className="learn-more">
        <span className="muted small">More in Learn</span>
        <div className="learn-links">
          <button className="btn" onClick={() => onPage('district')}>Your district in numbers</button>
          <button className="btn" onClick={() => onPage('pickup')}>Pick Up Times</button>
        </div>
      </div>
    </section>
  )
}
