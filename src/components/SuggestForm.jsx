import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import DataSources from './DataSources'
import SanitationDraft from './SanitationDraft'

const titles = {
  city: 'Report a sanitation issue', place: 'Suggest a place', event: 'Suggest an event',
  bug: 'Report a website issue', contact: 'Contact the team',
}

function TeamForm({ type, listing, onClose }) {
  const event = type === 'event', place = type === 'place', bug = type === 'bug'
  const [correction, setCorrection] = useState(!!listing)
  const [state, setState] = useState('')
  const [error, setError] = useState('')
  const [ticket, setTicket] = useState('')
  const busy = state === 'sending'
  const kind = event ? (correction ? 'Event correction' : 'New event') :
    place ? (correction ? 'Place correction' : 'New drop-off location') : bug ? 'Website issue' : 'Contact the team'

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), kind }
    if (listing) Object.assign(body, { ref: listing.id, name: listing.name, address: listing.address, day: listing.day, time: listing.start })
    setState('sending')
    setError('')
    try {
      const res = await fetch('/api/submissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok || !data.stored) {
        setState('')
        setError(data.error || 'We could not confirm receipt. Please try again.')
        return
      }
      setTicket(data.ticket)
      setState('saved')
    } catch {
      setState('')
      setError('We could not confirm receipt. Check your connection and try again.')
    }
  }

  if (state === 'saved') return <div className="body">
    <div role="status"><CheckCircle2 size={24} color="var(--accent)" />
      <h3>Thank you. Sort It received your message.</h3>
      {ticket && <p>Keep this reference for follow-up · <b>{ticket}</b></p>}
      {(event || place) && <p>Our team reviews suggestions before updating the {event ? 'calendar' : 'map'}.</p>}
    </div>
    <div><button className="btn primary" onClick={onClose}>Done</button></div>
  </div>

  return <form className="body" onSubmit={submit}>
    <p className="muted small">Your message and optional email go to the Sort It team’s private inbox.{(event || place) && ' Changes are reviewed before publication.'}</p>
    {(place || event) && !listing && <label className="field">What would you like to do?
      <select className="input" value={correction ? 'fix' : 'add'} onChange={e => setCorrection(e.target.value === 'fix')}>
        <option value="add">{place ? 'Suggest a new place' : 'Suggest a new event'}</option>
        <option value="fix">{place ? 'Correct an existing place' : 'Report a change or cancellation'}</option>
      </select>
    </label>}
    {listing ? <div className="report-context">
      <b>{listing.name}</b>
      {listing.address && <span>{listing.address}</span>}
      {listing.day && <span>{listing.day}{listing.start && ' · ' + listing.start + ' NYC'}</span>}
    </div> : bug ? <label className="field">Where did it happen?
      <select className="input" name="name">{['Home','Disposal','Map','Events','Officials','Learn','Sorty','Other'].map(x => <option key={x}>{x}</option>)}</select>
    </label> : <label className="field">{place ? 'Place name' : event ? 'Event name' : 'Subject'}
      <input className="input" name="name" required maxLength={300} />
    </label>}
    {!listing && (place || event) && <label className="field">{correction ? 'Listed location (optional)' : 'Address or online location'}
      <input className="input" name="address" maxLength={400} required={!correction} />
    </label>}
    {event && !listing && <div className="two">
      <label className="field">{correction ? 'Listed date (optional)' : 'Event date'}
        <input type="date" className="input" name="day" required={!correction}/>
      </label>
      <label className="field">{correction ? 'Listed time' : 'Start time'} · NYC (optional)
        <input type="time" className="input" name="time"/>
      </label>
    </div>}
    <label className="field">{correction ? 'What changed?' : bug ? 'What went wrong?' : place ? 'Services, items accepted and hours' : event ? 'Event details' : 'Message'}
      <textarea className="input" name="details" rows={3} required maxLength={1000} placeholder={correction ? (event ? 'Describe the change or cancellation.' : 'Describe the correction or closure.') : bug ? 'What did you try and what happened?' : ''}/>
    </label>
    {(event || place) && <label className="field">Source link (optional)
      <input type="url" className="input" name="source" maxLength={500} placeholder="https://" />
    </label>}
    <label className="field">Email (optional, for a reply)
      <input className="input" type="email" name="email" maxLength={254} autoComplete="email" />
    </label>
    <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
    {error && <p role="alert">{error}</p>}
    <div className="actions"><button className="btn primary" disabled={busy}>{busy ? 'Sending…' : event || place ? 'Send for review' : 'Send message'}</button></div>
  </form>
}

export default function SuggestForm({ type, listing, onClose }) {
  const dialog = useRef(null)
  const heading = listing ? (type === 'place' ? 'Report a place issue' : 'Report an event issue') : titles[type]
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog className="sheet report-dialog" role="dialog" aria-label={heading} ref={dialog} onCancel={onClose}>
    <div className="fhead">
      <h2>{heading}</h2>
      <DataSources page={({ city: 'report', place: 'suggest', event: 'eventSuggestion' })[type] || 'feedback'} compact />
      <button type="button" className="xbtn" onClick={onClose} aria-label="Close"><X size={18}/></button>
    </div>
    {type === 'city' ? <SanitationDraft /> : <TeamForm type={type} listing={listing} onClose={onClose} />}
  </dialog>
}
