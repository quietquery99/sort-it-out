import { briefing, learnTitles } from './terms.js'

// Link names refer to DATASETS.md. Keep URLs in that inventory only.
const rules = ['DSNY disposal instructions', 'NYC311 recycling rules', 'shared catalog']
const directory = ['DSNY donateNYC', 'DCWP business licenses', 'Operator websites', 'Evidence labels']
const waste = ['DSNY Monthly Tonnage', 'NYC 311 service requests', 'curbside and containerized diversion rate', 'diversion calculation']
export const districtDetailsLabel = '311 & monthly data'
const guide = ['Disposal guide', 'Check each method for its conditions and source. Store acceptance can vary by location.',
  [...rules, 'battery return guidance', 'NYC pharmaceutical and syringe locations', 'DSNY donateNYC', 'branch services', 'DSNY collection frequencies']]
export const pageSources = {
  home: ['Home', 'Item search uses the Sort It guide. The seasonal announcement comes from New York Cares.',
    [...rules, 'New York Cares Coat Drive', 'Bin guidance', 'Search terms and synonyms']],
  sort: guide, guide, item: guide,
  lookup: ['Item search', 'Search includes common names and synonyms. Open the full guide for restrictions and alternatives.',
    [...rules, 'Search terms and synonyms', 'public directory']],
  map: ['Find a place', 'Check the source and acceptance notes on each listing. A business license alone does not confirm service. Distances are straight-line.',
    [...directory, 'NYC electronics drop-offs', 'DSNY special waste', 'NYC pharmaceutical and syringe locations', 'PaintCare',
      'DSNY textile drop-offs', 'DSNY smart composting bins', 'food scrap drop-off records', 'Lower East Side Ecology Center calendar', 'New York Cares Coat Drive',
      'Film return rules', 'Community programs', 'OpenStreetMap contributors', 'Maps']],
  events: ['Waste & reuse events', 'Dates come from event organizers. Find regular food scrap drop-offs under Compost on the map. ZIP distances use approximate centers.',
    ['New York Cares Coat Drive', 'DSNY SAFE', 'Lower East Side Ecology Center calendar', 'Brooklyn Repair Café', 'Repair Café El Barrio', '2024 Census ZIP Code Tabulation Area centers']],
  pickup: [learnTitles.pickup, 'NYC Planning finds your address. Sort It matches it to a DSNY area. Regular pickup days can change on holidays or during storms.',
    ['DSNY collection frequencies', 'GeoSearch', 'NYC Planning neighborhood labels', 'NYC311 set-out times', 'bulk items', 'refrigerant removal', 'DSNY curbside composting', 'OpenStreetMap contributors']],
  district: [learnTitles.district, `The charts show monthly tons collected and diversion rates over 12 months. Open “${districtDetailsLabel}” for 24 months of data and the 311 reporting period.`, waste],
  boards: [briefing, 'Each briefing shows its comparison period. Health measures have individual reference years. 311 counts reflect requests assigned to DSNY. Service totals exclude license-only listings.',
    [...waste, 'NYC Community Boards', 'PLUTO residential lots', 'City Council districts', 'NYC Health’s 2026 Community Health Profiles', 'DSNY’s 2025 Waste Equity report', 'District service counts', 'location calculation']],
  quiz: ['Quiz & short guides', 'Questions use options listed in the guide. More than one method may apply to an item.',
    [...rules, 'short guides', 'New York’s Right to Repair guidance']],
  report: ['Reports & suggestions', 'Only NYC311 can file a city request. Other messages go to the Sort It team.', ['NYC311', 'litter baskets', 'missed pickups', 'illegal dumping', 'dirty sidewalks', 'street debris', 'request status', '311 draft tool', 'Sort It review queue']],
  eventSuggestion: ['Suggest an event', 'Sort It reviews event suggestions before publication.', ['event suggestions', 'Sort It review queue']],
  feedback: ['Contact Sort It', 'Your message goes to the Sort It review queue. Email is optional.', ['Reports & suggestions', 'Sort It review queue']],
  suggest: ['Suggest a place', 'The team reviews community submissions before publication. Contact details and operating hours can change.', ['public directory', 'Evidence labels']],
  sorty: ['Sorty', 'Sorty uses the item guide and the location directory. Photo matches and generated answers can be wrong. Check the item guide for restrictions.',
    [...rules, 'public directory', 'Evidence labels', 'questions and photos']],
}

export const repo = 'https://github.com/quietquery99/sort-it-out/blob/main/'
export function sourceIndex(markdown) {
  const links = new Map()
  for (const [, label, url] of markdown.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    if (/^https:\/\//.test(url)) links.set(label, url)
    else if (/^(src|worker|scripts)\//.test(url)) links.set(label, repo + url)
  }
  return { links, snapshot: markdown.match(/\[Public website\].*? on (.*?)\./)?.[1] }
}
