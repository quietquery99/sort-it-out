import { useEffect, useState } from 'react'
import { CheckCircle2, LoaderCircle, Printer } from 'lucide-react'

// A little receipt printer: "processing" → paper feeds out line by line → "complete".
// Adapted to plain React + CSS from a Tailwind/motion design. Animations live in styles.css (.rp-*).
const LABELS = {
  idle: 'Choose your district to print a receipt',
  processing: 'Crunching your district’s numbers',
  printing: 'Printing your receipt',
  complete: 'Receipt ready',
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Runs the printer from the start whenever `runKey` changes (e.g. a new district is picked).
export function usePrinterStage(runKey) {
  const start = () => runKey == null ? 'idle' : reducedMotion() ? 'complete' : 'processing'
  const [stage, setStage] = useState(start)
  const [lastKey, setLastKey] = useState(runKey)
  // Reset during render (not after) so the old receipt never flashes when switching districts.
  if (lastKey !== runKey) { setLastKey(runKey); setStage(start()) }
  useEffect(() => {
    if (runKey == null) { setStage('idle'); return }
    if (reducedMotion()) { setStage('complete'); return }
    setStage('processing')
    const t1 = setTimeout(() => setStage('printing'), 700)
    const t2 = setTimeout(() => setStage('complete'), 700 + 1750)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [runKey])
  return stage
}

export default function ReceiptPrinter({ stage, label = 'Receipt printer', children }) {
  return (
    <section className="rp" data-stage={stage} aria-label={label}>
      <div className="rp-machine">
        <div className="rp-screen">
          <span className="rp-icon" aria-hidden="true">
            {stage === 'complete' ? <CheckCircle2 size={18} className="rp-done" /> : stage === 'idle' ? <Printer size={18} /> : <LoaderCircle size={18} className="rp-spin" />}
          </span>
          <span role="status" aria-live="polite" key={stage} className="rp-status">{LABELS[stage]}</span>
        </div>
        <div className="rp-slot" aria-hidden="true" />
      </div>
      <div className="rp-output">
        {stage !== 'processing' && stage !== 'idle' && <div className="rp-shadow" aria-hidden="true" />}
        {stage !== 'idle' && <article className="rp-paper" aria-hidden={stage !== 'complete'}>{children}</article>}
      </div>
    </section>
  )
}
