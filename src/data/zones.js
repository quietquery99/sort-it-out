import data from './collection.generated.json'
import { materials, recycling } from './terms.js'

export const { districts, areas } = data
export const boroughs = [...new Set(Object.values(districts).map(d => d.borough))].sort()
export const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const collectionGuide = 'https://portal.311.nyc.gov/article/?kanumber=KA-01801'
export const collectionData = 'https://services.arcgis.com/uKN48PkxmWiqJM9q/ArcGIS/rest/services/DSNY_Frequencies_OFFICIAL/FeatureServer/0'
export const streams = {
  trash: [materials.refuse, '#5F6B76', 'Use a lidded bin after 6 PM. Buildings with 1–9 units need an official NYC Bin. Where permitted, loose bags go out after 8 PM.'],
  recycling: [recycling, '#1E6BD6', 'Use a labeled, lidded bin after 6 PM or clear bags after 8 PM. Bundled cardboard can go out from 6 PM.'],
  compost: [materials.organics, '#7A4A27', 'Use a labeled bin with a secure lid after 6 PM. Curbside composting follows recycling day.'],
  bulk: ['Non-recyclable bulk', '#86439b', 'Set out from 6 PM to midnight on the evening before bulk trash collection.'],
  metal: ['Metal or rigid plastic bulk', '#1E6BD6', 'Set out from 6 PM to midnight on the evening before recycling.'],
}

// The current citywide compost rule supersedes blank or conflicting organics
// fields in the GIS layer. Retain the raw fields for review and never infer a missing day.
export function pickupDays(area, stream) {
  if (!area) return []
  if (stream === 'bulk') return area.recycling.length ? area.bulk.filter(day => !area.recycling.includes(day)) : []
  if (stream === 'compost' || stream === 'metal') return area.recycling
  return area[stream] || []
}

export function ruleStreams(rule) {
  if (!rule || rule.status === 'prohibited') return []
  if (rule.method === 'Bulk Collection') {
    const condition = rule.details.Conditions || ''
    if (/qualifying for bulk recycling|^Too large for bin. mostly metal|^Metal (generator|pipe)/i.test(condition)
      || /bulk metal item/i.test(rule.details.Preparation || '')) return ['metal']
    if (/^Residential (futon for )?bulk trash/i.test(condition)) return ['bulk']
    return ['bulk', 'metal']
  }
  const name = { 'MGP Recycling': 'recycling', 'Paper Recycling': 'recycling',
    'Regular Trash': 'trash', 'Curbside Composting': 'compost' }[rule.method]
  return name ? [name] : []
}

export function nyToday(now = new Date()) {
  const [month, day, year] = now.toLocaleDateString('en-US', { timeZone: 'America/New_York' }).split('/')
  return new Date(Number(year), Number(month) - 1, Number(day), 12)
}

export function nextDate(days, from = nyToday()) {
  if (!days.length) return null
  const d = new Date(from)
  // Today's set-out deadline passed at midnight. Show the next actionable evening.
  d.setDate(d.getDate() + Math.min(...days.map(day => (day - from.getDay() + 7) % 7 || 7)))
  return d
}
