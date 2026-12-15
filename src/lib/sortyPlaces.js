import { guideItems } from '../data/disposal'
import { guideOptions, optionLinks, hasCoordinates, optionPlaces } from './guideOptions'
import { distMiles } from './geo'

// Keep a specific request (e.g. donation) scoped to that method. With no
// preference, pick the first guide route that has public, mapped places.
export function placeOptions(id, method, ruleId) {
  const item = guideItems.find(i => i.id === id)
  if (!item) return []
  const choices = guideOptions(item, method, method === 'recycle' ? 'recycle' : '')
  const places = []
  for (const choice of choices) {
    if (ruleId && choice.id !== ruleId) continue
    if (choice.rule?.status === 'prohibited') continue
    if (method && method !== choice.method && !choice.matchesQuestion &&
        !(method === 'recycle' && choice.rule?.method === 'Special Waste Drop-Off' &&
          item.rules.some(r => r.recyclingReturn))) continue
    for (const p of optionPlaces(item, choice)) {
      const s = p.site
      if (!hasCoordinates(s) || s.closed || s.programOnly || !s.name) continue
      places.push({ ...p, title: choice.label })
    }
    if (!method && places.length) break
  }
  return places
}

// A phone directory or booking link can still help without a mapped site.
export function contactOption(id,method,ruleId) {
  const item = guideItems.find(i=>i.id===id)
  if (!item || !method && !ruleId) return
  const choice = guideOptions(item,method).find(o=>(ruleId ? o.id===ruleId : o.method===method) &&
    o.rule?.status!=='prohibited' && o.donation?.eligibility_display_key!=='not_standard')
  if (!choice) return
  const contacts = optionPlaces(item,choice).map(p=>p.site).filter(p=>!p.closed && !hasCoordinates(p) && p.phone)
  return {contacts, link:optionLinks(choice)[0], directory:choice.directory}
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
