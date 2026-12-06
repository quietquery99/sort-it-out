import { districtWaste, monthName, WASTE_SOURCE } from '../data/districts'
import generatedSites from '../data/sites.generated.json'

// District report MOCK-UP for the Officials page.
//
// Real data (from files already in the repo):
//   - DSNY tonnage by stream and the 6-month change (waste.generated.json)
//   - Orange smart compost bins and food scrap drop-off sites (sites.generated.json, NYC Open Data)
//
// Everything in SAMPLE is a placeholder that shows the layout. It is the same for every district
// and is labeled "Sample" on the page. Replace each block with a real source before sharing.
const SAMPLE = {
  officials: [
    ['City Council Member', 'Council Member name', 'Council District ##'],
    ['State Senator', 'Senator name', 'Senate District ##'],
    ['State Assembly Member', 'Assembly Member name', 'Assembly District ##'],
  ],
  census: {
    population: 150000,
    vacancy: 6.2,             // % of housing units vacant
    income: 72000,            // median household income, $
    race: [['Hispanic or Latino', 30], ['White', 28], ['Black', 22], ['Asian', 14], ['Other / two or more', 6]],
    age: [['Under 18', 21], ['18–34', 29], ['35–64', 36], ['65 and over', 14]],
    health: [['Adults with asthma', '9%'], ['Adults with no health insurance', '11%'], ['Life expectancy', '81 years']],
  },
  complaints: [
    ['Dirty condition', 1240], ['Missed collection', 860], ['Illegal dumping', 610], ['Overflowing litter basket', 540],
    ['Derelict vehicle', 410], ['Graffiti', 380], ['Rodent', 350], ['Sanitation condition', 290],
    ['Commercial disposal complaint', 170], ['Recycling enforcement', 120],
  ],
  travelMiles: 25,          // average miles from curb to final disposal
  transferStations: 3,
}

const fmt = n => n.toLocaleString('en-US')
const Sample = ({ source }) => <span className="rep-tag" title={`Sample data. Source to connect: ${source}`}>Sample · {source}</span>
const Real = ({ source }) => <span className="rep-tag real">{source}</span>

function Bars({ rows, unit = '%' }) {
  const max = Math.max(...rows.map(r => r[1]))
  return (
    <div className="rep-bars">
      {rows.map(([label, v]) => (
        <div key={label} className="rep-bar">
          <span>{label}</span>
          <i style={{ width: `${(v / max) * 100}%` }} />
          <b>{fmt(v)}{unit}</b>
        </div>
      ))}
    </div>
  )
}

export default function DistrictReport({ district }) {
  const w = districtWaste(district)
  const cdLabel = `CD ${Number(district.code.slice(2))}`
  const compost = generatedSites.filter(s => s.layer === 'compost' && s.borough === district.borough && s.cd === cdLabel)
  const smartBins = compost.filter(s => /access bins/i.test(s.accepts)).length
  const dropoffs = compost.filter(s => !/access bins/i.test(s.accepts))
  const scheduled = dropoffs.filter(s => s.schedule).length

  // Change over the last six months: latest month vs. the month six months before it.
  const hist = w?.history ?? []
  const now = hist.at(-1), then = hist.at(-7)
  const change = now && then ? Math.round((now.total - then.total) / then.total * 1000) / 10 : null
  const c = SAMPLE.census

  return (
    <article className="doc rep">
      <span className="badge">Mock-up: sections marked “Sample” use placeholder figures</span>
      <h2 style={{ marginTop: 14 }}>{district.name}</h2>
      <p style={{ margin: '2px 0 0', color: '#555' }}>Community District report · {district.borough}</p>

      <h3>Representatives <Sample source="NYC Council, NYS Senate & Assembly district maps" /></h3>
      <div className="t3row">
        {SAMPLE.officials.map(([role, name, dist]) => (
          <div key={role} className="t3"><span>{role}</span><b className="rep-name">{name}</b>{dist}</div>
        ))}
      </div>

      <h3>Community profile <Sample source="2020 Census, ACS 5-year, DOHMH Community Health Profiles" /></h3>
      <div className="t3row">
        <div className="t3"><b>{fmt(c.population)}</b>residents</div>
        <div className="t3"><b>${fmt(c.income)}</b>median household income</div>
        <div className="t3"><b>{c.vacancy}%</b>of housing units vacant</div>
      </div>
      <div className="rep-two">
        <div><h4>Race and ethnicity</h4><Bars rows={c.race} /></div>
        <div><h4>Age</h4><Bars rows={c.age} /></div>
      </div>
      <h4>Health</h4>
      <ul className="rep-list">{c.health.map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}</ul>

      <h3>Waste collected <Real source={WASTE_SOURCE.label} /></h3>
      {w ? (
        <>
          <p className="rep-note">Tons collected at the curb in {monthName(w.month)}.</p>
          <div className="rep-four">
            <div className="t3"><b>{fmt(w.refuse)}</b>refuse</div>
            <div className="t3"><b>{fmt(w.paper)}</b>paper</div>
            <div className="t3"><b>{fmt(w.mgp)}</b>metal, glass &amp; plastic</div>
            <div className="t3"><b>{fmt(w.organics)}</b>organics</div>
          </div>
          {change != null && (
            <p className="rep-change">
              <b className={change > 0 ? 'up' : 'down'}>{change > 0 ? '▲' : '▼'} {Math.abs(change)}%</b>{' '}
              total waste in the last six months ({fmt(then.total)} tons in {monthName(then.month)} → {fmt(now.total)} tons in {monthName(now.month)}). {w.diversion}% was recycled or composted in {monthName(w.month)}.
            </p>
          )}
        </>
      ) : <p className="rep-note">DSNY doesn’t report household collection for this area.</p>}

      <h3>Composting and drop-off <Real source="NYC Open Data · Food Scrap Drop-off Locations" /></h3>
      <div className="t3row">
        <div className="t3"><b>{smartBins}</b>orange smart compost bins</div>
        <div className="t3"><b>{dropoffs.length}</b>food scrap drop-off sites</div>
        <div className="t3"><b>{scheduled}</b>drop-off sites with weekly hours on our Events calendar</div>
      </div>

      <h3>Top 10 sanitation 311 complaints, last 12 months <Sample source="NYC Open Data · 311 Service Requests" /></h3>
      <Bars rows={SAMPLE.complaints} unit="" />

      <h3>Where the waste goes <Sample source="DSNY waste export contracts, transfer station permits" /></h3>
      <div className="t3row">
        <div className="t3"><b>{SAMPLE.travelMiles} mi</b>average distance from curb to final disposal</div>
        <div className="t3"><b>{SAMPLE.transferStations}</b>waste transfer stations in the district</div>
      </div>

      <p style={{ fontSize: 12, color: '#777', marginTop: 16 }}>
        Waste and composting figures come from NYC Open Data (updated {WASTE_SOURCE.updated}). Sections marked “Sample” are placeholders for layout only.
      </p>
    </article>
  )
}
