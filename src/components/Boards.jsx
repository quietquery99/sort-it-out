import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { DISTRICTS } from '../data/districts'
import DistrictReport from './DistrictReport'

// Officials page: pick a district, press Generate, and get a district report built from the
// synced data files (see DistrictReport.jsx). "Download PDF" opens the print dialog, where
// "Save as PDF" saves the report; the print styles hide everything but the report.
export default function Boards() {
  const [districtId, setDistrictId] = useState(DISTRICTS[0].id)
  const [reportId, setReportId] = useState(null)   // district of the last generated report
  const report = reportId && DISTRICTS.find(x => x.id === reportId)

  return (
    <section>
      <h1 className="page-h">For community boards &amp; officials</h1>
      <p className="muted" style={{ maxWidth: 680 }}>Choose a community district and press Generate. We build a district report from the latest city data, which you can download as a PDF.</p>

      <div className="bar2 noprint" style={{ marginTop: 14 }}>
        <select className="minput" value={districtId} onChange={e => setDistrictId(e.target.value)} aria-label="District">
          {DISTRICTS.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <button className="btn primary" onClick={() => setReportId(districtId)}><FileText size={16} aria-hidden="true" />Generate</button>
        {report && <button className="btn" onClick={() => window.print()} title="Opens the print dialog. Choose “Save as PDF”."><Download size={16} aria-hidden="true" />Download PDF</button>}
      </div>

      {report && <DistrictReport district={report} />}
    </section>
  )
}
