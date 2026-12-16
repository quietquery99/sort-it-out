import { lazy, Suspense, useState } from 'react'
import { CalendarPlus, Flag, Landmark, Mail, MapPinPlus } from 'lucide-react'

const SuggestForm = lazy(() => import('./SuggestForm'))
const options = [
  ['city', Landmark, 'Report to NYC311', 'Prepare a sanitation report'],
  ['place', MapPinPlus, 'Suggest a place', 'Add or correct a listing'],
  ['event', CalendarPlus, 'Suggest an event', 'Share an event or update'],
  ['bug', Flag, 'Website issue', 'Tell us what went wrong'],
  ['contact', Mail, 'Contact the team', 'Questions or partnerships'],
]

export default function Report({ home = false }) {
  const [type, setType] = useState(null)
  const Title = home ? 'h2' : 'h1'
  return <section className={home ? 'reports home-reports' : 'reports'} aria-label="Reports and suggestions">
    <Title className={home ? 'h2' : 'page-h'}>Reports &amp; suggestions</Title>
    <div className="report-options">
      {options.map(([id, Icon, name, note]) =>
        <button key={id} type="button" aria-haspopup="dialog" data-report={id} onClick={() => setType(id)}>
          <Icon size={19} aria-hidden="true" />
          <span><b>{name}</b><small>{note}</small></span>
        </button>)}
    </div>
    {type && <Suspense fallback={<p role="status">Loading…</p>}>
      <SuggestForm type={type} onClose={() => setType(null)} />
    </Suspense>}
  </section>
}
