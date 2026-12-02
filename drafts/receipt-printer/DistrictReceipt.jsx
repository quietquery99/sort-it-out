// The Learn page's District section, printing the numbers as a receipt.
// To restore: replace District() in src/components/Learn.jsx with this, and add
// import ReceiptPrinter, { usePrinterStage } from './ReceiptPrinter'

/* ---------------- Your district in three numbers (printed as a receipt) ---------------- */
function District() {
  const [id, setId] = useState(null)   // nothing prints until a district is chosen
  const d = DISTRICTS.find(x => x.id === id)
  const top = d ? d.complaints.indexOf(Math.max(...d.complaints)) : 0
  const stage = usePrinterStage(id)
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return (
    <>
      <select className="input" style={{ maxWidth: 420 }} value={id || ''} onChange={e => setId(e.target.value || null)} aria-label="Community district">
        <option value="" disabled>Choose your district…</option>
        {DISTRICTS.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <div className="district-receipt">
        <ReceiptPrinter key={id || 'idle'} stage={stage} label={d ? 'Waste receipt for ' + d.name : 'Receipt printer'}>
          {d && <>
          <p className="rc-center rc-title">SORTITOUT NYC</p>
          <p className="rc-center">DISTRICT WASTE RECEIPT</p>
          <p className="rc-center rc-small">{today}</p>
          <hr />
          <p className="rc-center"><b>{d.name.toUpperCase()}</b></p>
          <hr />
          <div className="rc-row"><span>Kept out of landfill</span><b>{d.diversion}%</b></div>
          <p className="rc-small">City goal: 75%. Still to go: {75 - d.diversion}%</p>
          <div className="rc-row"><span>Trash / household / wk</span><b>{d.refuse} lbs</b></div>
          <div className="rc-row"><span>Top 311 complaint</span><b>{d.complaints[top]}%</b></div>
          <p className="rc-small">{COMPLAINT_TYPES[top]}</p>
          <hr />
          <div className="rc-row rc-total"><span>TOTAL TO SORT</span><b>EVERYTHING</b></div>
          <hr />
          <p className="rc-center rc-small">*** PLACEHOLDER NUMBERS ***</p>
          <p className="rc-center">THANK YOU FOR SORTING!</p>
          <p className="rc-center rc-barcode" aria-hidden="true">||| || |||| | ||| || | ||||</p>
          </>}
        </ReceiptPrinter>
      </div>
      <p className="warn">Illustrative placeholder numbers. They’ll be replaced with DSNY and 311 data.</p>
    </>
  )
}

