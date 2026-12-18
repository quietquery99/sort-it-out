import { filmSources } from './filmPrograms.js'

// Source-backed additions to the generated guide. Keep rule IDs intact for facility matches.
const reviewed = '2026-12-12'
const dsny = 'https://www.nyc.gov/site/dsny/collection/get-rid-of/'
const batteries = [dsny + 'batteries.page', 'Batteries']
const dropOff = ['https://www.nyc.gov/site/dsny/what-we-do/programs/special-waste-drop-off.page', 'Special waste drop-off']
const state = ['https://dec.ny.gov/environmental-protection/recycling-composting/rechargeable-battery-recycling', 'NYS DEC · Rechargeable battery returns']
const locator = ['https://batterynetwork.org/Locator/', 'Find a battery drop-off']
const recycling = ['https://portal.311.nyc.gov/article/?kanumber=KA-02013', 'Recycling rules']
const film = ['https://portal.311.nyc.gov/article/?kanumber=KA-02080', 'Plastic bag and film recycling']
const filmLaw = ['https://dec.ny.gov/environmental-protection/recycling-composting/plastic-bag-and-film-plastic-recycling', 'NYS DEC · Film recycling rules']
const store = 'Retailer Take-Back'
const special = 'Special Waste Drop-Off'
const rechargeable = new Set(['ITEM_7e1b4930a9d1', 'ITEM_62886c79848b'])
const ebike = 'ITEM_8c33357e19a3'
const isolate = 'Place each battery in its own bag or cover the terminals with clear tape.'
const noBins = 'Keep out of household trash and curbside recycling.'
const glass = ['Only glass bottles and jars go in NYC glass recycling. Drinking glasses are excluded.', 'Put drinking glasses in the trash. Double-bag broken pieces to protect collection workers.']
const brokenGlass = 'ITEM_2ca3cadfdf53'
const detectors = new Set(['ITEM_ccd4f2882b4f', 'ITEM_1c5a595d312f'])
// Internal link: the Events page opens on DSNY SAFE dates, with its own ZIP search for nearby events.
const safeEvents = ['?events=calendar&type=safe', 'Find SAFE Disposal events near you']
const trashRules = ['https://portal.311.nyc.gov/article/?kanumber=KA-02086', 'Residential trash rules']
// Display names that differ from the generated guide. The old name stays searchable as an alias.
const renamed = { [brokenGlass]: 'Broken glass' }

// Each prohibition explains the specific exclusion and gives a safe next step.
const exclusions = {
  [brokenGlass]: ['Only glass bottles and jars go in NYC glass recycling. Broken glass is excluded.', 'Put broken glass in the trash, packed in a sealed cardboard box labeled “broken glass” to protect collection workers.'],
  ITEM_f49c0276940a: glass,
  'manual-binder': ['NYC excludes three-ring binders from mixed recycling.', 'Recycle separated metal rings and put the rest of the binder in the trash.'],
  'manual-shower-curtain': ['Plastic shower curtains and liners count as flexible film, which the blue bin excludes.', 'Put worn-out curtains and liners in the trash.'],
  'manual-plastic-film': ['Curbside plastic recycling excludes soft wrap and film.', 'Ask a store which clean films it takes. Put other wrap in the trash.'],
  'manual-dvd': ['NYC excludes optical discs from curbside plastics recycling.', 'Donate or resell playable discs. Put unusable discs in the trash.'],
  'manual-floppy': ['Computer disks are excluded from curbside plastics recycling.', 'Put discarded floppy disks in the trash.'],
  'manual-vinyl': ['NYC excludes vinyl records from curbside plastics recycling.', 'Donate or resell playable records. Put unusable records in the trash.'],
  'manual-chemical-container': ['Containers that held dangerous or corrosive chemicals are excluded from curbside recycling.', 'Only completely empty containers go in the trash. Bring leftover chemicals to a SAFE Disposal event.'],
  'manual-lighter': ['Lighters are a fire risk and cannot go in the recycling bin.', 'Only an empty lighter goes in the trash. Check SAFE Disposal event requirements if it still contains fuel.'],
  'manual-pen': ['Pens and markers are excluded from NYC plastics recycling.', 'Put used-up pens and markers in the trash.'],
  'manual-pvc-pipe': ['NYC excludes PVC pipes from curbside recycling.', 'For household trash, keep each length of pipe to four feet or less.'],
  'manual-six-pack-rings': ['Plastic rings from drink multipacks are excluded from curbside recycling.', 'Cut each loop to protect wildlife, then put the rings in the trash.'],
  'manual-foam': ['NYC excludes foam packaging, cups, trays and packing peanuts from curbside recycling.', 'Put discarded foam in the trash.'],
  'manual-umbrella': ['Umbrellas are excluded from mixed recycling, even with a metal frame.', 'Put a broken umbrella in the trash.'],
}

