import waste from './waste.generated.json'
import { districts } from './zones'

export const DISTRICTS = Object.entries(districts).map(([code,d]) => ({
  id:code.toLowerCase(), code, name: d.label.replace(/ \(CD \d+ Equivalent\)$/, ''), borough: d.borough,
}))

// Share of collection tonnage, before any processing losses.
export function diversionRate({paper, mgp, organics, total}) {
  return total > 0 ? Math.round((paper + mgp + organics) / total * 1000) / 10 : null
}
export const diversionLabel = row => {
  const rate = diversionRate(row)
  return rate == null ? '—' : rate.toFixed(1) + '%'
}

export function districtWaste(district) {
  const w = waste.districts[district.code]
  if (!w) return null
  const annual = list => list.reduce((n,h) => n + h.total, 0)
  const current = annual(w.history.slice(-12)), prior = annual(w.history.slice(-24,-12))
  const requests = Object.entries(w.requests).sort((a,b) => b[1] - a[1])
  return { ...w, current, lastYear:w.history.at(-13).total, change: prior ? (current / prior - 1) * 100 : null, requests,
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
