import waste from './waste.generated.json'
import { districts } from './zones'

export const DISTRICTS = Object.entries(districts).map(([code,d]) => ({
  id:code.toLowerCase(), code, name: d.label.replace(/ \(CD \d+ Equivalent\)$/, ''), borough: d.borough,
}))

// Weight by collected tons. Keep source precision through year-over-year comparisons.
export function collectionPeriod(rows) {
  const units = n => Math.round(n * 100)
  const total = rows.reduce((n, r) => n + units(r.total), 0)
  const recycled = rows.reduce((n, r) => n + units(r.paper) + units(r.mgp) + units(r.organics), 0)
  return { total: total / 100, diversion: total > 0 ? recycled * 100 / total : null }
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

// Average monthly tons across every NYC district with data, as [{ month, total }], oldest first.
export const AVERAGE_HISTORY = (() => {
  const sums = {}
  for (const d of Object.values(waste.districts)) for (const h of d.history ?? []) {
    const s = (sums[h.month] ??= { sum: 0, n: 0 }); s.sum += h.total; s.n++
  }
  return Object.entries(sums).sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { sum, n }]) => ({ month, total: Math.round(sum / n * 10) / 10 }))
})()

export const WASTE_SOURCE = { label: waste.source, updated: waste.updated, unassigned:waste.unassigned }

// '2026-10' -> 'October 2026'
export const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