function prohibited(id, method) {
  if (rechargeable.has(id) || id === ebike) {
    const name = id === ebike ? 'E-bike batteries' : 'Rechargeable and lithium-ion batteries'
    return [
      method === 'Regular Trash'
        ? name + ' can start fires in collection trucks. NYC prohibits putting them in household garbage.'
        : name + ' need separate recycling. NYC prohibits putting them in the blue bin with metal, glass, plastic and cartons.',
      id === ebike ? 'Call a participating e-bike collection site to confirm your brand and battery condition before visiting.'
        : 'Use in-store battery recycling, a DSNY Special Waste Drop-Off Site or a SAFE Disposal event.',
    ]
  }
  return exclusions[id]
}

function extraRules(id) {
  const add = (method, details, sources, extra) => ({
    id: id + '-dsny-' + method.toLowerCase().replaceAll(' ', '-'), status: 'conditional',
    method, details, sources, reviewed, ...extra,
  })
  if (id === ebike) return [add(store, {
    Conditions: 'Only participating collection sites take e-bike batteries. Store participation is voluntary.',
    Preparation: 'Call first with the brand and condition. Ask for instructions before moving a damaged battery.',
    Restrictions: 'The Battery Network accepts participating brands only. ' + noBins,
  }, [batteries, state, ['https://batterynetwork.org/battery-basics/what-to-recycle/e-bike-batteries/', 'E-bike program eligibility']], {
    title: 'E-bike battery drop-off', action: locator, recyclingReturn: true,
    summary: 'Find a collection site that accepts your e-bike brand.',
  })]
  if (id === 'ITEM_538d8818dc85') return [add(special, {
    Conditions: 'Single-use household alkaline batteries only.',
    Preparation: 'For DSNY special waste drop-off, leave alkaline batteries unbagged and untaped.',
    Restrictions: 'The preparation rules for rechargeable batteries are different.',
  }, [dropOff, batteries])]
  if (['ITEM_a67f4babe4fa', 'ITEM_3f720535cb7f'].includes(id)) return [add(store, {
    Conditions: 'Some office supply stores collect empty ink and toner cartridges.',
    Preparation: 'Check whether the store takes your brand and model before visiting.',
    Restrictions: 'Keep cartridges out of curbside recycling.',
  }, [[dsny + 'ink-and-toner-cartridges.page', 'Ink and toner cartridges']])]
  if (id === 'ITEM_02840f420069') return [add(store, {
    Conditions: 'New York thermostat wholesalers must collect mercury thermostats. Some retailers and HVAC contractors also participate.',
    Preparation: 'Call to confirm the drop-off procedure before visiting.',
    Restrictions: 'Keep mercury out of trash, recycling and drains.',
  }, [[dsny + 'mercury.page', 'Thermostats']], { title: 'Thermostat take-back' })]
  if (id === 'manual-plastic-film' || id === 'ITEM_fa9b679f48d6') return [add(store, {
    Restrictions: 'Check which films the store accepts. Keep all flexible wrap out of curbside recycling.',
  }, [film])]
  if (id === 'ITEM_fd8a45d3a59e') return [add(store, { Conditions: 'Used passenger car tire' },
    [[dsny + 'automotive-waste.page', 'Tires']])]
  return []
}

