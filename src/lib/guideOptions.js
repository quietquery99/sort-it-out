import edits from '../data/location-edits.json'
import { donationRule, matchingFacilities, ruleMethod } from '../data/disposal'
import { donationLocations } from '../data/donationLocations'
import { donationSources } from '../data/donate'
import { directionsUrl } from './geo'
import { routeLabel } from '../data/terms'

const descriptions = {
  'Electronics Recycling': 'Take household electronics to an e-waste recycling program.',
  Repair: 'Contact a repair shop before replacing the item.',
  Donate: 'Offer it to a recipient that accepts it in its current condition.',
  'Manufacturer Take-Back': 'Check the manufacturer’s return program for this item.',
  'Retailer Take-Back': 'Return it to a participating store.',
  'Medication Take-Back': 'Use a designated medication collection program.',
  'SAFE Disposal Event': 'Bring it to a scheduled SAFE Disposal event.',
  'Special Waste Drop-Off': 'Bring it to a designated special-waste site.',
  'Regular Trash': 'Set it out with household trash.',
  'MGP Recycling': 'Put it with metal, glass, rigid plastic and cartons.',
  'Paper Recycling': 'Put it with mixed paper and cardboard.',
  'Textile Recycling': 'Take it to a textile collection site.',
  'Specialized Recycling': 'Contact a recycler that accepts this material.',
  'Appointment-Based Collection': 'Arrange collection before setting it out.',
  'Private Collection': 'Arrange pickup with a private service.',
  'Bulk Collection': 'Set it out for bulky-item collection.',
  'Curbside Composting': 'Use your curbside compost bin.',
  'Compost Drop-Off': 'Bring it to a participating compost site.',
  'Permitted Compost Facility': 'Use an authorized composting facility.',
  Resell: 'Sell or trade it so someone else can use it.',
  'Report for Removal': 'Request removal through the city.',
}

// General directory leads stay separate from item-specific sites and distance ranking.
function relatedDirectory(item, rule) {
  if (rule.status === 'prohibited') return
  if (rule.id?.startsWith('bike-repair-')) return {
    filter:{map:true,method:'repair',category:'Bicycles'}, label:'Find bicycle repair shops',
    note:'Directory leads only. Confirm your repair with the shop.',
  }
  if (rule.method === 'Textile Recycling' && !rule.operatorService &&
    ['Fabric', 'Clothing', 'Shoes', 'Coat', 'Bedding', 'Linens', 'Towel', 'Rug'].includes(item.name)) return {
    filter: { map: true, method: '', category: 'Textiles', material: item.name },
    label: 'Map all ' + item.name.toLowerCase() + ' listings', note: 'Includes directory contacts. Check each program’s intake rules before going.',
  }
  if (rule.method === 'Electronics Recycling') return {
    filter: { map: true, method: 'recycle', category: 'Electronics' },
    label: 'Browse other e-waste locations', note: 'Ask each location about your device and any fees.',
  }
  if (rule.id === 'ruths-refuge-small-sofa') return {
    filter: { map: true, method: 'donate', category: 'Furniture' },
    label: 'Find furniture donation contacts', note: 'Ask first. Many furniture programs exclude upholstered sofas.',
  }
}

// One option per rule, with the corresponding directory record attached only once.
export function guideOptions(item, preferredMethod, question = '') {
  const linked = donationRule(item)
  const options = (item.rules || []).map(rule => ({
    id: rule.id, title: rule.title || rule.method, method: ruleMethod(rule), rule,
    directory: relatedDirectory(item, rule),
    donation: linked?.id === rule.id ? item.donation : null,
  }))
  if (item.donation && !linked && !item.rules?.some(rule => rule.method === 'Donate' && rule.status === 'prohibited')) {
    const restricted = item.donation.eligibility_display_key === 'not_standard'
    options.push({ id: 'directory-' + item.donation.slug, title: restricted ? 'Donation restrictions' : 'Donate',
      method: restricted ? null : 'donate', donation: item.donation })
  }
  if (!preferredMethod && item.id === 'ITEM_d32ce7bf0277') preferredMethod = 'donate'
  if (preferredMethod) {
    // A question about a bin can have a prohibited answer alongside a permitted drop-off.
    const asksAboutTrash = preferredMethod === 'disposal' && /\b(trash|garbage)\b/i.test(question)
    const asksAboutRecyclingBin = preferredMethod === 'recycle' && /\b(curbside|blue bin|recycling bins?|mixed recycling)\b/i.test(question)
    // Recycling a battery at a retailer is distinct from using the curbside recycling bin.
    if (preferredMethod === 'recycle' && !asksAboutRecyclingBin && question) {
      for (const option of options) if (option.rule?.recyclingReturn) option.matchesQuestion = true
    }
    const priority = option => {
      if (option.matchesQuestion) return 3
      if (asksAboutTrash && option.title === 'Regular Trash') return 3
      if (asksAboutRecyclingBin && ['MGP Recycling', 'Paper Recycling'].includes(option.title)) return 3
      if (option.method === preferredMethod) return option.rule?.status === 'prohibited' ? 1 : 2
      return preferredMethod === 'donate' && option.donation ? 1 : 0
    }
    options.sort((a, b) => priority(b) - priority(a))
  }
  // Rule titles still identify the original source and translation keys.
  for (const option of options) option.label = routeLabel(option.title)
  return options
}

