import { districtWaste, diversionLabel, monthName, WASTE_SOURCE } from '../data/districts'
import profiles from '../data/boards.generated.json'
import coverage from '../data/coverage.generated.json'

const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
const pct = n => (n > 0 ? '+' : '') + fmt(n) + '%'
const profileURL = 'https://www.nyc.gov/site/doh/data/data-publications/profiles.page'
const data = 'https://data.cityofnewyork.us/d/'

function Bars({ rows, unit = '%' }) {
  const max = Math.max(1, ...rows.map(r => r[1]))
  return <div className="rep-bars">{rows.map(([label, v]) =>
    <div key={label} className="rep-bar"><span>{label}</span>
      <i style={{width:v / max * 100 + '%'}}/><b>{fmt(v)}{unit}</b>
    </div>)}</div>
}

function Figures({ values }) {
  return <div className={values.length === 6 ? 'rep-six' : values.length === 4 ? 'rep-four' : 't3row'}>
    {values.map(([v,label]) => <div key={label} className="t3"><b>{v}</b>{label}</div>)}
  </div>
}

export default function BoardReport({ district, author }) {
  const { code, borough, name } = district
  const w = districtWaste(district), p = profiles.districts[code], local = coverage[code]
  const period = monthName(w.start) + ' – ' + monthName(w.month)
  const board = borough + ' Community Board ' + Number(code.slice(2))
  const dated = new Date().toLocaleDateString('en-US', {dateStyle:'long', timeZone:'America/New_York'})
  const months = w.history.slice(-12)
  const header = page => <div className="board-head"><b>Sort It · Sanitation report</b><span>{code} / {period} · {page} of 2</span></div>
  return <article aria-label="Community board report">
    <section className="doc rep">
      {header(1)}
      <h2>{name}</h2>
      <p>Prepared for <b>{board}</b>{author && <> by {author}</>} · {dated}</p>
      <p className="board-summary">DSNY collected <b>{fmt(w.current)} tons</b> over 12 months{w.change != null && <> ({pct(w.change)} from the preceding year)</>}. NYC 311 recorded <b>{fmt(w.calls)} requests</b> for DSNY. The leading topic was <b>{w.requests[0][0]}</b> ({fmt(w.requests[0][1])}).</p>

      <h3>Representatives &amp; board office</h3>
      <p>Board office · {p.phone}<br/>City Council · {p.council.map((n,i) => <span key={n}>{i > 0 && ' · '}<a href={'https://council.nyc.gov/district-'+n+'/'}>{profiles.members[n]} (D{n})</a></span>)}</p>
      <p className="rep-note">Council districts shown have residential lots in this community district. Check a specific address for the <a href="https://www.nysenate.gov/find-my-senator">State Senate</a> and <a href="https://nyassembly.gov/mem/search/">State Assembly</a>.</p>
      <h3>Community profile <a className="rep-tag real" href={profileURL}>NYC Health · 2026 profiles</a></h3>
      <Figures values={[[fmt(p.population),'residents, 2024'],[p.poverty+'%','below NYC poverty line, 2018–22'],[p.rent+'%','renter households paying ≥30% of income in rent, 2019–23']]}/>
      <div className="rep-two">
        <div><h4>Race and ethnicity · 2024</h4><Bars rows={['Asian & Pacific Islander','Black','Latino','White','Other or multiracial'].map((v,i)=>[v,p.race[i]])}/></div>
        <div><h4>Age · 2024</h4><Bars rows={['Under 18','18–24','25–44','45–64','65 and over'].map((v,i)=>[v,p.age[i]])}/></div>
      </div>
      <h4>Health</h4>
      <ul className="rep-list">
        <li>Life expectancy at birth, 2013–22<b>{p.life} years</b></li>
        <li>Asthma emergency visits per 10,000 children aged 5–17, 2023<b>{p.asthma}</b></li>
      </ul>
      <p className="rep-note">Health indicators describe local conditions. They cannot establish the effects of waste facilities.</p>
      <footer>Sources · <a href={data+'ruf7-3wgc'}>NYC Community Boards</a> · <a href={data+'64uk-42ks'}>PLUTO residential lots</a> · <a href="https://council.nyc.gov/districts/">NYC Council</a> · <a href={profileURL}>Community Health Profiles</a><br/>Compiled {profiles.updated}. Estimates may round to more or less than 100%.</footer>
    </section>
    <section className="doc rep">
      {header(2)}
      <h3>DSNY monthly tonnage <a className="rep-tag real" href={data+'ebb7-mvp5'}>DSNY · {monthName(w.month)}</a></h3>
      <Figures values={[[fmt(w.refuse),'tons of refuse'],[fmt(w.paper),'tons of paper'],[fmt(w.mgp),'tons of metal, glass & plastic'],[fmt(w.organics),'tons of organics']]}/>
      <div className="board-totals">
        <span>Total collected <b>{fmt(w.total)} tons</b></span>
        <span>Waste diversion rate <b>{diversionLabel(w)}</b></span>
      </div>
      <div className="board-months">
        {months.map(m => <div key={m.month} aria-label={monthName(m.month)}>
          <span>{monthName(m.month).slice(0,3)}</span>
          <b title="Tons collected">{fmt(Math.round(m.total))}</b>
          <span title="Waste diversion rate">{diversionLabel(m)}</span>
        </div>)}
      </div>
      <p className="rep-note">Monthly tons (rounded) and <a href="https://www.nyc.gov/assets/dsny/downloads/resources/reports/zero-waste-plan/zero-waste-report-2025.pdf">diversion rate</a> · Share collected for recycling or composting. Final recovery may differ.</p>
      <h3>Composting and drop-off <a className="rep-tag real" href="?map=all">Sort It directory</a></h3>
      <Figures values={[
        [local['Smart bins'],'smart compost bins'],[local.Compost-local['Smart bins'],'community drop-offs'],
        [local.Recycling,'recycling locations'],[local['Donation or resale'],'donation or resale'],
        [local.Repair,'repair'],[local['Take-back'],'take-back']
      ]}/>
      <p className="rep-note">Locations may offer several services. Counts exclude license-only listings, closed sites, programs and locations without a district match.</p>
      <h3>Top 10 sanitation requests <a className="rep-tag real" href={data+'erm2-nwe9'}>311 · {fmt(w.calls)} total</a></h3>
      <Bars rows={w.requests.slice(0,10)} unit=""/>
      <p>Reporting rates vary. Citywide, {fmt(WASTE_SOURCE.unassigned)} requests without a matching community district are excluded.</p>
      <h3>Waste transfer permits <a className="rep-tag real" href="https://www.nyc.gov/site/dsny/resources/reports/waste-equity-law.page">DSNY · Waste Equity 2025</a></h3>
      <p>DSNY listed <b>{p.permits} transfer station permit{p.permits===1?'':'s'}</b> with capacity in this district in September 2025. The permit list does not establish where this district’s waste went or how far it traveled.</p>
      <p className="board-summary"><b>For board discussion</b> · Ask DSNY where “{w.requests[0][0]}” requests recur and which locations warrant follow-up before the next meeting.</p>
      <footer>Sources · DSNY Monthly Tonnage and 311 Service Requests, {period} · Data updated {WASTE_SOURCE.updated} · Sort It location directory · DSNY CY2025 Waste Equity report</footer>
    </section>
  </article>
}
