// Display names only. Keep source fields, rule names and saved filter IDs stable.
export const materials = {
  refuse: 'Trash',
  paper: 'Paper & cardboard',
  mgp: 'Metal, glass & plastic',
  organics: 'Organics collection',
}
export const collectionStreams = Object.entries(materials)
export const recycling = 'Recycling'
export const diversionNote = 'Diversion rate is the share collected for recycling or composting. Final recovery may be lower.'
export const recyclingNote = 'Recycling includes paper, cardboard, metal, glass and plastic.'
export const monthlyTons = 'Monthly tons collected'
export const monthlySummary = monthlyTons + ' & diversion rate'
export const totalTons = 'Total tons'
export const diversionRateLabel = 'Diversion rate'
export const thisDistrict = 'This district'
export const thisBorough = 'This borough'
export const briefing = 'Community board briefing'
export const learnTitles = {
  district: 'Your district in numbers',
  pickup: 'Pick Up Times',
  quiz: 'How well do you know your trash?',
}

export const smartBins = 'Smart composting bins'
export const communityCompost = 'Community compost drop-offs'
export const donateOrResell = 'Donate or resell'
export const specialDropOff = 'DSNY special waste drop-off'

// The guide, quiz and Sorty share titles, including for prohibited options.
const routeNames = new Map([
  ['Electronics Recycling', 'Electronics recycling'],
  ['Textile Recycling', 'Textile recycling'],
  ['Specialized Recycling', 'Specialized recycling'],
  ['Manufacturer Take-Back', 'Manufacturer take-back'],
  ['Retailer Take-Back', 'Retailer take-back'],
  ['Medication Take-Back', 'Medication take-back'],
  ['Appointment-Based Collection', 'Appointment-based collection'],
  ['Private Collection', 'Private collection'],
  ['Bulk Collection', 'Bulk collection'],
  ['Report for Removal', 'Report for removal'],
  ['Compost Drop-Off', 'Compost drop-off'],
  ['Permitted Compost Facility', 'Permitted compost facility'],
  ['SAFE Disposal Event', 'SAFE Disposal event'],
  ['Regular Trash', materials.refuse],
  ['Paper Recycling', materials.paper + ' recycling'],
  ['MGP Recycling', materials.mgp + ' recycling'],
  ['Curbside Composting', materials.organics],
  ['Compost Drop-Off · Smart Composting Bins', smartBins],
  ['Special Waste Drop-Off', specialDropOff],
])
export const routeLabel = title => routeNames.get(title) || title
