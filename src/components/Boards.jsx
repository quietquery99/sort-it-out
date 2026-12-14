import { Download } from 'lucide-react'
import DistrictReport from './DistrictReport'

export default function Boards() {
  return <section>
    <h1 className="page-h">Community district reports</h1>
    <p className="muted">Compare collection trends, 311 requests and local services across all 59 NYC community districts.</p>
    <DistrictReport officials>
      <button className="btn primary" onClick={() => window.print()}><Download size={16} />Print or save PDF</button>
    </DistrictReport>
  </section>
}