function enhance(id, rule) {
  const { method, details } = rule
  const update = (changes, more = {}) => ({ ...rule, reviewed, details: { ...details, ...changes }, ...more })
  if (rule.status === 'prohibited') {
    const advice = prohibited(id, method)
    if (!advice) return rule
    const sources = id.startsWith('manual-') ? [recycling, ...rule.sources] : rule.sources
    return { ...rule, sources, reviewed, details: { 'DSNY rule': advice[0], 'What to do instead': advice[1] } }
  }
  if (detectors.has(id) && method === 'Regular Trash') return update({
    'Ionization detectors': 'Some smoke and carbon monoxide detectors contain small amounts of radioactive material. Check the label or look for the manufacturer’s instructions. While you can put these ionization detectors in the trash, many manufacturers offer take-back programs. You can also bring them to a DSNY SAFE Disposal Event.',
  }, { action: safeEvents, sources: [...rule.sources, trashRules] })
  if (id === brokenGlass && method === 'Regular Trash') return update({
    Preparation: 'When throwing out broken glass, place it in a cardboard box labeled “broken glass” to avoid bag punctures. Seal the box with tape and place it in a trash can or securely closed trash bag. Small containers of broken glass may be placed directly into a trash can or bag.',
    'Larger boxes': 'Larger cardboard boxes with broken glass inside that are properly sealed and labeled can be placed out for collection next to regular trash containers and bags.',
    'Single pieces': 'The broken ends of smaller single pieces of broken glass can sometimes be protected with several pages of newspaper taped around the broken end before being placed into a trash can or bag.',
  }, { sources: [...rule.sources, trashRules] })
  if (rechargeable.has(id) && method === store) return update({
    Conditions: 'New York stores selling covered rechargeable batteries or products containing them must take them back. Try a hardware, electronics or office supply store, or a pharmacy.',
    Preparation: isolate,
    'Return limits': 'During business hours, return up to 10 per person per day without a purchase, or as many as you buy. Covered batteries weigh less than 50 lb.',
    Restrictions: 'For e-bike and e-scooter batteries, confirm a participating site first. ' + noBins,
    'If a store refuses': 'Report a refused eligible return to NYS DEC at 1-800-847-7332.',
  }, { title: 'In-store drop-off', summary: 'Return covered rechargeable batteries to a store that sells them or products containing them.',
    action: locator, recyclingReturn: true, sources: [...rule.sources, state, dropOff] })
  if ((rechargeable.has(id) || id === 'ITEM_2b8392c8ea55') && method === special) return update({
    Preparation: isolate + ' DSNY sites do not accept opaque tape.',
    'Another option': 'Check the next DSNY SAFE Disposal event for battery drop-off.',
  }, { sources: [...rule.sources, dropOff] })
  if (id === 'ITEM_2bf48cec20e3' && method === store) return update({
    Conditions: 'Auto supply stores and service stations that sell new lead-acid batteries must take used ones.',
    'Return limits': 'Up to two per person each month, free, with no purchase required.',
  })
  if (['ITEM_8d10571fd249', 'ITEM_0d14ebdc2963'].includes(id) && method === store) return update({
    Preparation: 'Service stations that change oil must take used motor oil and transmission fluid at no charge.',
  })
  if (['ITEM_5f69a1636bce', 'ITEM_fd8a45d3a59e'].includes(id)) {
    if (method === special) return update({
      'District garage option': 'DSNY district garages also take up to four tires Monday–Saturday, 10 AM–5:30 PM, except holidays. Bring a valid NY State license and vehicle registration, both with NYC addresses. No commercial vehicles.',
    })
    if (method === store) return update({
      Conditions: 'Businesses that sell tires must take used tires for recycling. Try a tire shop, auto parts store or dealership.',
      Restrictions: 'Check the store’s return terms. Car tires cannot go in the trash.',
    })
  }
  if (id === 'ITEM_f9a452504ce8' && method === store) return update({
    Conditions: 'Many large hardware chains collect compact fluorescent bulbs (CFLs).',
    Restrictions: 'Check the specific store before visiting. Its CFL program may exclude long tubes.',
  })
  if (method === store && filmSources(id).length) return update({
    Conditions: 'Check the bin label or call before you go. A store that collects bags may not take other wraps.',
    Preparation: 'Bring clean, dry plastic bags, bubble wrap or accepted stretchy film. Remove receipts, labels and tape.',
    Restrictions: 'Keep film out of curbside recycling. Do not bring food-soiled wrap or snack wrappers.',
    'New York store rules': 'Covered retailers must take eligible film without a purchase. Coverage depends on store size, chain size and whether the retailer provides plastic carryout bags or provided them before March 1, 2020.',
  }, { summary: 'Return clean, dry bags and eligible plastic film to a store collection bin.',
    sources: [...rule.sources, filmLaw, ...filmSources(id)], recyclingReturn: true })
  if (id === 'ITEM_c339fb7706a7' && method === store) return update({
    Conditions: 'Any store that sells mobile service plans accepts cell phones for recycling.',
    Preparation: 'Ask the store about its phone return process before visiting.',
  })
  if (['ITEM_a67f4babe4fa', 'ITEM_3f720535cb7f'].includes(id) && method === 'Manufacturer Take-Back') return update({
    Preparation: 'Look up the printer or cartridge brand’s mail-back program and follow its shipping instructions.',
  })
  if (method === 'Appointment-Based Collection' && details.Conditions?.includes('R600a')) return update({
    'Check the label first': 'Look for a yellow triangle with a black flame. DSNY cannot collect appliances with R600a or R32. Contact the manufacturer or a private carter.',
  })
  if (method === 'Electronics Recycling' && rule.sources.some(([url]) => url === dsny + 'electronics.page')) return update({
    'Other drop-offs': 'Check retail and nonprofit e-waste programs or a DSNY SAFE Disposal event. Confirm your device type before you go.',
  }, { action: [dsny + 'e-waste-drop-off-sites.page', 'Find DSNY e-waste sites and events'] })
  return rule
}

export function withDsnyGuidance(item) {
  if (!item.rules) return item
  const additions = extraRules(item.id).filter(extra => !item.rules.some(rule => rule.method === extra.method))
  const rules = [...item.rules, ...additions].map(rule => enhance(item.id, rule))
  // Lead with usable routes, keeping every warning available alongside them.
  rules.sort((a, b) => Number(a.status === 'prohibited') - Number(b.status === 'prohibited'))
  const name = renamed[item.id]
  return name ? { ...item, name, aliases: [...(item.aliases || []), item.name], rules } : { ...item, rules }
}