const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
function shortHours(hours) {
  // Compact a consecutive run of identical daily hours. Preserve mixed schedules and exceptions verbatim.
  const days = hours.split('; ').map(part => /^(\w+) (\d.+)$/.exec(part))
  if (days.length < 3 || days.some(day => !day)) return hours
  const start = dayNames.indexOf(days[0][1])
  if (start < 0 || days.some((day, index) => day[1] !== dayNames[start + index] || day[2] !== days[0][2])) return hours
  return days[0][1] + '–' + days[days.length - 1][1] + ' ' + days[0][2]
}

export function optionDescription({ rule, donation }) {
  if (rule?.status === 'prohibited') {
    if (rule.method === 'Regular Trash') return 'Keep it out of household trash.'
    if (rule.method === 'MGP Recycling') return 'Keep it out of curbside recycling.'
    return 'Do not use this method for this item.'
  }
  if (rule) return rule.summary || descriptions[rule.method] || rule.details.Conditions
  if (donation.eligibility_display_key === 'not_standard') return donation.caution
  if (donation.eligibility_display_key.startsWith('special_')) return 'Contact a specialist program to check eligibility.'
  return 'Check with the recipient before bringing ' + donation.name.toLowerCase() + '.'
}

export function optionFacts({ rule, donation }) {
  const fields = Object.entries(rule?.details || {})
  if (donation) {
    fields.push(['Conditions', donation.source_rule_condition])
    if (donation.eligibility_display_key !== 'not_standard') fields.push(['Preparation', donation.preparation_tip])
    fields.push(['Restrictions', donation.caution])
  }
  // Some sources repeat the same instruction under preparation, collection and size limits.
  const seen = new Set()
  const grouped = new Map()
  for (const [field, value] of fields) {
    if (!value || seen.has(value)) continue
    seen.add(value)
    const previous = grouped.get(field)
    grouped.set(field, previous ? previous.replace(/([^.!?])$/, '$1.') + ' ' + value : value)
  }
  return [...grouped]
}

export function optionLinks({ rule, donation }) {
  const links = new Map()
  if (rule?.status !== 'prohibited' && rule?.action) links.set(...rule.action)
  for (const [url, section] of rule?.sources || []) {
    const { hostname, pathname } = new URL(url)
    if (rule.operatorService) {
      links.set(url, section || 'Operator service information')
      continue
    }
    if (['dec.ny.gov', 'batterynetwork.org', 'www.target.com', 'corporate.lowes.com', 'nextrex.com'].includes(hostname)) {
      links.set(url, section || hostname)
      continue
    }
    const agency = hostname === 'portal.311.nyc.gov' ? 'NYC311' : pathname.startsWith('/site/dsny/') ? 'DSNY' : 'Official guide'
    links.set(url, section ? agency + ' · ' + section : agency)
  }
  if (donation?.slug === 'car-seat') links.set(donationSources['Used car seat guidance'], 'Car seat safety checklist')
  if (donation && donation.eligibility_display_key !== 'not_standard') links.set(donationSources['DSNY donateNYC'], 'Visit donateNYC')
  if (rule?.status !== 'prohibited' && rule?.collection && rule.collection[0] !== 'Check Collection Schedule') {
    links.set(rule.collection[1], rule.collection[0])
  }
  return [...links]
}

export function optionPlaces(item, { rule, donation }, overrides = edits) {
  if (rule?.status === 'prohibited' || donation?.eligibility_display_key === 'not_standard') return []
  const verified = rule ? matchingFacilities(item.id, rule.id) : []
  return [
    ...verified.map(site => ({ site, map: { itemId: item.id, ruleId: rule.id } })),
    ...(donation ? donationLocations(donation.name).map(site => ({ site, directory: true, map: { donation: donation.name } })) : []),
    ...(rule?.sites || []).filter(site => !rule.operatorService || !hasCoordinates(site)).map(site => ({ site })),
  ].filter(p=>!overrides[p.site.id]?.paused).map(p=>overrides[p.site.id]?.site
    ? {...p,site:{...p.site,...overrides[p.site.id].site}} : p)
}

export function hasCoordinates(site) {
  return Number.isFinite(site.lat) && Number.isFinite(site.lng)
}

export function placeDirections(site) {
  if (hasCoordinates(site)) return directionsUrl(site)
  if (site.address) return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(site.address)
}

export const placeHours = site => site.serviceHours?.map(shortHours).join(' · ') || site.hours
