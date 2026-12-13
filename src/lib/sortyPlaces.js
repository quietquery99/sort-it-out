import { guideItems } from '../data/disposal'
import { guideOptions, hasCoordinates, optionPlaces } from './guideOptions'
import { distMiles } from './geo'

// Keep a specific request (e.g. donation) scoped to that method. With no
// preference, pick the first guide route that has public, mapped places.
export function placeOptions(id, method) {
  const item = guideItems.find(i => i.id === id)
  if (!item) return []
  const choices = guideOptions(item, method, method === 'recycle' ? 'recycle' : '')
  const places = []
  for (const choice of choices) {
    if (choice.rule?.status === 'prohibited') continue
    if (method && method !== choice.method && !choice.matchesQuestion &&
        !(method === 'recycle' && choice.rule?.method === 'Special Waste Drop-Off' &&
          item.rules.some(r => r.recyclingReturn))) continue
    for (const p of optionPlaces(item, choice)) {
      const s = p.site
      if (!hasCoordinates(s) || s.closed || s.programOnly || !s.name) continue
      places.push({ ...p, title: choice.title })
    }
    if (!method && places.length) break
  }
  return places
}

export function nearest(places, position) {
  const found = new Map()
  for (const place of places) {
    const { site } = place
    const key = site.lat.toFixed(5) + ',' + site.lng.toFixed(5)
    if (!found.has(key)) found.set(key, { ...place, key, miles: distMiles(position, [site.lat, site.lng]) })
  }
  return [...found.values()].sort((a, b) => a.miles - b.miles).slice(0, 3)
}
