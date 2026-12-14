import { useRef, useState } from 'react'
import { ChevronDown, ExternalLink, Megaphone, MapPin, X } from 'lucide-react'
import { COAT_DRIVE, COAT_DRIVE_SITES, coatDriveIsOn } from '../data/coatDrive'

const KEY = 'coat-drive-banner-closed'
const pretty = date => new Date(date + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

// Full announcement on Home and a compact link elsewhere while the coat drive is on (dates in data/coatDrive.js).
// It hides itself after the end date. Closing it hides it until the browser tab is closed.
export default function CoatDriveBanner({ onMap, compact }) {
  const dialog = useRef(null)
  const [closed, setClosed] = useState(() => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } })
  const [expanded, setExpanded] = useState(false)
  if (closed || !coatDriveIsOn()) return null
  const close = () => { setClosed(true); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } }
  const banner = (
    <aside className={'coat-banner' + (expanded || compact ? ' expanded' : '')} aria-label="Coat drive">
      {!compact && <button className="coat-short" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        Coat drive happening now! <ChevronDown size={16} aria-hidden="true" />
      </button>}
      <p>
        <b>Coat drive happening now!</b> Donate warm coats to the {COAT_DRIVE.name}, {pretty(COAT_DRIVE.start)} to {pretty(COAT_DRIVE.end)}.
      </p>
      <div className="coat-banner-actions">
        {COAT_DRIVE_SITES.length > 0 && <button className="btn" onClick={() => { dialog.current?.close(); onMap() }}><MapPin size={14} aria-hidden="true" />{COAT_DRIVE_SITES.length} Brooklyn drop-off sites</button>}
        <a className="btn" href={COAT_DRIVE.url} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Coat drive website</a>
      </div>
      <button className="coat-banner-x" onClick={compact ? () => dialog.current.close() : close} aria-label="Hide coat drive banner"><X size={16} /></button>
    </aside>
  )
  if (!compact) return banner
  return <>
    <button className="nav-action" title="Coat drive" aria-label="Coat drive" onClick={() => dialog.current.showModal()}><Megaphone size={18} /></button>
    <dialog ref={dialog} className="coat-dialog" aria-label="Coat drive">{banner}</dialog>
  </>
}
