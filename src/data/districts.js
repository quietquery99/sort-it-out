import waste from './waste.generated.json'
import { districts } from './zones'

export const DISTRICTS = Object.entries(districts).map(([code,d]) => ({
  id:code.toLowerCase(), code, name: d.label.replace(/ \(CD \d+ Equivalent\)$/, ''), borough: d.borough,
}))

// Weight by collected tons. Keep source precision through year-over-year comparisons.
export function collectionPeriod(rows) {
  const sum = key => rows.reduce((n, r) => n + Math.round(r[key] * 100), 0)
  const total = sum('total'), paper = sum('paper'), mgp = sum('mgp'), organics = sum('organics')
  return { total: total / 100, refuse: (total - paper - mgp - organics) / 100,
    paper: paper / 100, mgp: mgp / 100, organics: organics / 100,
    diversion: total > 0 ? (paper + mgp + organics) * 100 / total : null }
}
export function diversionRate(row) {
  const rate = collectionPeriod([row]).diversion
  return rate == null ? null : Math.round(rate * 10) / 10
}
export const diversionLabel = row => {
  const rate = diversionRate(row)
  return rate == null ? '—' : rate.toFixed(1) + '%'
}

export function districtWaste(district) {
  const w = waste.districts[district.code]
  if (!w) return null
  const {total:current, diversion:annualRate} = collectionPeriod(w.history.slice(-12))
  const {total:prior, diversion:priorRate} = collectionPeriod(w.history.slice(-24,-12))
  const requests = Object.entries(w.requests).sort((a,b) => b[1] - a[1])
  return { ...w, current, annualRate, rateChange: annualRate == null || priorRate == null ? null : annualRate - priorRate,
    lastYear:w.history.at(-13).total, change: prior ? (current / prior - 1) * 100 : null, requests,
    calls: requests.reduce((n,[,count]) => n + count,0), start:waste.start, diversion: diversionRate(w) }
}

// Compare average tons per district, but compute NYC diversion from combined tonnage.
const histories = Object.values(waste.districts).map(d => d.history.slice(-12))
const city = { year: collectionPeriod(histories.flat()) }
for (const [i, {month}] of histories[0].entries()) {
  const rows = histories.map(h => h[i])
  city[month] = collectionPeriod(rows)
  city[month].average = city[month].total / rows.length
}

export function districtComparison(history, period) {
  const year = period === 'year'
  const index = year ? history.length - 1 : history.findIndex(h => h.month === period)
  const slice = end => collectionPeriod(history.slice(end - (year ? 12 : 1), end))
  const current = slice(index + 1), prior = slice(index - 11)
  return { current, prior, cityRate: city[period].diversion, month: history[index],
    lastYear: history[index - 12], trend: history.slice(-12).map(h => ({
      ...h, average: city[h.month].average, diversion: collectionPeriod([h]).diversion, cityRate: city[h.month].diversion,
    })) }
}

export const WASTE_SOURCE = { label: waste.source, updated: waste.updated, unassigned:waste.unassigned }

// '2026-10' -> 'October 2026'
export const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
