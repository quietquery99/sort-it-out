import { diversionLabel, monthName, WASTE_SOURCE } from '../data/districts'
import profiles from '../data/boards.generated.json'
import coverage from '../data/coverage.generated.json'

const fmt = (n, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const delta = n => (Math.abs(n) < .05 ? '' : n > 0 ? '+' : '−') + fmt(Math.abs(n),1)
const month = ym => monthName(ym).slice(0,3) + ' ' + ym.slice(0,4)
const period = w => month(w.start) + ' – ' + month(w.month)
const data = 'https://data.cityofnewyork.us/d/'
const health = 'https://www.nyc.gov/site/doh/data/data-publications/profiles.page'
const equity = 'https://www.nyc.gov/site/dsny/resources/reports/waste-equity-law.page'
const sources = 'https://github.com/quietquery99/sort-it-out/blob/main/DATASETS.md'

function Figures({ kind, values }) {
  return <div className={'board-' + kind}>{values.map(([value,label,note]) =>
    <div key={label}><b>{value}</b>{label}{note && <small>{note}</small>}</div>)}</div>
}

function Bars({ rows, max, unit = '', digits = 0 }) {
  return <div className="board-bars">{rows.map(([label,n]) =>
    <div key={label}><span>{label}</span>
      <span aria-hidden="true" className="board-rail"><i style={{width:n / max * 100 + '%'}}/></span>
      <b>{fmt(n,digits)}{unit}</b>
    </div>)}</div>
}

function Population({ p }) {
  return <section className="board-rule">
    <h3>Community profile <span>{fmt(p.population)} residents in 2024</span></h3>
    <div className="board-pair">
      <div><h4>Age</h4><Bars max={100} digits={1} unit="%" rows={['Under 18','18–24','25–44','45–64','65 and over'].map((v,i)=>[v,p.age[i]])}/></div>
      <div><h4>Race and ethnicity</h4><Bars max={100} digits={1} unit="%" rows={['Asian & Pacific Islander','Black','Latino','White','Other or multiracial'].map((v,i)=>[v,p.race[i]])}/></div>
    </div>
    <p className="board-note board-income">
      <span>Below NYC poverty threshold (2018–22) <b>{p.poverty}%</b></span>
      <span>Rent burden (2019–23) <b>{p.rent}%</b></span>
    </p>
  </section>
}

function Health({ p }) {
  return <section className="board-rule">
    <h3>Health indicators <span>District compared with NYC</span></h3>
    <div className="board-pair board-health">
      {[['life','Life expectancy at birth','Years, 2013–22',100],
        ['asthma','Asthma emergency visits','Per 10,000 children ages 5–17, 2023',500]].map(([id,title,description,max]) =>
        <div key={id}><h4>{title}</h4><small>{description}</small>
          <Bars rows={[['District',p[id]],['NYC',profiles.city[id]]]} max={Math.max(max,p[id],profiles.city[id])} digits={1}/>
        </div>)}
    </div>
    <p className="board-note">These figures describe local health. They cannot establish the effects of waste facilities.</p>
  </section>
}

function Monthly({ rows }) {
  return <div className="board-pair board-months">{[0,6].map(start =>
    <table key={start} aria-label={'Collection from ' + monthName(rows[start].month)}>
      <thead><tr><th>Month</th><th>Tons</th><th>Diverted</th></tr></thead>
      <tbody>{rows.slice(start,start+6).map(r =>
        <tr key={r.month}><td>{month(r.month)}</td><td>{fmt(r.total)}</td><td>{diversionLabel(r)}</td></tr>)}</tbody>
    </table>)}</div>
}

function Permits({ p }) {
  return <p><b>{p.permits} transfer station permit{p.permits === 1 ? '' : 's'}</b> with listed capacity in September 2025. Permits do not show where the district’s waste went.</p>
}

export default function BoardReport({ district, author, w }) {
  const { code, borough, name } = district
  const p = profiles.districts[code], local = coverage[code]
  const header = page => <div className="board-head"><b>Sort It / Sanitation brief</b><strong>{code}　{page} of 2</strong><span>{period(w)}</span></div>
  const footer = links => <footer><div>{links}<a href={sources}>Data notes</a></div><span>Updated {WASTE_SOURCE.updated}</span></footer>
  return <article aria-label="Community board report">
    <section className="board-page">
      {header(1)}
      <div aria-live="polite">
        <h2>{name.replace(code+' ','')}</h2>
        <p className="board-sub">{borough} Community Board {Number(code.slice(2))}{author && ' / Prepared by '+author}</p>
      </div>
      <section>
        <h3>Past 12 months</h3>
        <Figures kind="metrics" values={[
          [fmt(w.current),'tons collected',w.change != null && delta(w.change)+'% year over year'],
          [w.annualRate == null ? '—' : fmt(w.annualRate,1)+'%','diversion rate',w.rateChange != null && delta(w.rateChange)+' percentage points'],
          [fmt(w.calls),'311 requests','assigned to DSNY']
        ]}/>
      </section>
      <section className="board-rule board-top">
        <h3>Top three 311 request categories</h3>
        <Bars rows={w.requests.slice(0,3)} max={w.requests[0][1]}/>
        <p className="board-note">One problem may prompt multiple requests. Reporting varies by neighborhood.</p>
      </section>
      <section className="board-ask">
        <h3>For the next board meeting</h3>
        <p><b>Ask DSNY</b> where “{w.requests[0][0]}” requests recurred and what crews did.</p>
        <p><b>Ask residents</b> which locations still need attention but rarely appear in 311 reports.</p>
      </section>
      <Population p={p}/>
      <p className="board-office"><b>Board office</b> {p.phone}　<b>City Council</b> {p.council.map((n,i) =>
        <span key={n}>{i > 0 && ', '}<a href={'https://council.nyc.gov/district-'+n+'/'}>{profiles.members[n]} (D{n})</a></span>)}</p>
      {footer(<><a href={data+'erm2-nwe9'}>NYC 311</a><a href={health}>NYC Health</a><a href={data+'ruf7-3wgc'}>Board contacts</a></>)}
    </section>
    <section className="board-page">
      {header(2)}
      <div><h2>Collection &amp; local services</h2>
        <p className="board-sub"><b>{monthName(w.month)}</b>　{fmt(w.total,1)} tons collected / {diversionLabel(w)} diverted</p></div>
      <Figures kind="streams" values={[[fmt(w.refuse,1),'Refuse'],[fmt(w.paper,1),'Paper'],[fmt(w.mgp,1),'Metal, glass & plastic'],[fmt(w.organics,1),'Organics']]}/>
      <section className="board-rule">
        <h3>DSNY monthly tonnage &amp; diversion rate</h3>
        <Monthly rows={w.history.slice(-12)}/>
        <p className="board-note">Diversion is the share collected for recycling or composting. Final recovery may be lower.</p>
      </section>
      <section className="board-rule">
        <h3>Local service listings</h3>
        <Figures kind="services" values={[
          [local['Smart bins'],'Smart bins'],[local.Compost-local['Smart bins'],'Compost drop-offs'],
          [local.Recycling,'Recycling'],[local['Donation or resale'],'Donation or resale'],
          [local.Repair,'Repair'],[local['Take-back'],'Take-back']
        ]}/>
        <p className="board-note">One site can offer several services. Zero means no matching listing in the directory.</p>
      </section>
      <Health p={p}/>
      <div className="board-permits"><Permits p={p}/></div>
      {footer(<><a href={data+'ebb7-mvp5'}>DSNY tonnage</a><a href="?map=all">Service map</a><a href={equity}>Waste Equity</a></>)}
    </section>
  </article>
}

export function BoardDetails({ district, w }) {
  return <>
    <form method="dialog"><h2 id="board-details-title">{district.code} details &amp; sources</h2><button className="btn">Close</button></form>
    <h3>All 311 requests for DSNY</h3>
    <p>{period(w)} / {fmt(w.calls)} requests in {district.name}</p>
    <table aria-label="All 311 categories">
      <thead><tr><th>Category</th><th>Requests</th><th>Share</th></tr></thead>
      <tbody>{w.requests.map(([name,n])=><tr key={name}><th scope="row">{name}</th><td>{fmt(n)}</td><td>{fmt(100*n/w.calls,1)}%</td></tr>)}</tbody>
      <tfoot><tr><th>Total</th><td>{fmt(w.calls)}</td><td>100%</td></tr></tfoot>
    </table>
    <p><a href={data+'erm2-nwe9'}>NYC 311</a> counts distinct service requests assigned to DSNY. Citywide, {fmt(WASTE_SOURCE.unassigned)} without a district match are excluded. Shares may not sum to 100% due to rounding.</p>
    <h3>Collection and services</h3>
    <p><a href={data+'ebb7-mvp5'}>DSNY monthly tonnage</a> compares the latest 12 months with the preceding 12. The estimated <a href="https://www.nyc.gov/assets/dsny/downloads/resources/reports/zero-waste-plan/zero-waste-report-2025.pdf#page=3">curbside and containerized diversion rate</a> divides paper, metal, glass, plastic and organics by total tons collected over the period. Figures are rounded for display.</p>
    <p>The <a href="?map=all">Sort It directory</a> uses collection areas to assign districts. Counts exclude duplicate and closed sites, programs without public sites, unmatched addresses, license-only services and reviewed contact-only leads.</p>
    <Permits p={profiles.districts[district.code]}/>
    <a href={equity}>DSNY Waste Equity 2025</a>
    <h3>Community and representation</h3>
    <p>Rent burden is the share of renter households spending at least 30% of their income on gross rent, including utilities.</p>
    <p><a href={health}>NYC Health 2026 Community Health Profiles</a> supplies district and city estimates. Age and race shares use a common 0–100% scale. Each health measure has its own units and reference period.</p>
    <p>Compiled {profiles.updated} from <a href={data+'ruf7-3wgc'}>board contacts</a>, <a href={data+'64uk-42ks'}>PLUTO residential lots</a> and the <a href="https://council.nyc.gov/districts/">City Council directory</a>. Districts overlap. Use a street address to find your <a href="https://www.nysenate.gov/find-my-senator">State Senator</a> or <a href="https://nyassembly.gov/mem/search/">Assembly member</a>.</p>
    <a href={sources}>All datasets and methods</a>
  </>
}
