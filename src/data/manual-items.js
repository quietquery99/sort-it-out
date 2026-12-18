// Items and search names added by hand, on top of the generated disposal.published.json.
// They live here so re-running scripts/build-disposal.py does not erase them.
// Source: DSNY "Metal, Glass, Plastic & Cartons" page (plastic items that can / can't be recycled).
//
// To add an item: copy one below, give it a new unique id, and use the helper that fits:
//   trash(...)  -> goes in regular trash, NOT the blue recycling bin
//   recycle(...) -> goes in the blue bin (metal, glass, plastic & cartons)

import { WHEELCHAIR_REPAIR } from './repair-shops.js'
import { withDsnyGuidance } from './dsnyGuidance.js'

const DSNY_MGP = ['https://www.nyc.gov/site/dsny/collection/get-rid-of/metal-glass-plastic-cartons.page', 'Plastic']
const DSNY_TRASH = ['https://www.nyc.gov/site/dsny/collection/residents/trash.page', 'What is Trash']
const DSNY_SAFE = ['https://www.nyc.gov/site/dsny/what-we-do/programs/safe-disposal-events.page', 'SAFE Disposal Events']
const NYC311_TRASH = ['https://portal.311.nyc.gov/article/?kanumber=KA-02086', 'Residential trash rules']
const reviewed = '2026-12-02'

const rule = (id, method, status, details, sources) => ({ id, method, status, details, sources, reviewed })

// Regular trash; explicitly not curbside recycling.
const trash = (id, name, aliases, preparation, extra = []) => ({
  id, name, aliases, category: 'Other waste', subcategory: 'Other household items',
  rules: [
    rule(`${id}-trash`, 'Regular Trash', 'permitted', preparation ? { Preparation: preparation } : {}, [DSNY_TRASH]),
    ...extra,
    rule(`${id}-mgp`, 'MGP Recycling', 'prohibited', { Restrictions: 'Not accepted in curbside recycling' }, [DSNY_MGP]),
  ],
})

// Blue bin (metal, glass, plastic & cartons).
const recycle = (id, name, aliases, preparation) => ({
  id, name, aliases, category: 'Recyclables', subcategory: 'Metal, glass, plastic and cartons',
  rules: [rule(`${id}-mgp`, 'MGP Recycling', 'permitted', preparation ? { Preparation: preparation } : {}, [DSNY_MGP])],
})

export const MANUAL_ITEMS = [
  {
    id: 'household-sharps', name: 'Household sharps', aliases: ['syringe', 'syringes', 'needle', 'needles', 'lancet', 'lancets', 'insulin needles', 'used sharps'],
    category: 'Special waste', subcategory: 'Medication and sharps',
    rules: [{
      id: 'sharps-return', method: 'Medication Take-Back', title: 'Sharps drop-off', status: 'conditional',
      summary: 'Call a listed sharps collection site before traveling. A medicine kiosk alone does not accept sharps.',
      details: { Preparation: 'Use a sealed, puncture-resistant, leakproof container labeled “HOME SHARPS – NOT FOR RECYCLING”.',
        Restrictions: 'Household sharps only. Keep out of recycling. See DSNY for the sealed-container trash alternative.' },
      sources: [['https://www.nyc.gov/site/dsny/collection/get-rid-of/pharmaceutical-sharps-drop-off.page', 'DSNY household sharps']],
    }],
  },
  // ---- From NYC311 "Residential Trash Rules" (KA-02086)
  {
    id: 'manual-covid-test', name: 'COVID-19 test kit', aliases: ['covid test', 'rapid test', 'at-home test', 'antigen test', 'test kit'],
    category: 'Special waste', subcategory: 'Medication and sharps',
    rules: [rule('manual-covid-test-trash', 'Regular Trash', 'permitted',
      { Conditions: 'Used or expired at-home COVID-19 test kits', Restrictions: 'Not considered medical waste' }, [NYC311_TRASH])],
  },
  {
    id: 'manual-waste-bin', name: 'Trash, recycling or compost bin', aliases: ['trash can', 'garbage can', 'recycling bin', 'compost bin', 'brown bin', 'old bin', 'broken bin', 'pail'],
    category: 'Household goods', subcategory: 'Other household items',
    rules: [
      rule('manual-waste-bin-mgp', 'MGP Recycling', 'conditional', {
        Conditions: 'Bins made mostly of plastic or metal',
        Preparation: 'Set the bin out with your recycling, upside down, with a note saying it should be collected with recycling.',
      }, [NYC311_TRASH]),
      rule('manual-waste-bin-trash', 'Regular Trash', 'conditional',
        { Conditions: 'Other cans, pails and containers that are not recyclable' }, [NYC311_TRASH]),
    ],
  },
  { ...trash('manual-american-flag', 'American flag', ['flag', 'US flag', 'United States flag'],
    'NYC has no specific sanitation rules for American flags.'), category: 'Household goods' },
  // ---- Plastic items that can't be recycled
  trash('manual-binder', '3-ring binder', ['binder', 'ring binder', 'three ring binder'],
    'If you can separate them, the metal rings can go in the blue recycling bin. The plastic binder goes in the trash.'),
  trash('manual-shower-curtain', 'Shower curtain', ['shower liner', 'shower curtain liner']),
  trash('manual-plastic-film', 'Plastic wrap and film', ['plastic wrap', 'plastic film', 'cling wrap', 'saran wrap', 'shrink wrap', 'wrapper', 'plastic wrapper']),
  trash('manual-dvd', 'DVD or Blu-ray disc', ['DVD', 'DVDs', 'Blu-ray', 'disc', 'video game disc'],
    'Working discs can be donated or resold instead.'),
  trash('manual-floppy', 'Floppy disk', ['computer disk', 'diskette', 'disk', 'zip disk']),
  trash('manual-vinyl', 'Vinyl record', ['record', 'records', 'LP', 'vinyl'],
    'Playable records can be donated or resold instead.'),
  trash('manual-chemical-container', 'Container that held dangerous chemicals', ['chemical container', 'corrosive container', 'bleach container', 'pesticide container', 'drain cleaner bottle'],
    'Only put it in the trash when it is completely empty. If chemicals are left inside, bring it to a SAFE Disposal Event.',
    [rule('manual-chemical-container-safe', 'SAFE Disposal Event', 'conditional', { Conditions: 'Container still has chemicals inside' }, [DSNY_SAFE])]),
  trash('manual-lighter', 'Lighter', ['lighters', 'bic lighter', 'cigarette lighter', 'disposable lighter', 'pocket lighter'],
    'Make sure it is completely empty of fuel. Lighters are a fire hazard in recycling trucks.',
    [rule('manual-lighter-safe', 'SAFE Disposal Event', 'conditional', { Conditions: 'Lighter still has fuel in it' }, [DSNY_SAFE])]),
  trash('manual-pen', 'Pen', ['pens', 'ballpoint pen', 'gel pen', 'highlighter']),
  trash('manual-pvc-pipe', 'PVC pipe', ['pvc', 'plastic pipe', 'pvc pipes'],
    'Cut pipes so they are no longer than 4 feet.'),
  trash('manual-six-pack-rings', 'Six-pack rings', ['soda rings', 'beer rings', 'can rings', 'six pack rings', 'plastic rings from cans'],
    'Snip each ring before throwing them away so they cannot trap wildlife.'),
  trash('manual-foam', 'Foam (Styrofoam) items', ['styrofoam', 'foam', 'foam cup', 'foam egg carton', 'foam tray', 'packing peanuts', 'foam packing peanuts', 'polystyrene', 'foam takeout container', 'foam sporting equipment']),
  trash('manual-umbrella', 'Umbrella', ['umbrellas', 'broken umbrella']),

  // ---- Plastic items that can be recycled
  recycle('manual-plastic-appliance', 'Small plastic appliance (non-electronic)', ['plastic appliance', 'plastic fan', 'plastic coffee maker'],
    'Electronics such as computers, TVs, printers and phones cannot go in recycling. Use e-waste recycling for those.'),
  recycle('manual-plastic-furniture', 'Plastic furniture', ['plastic chair', 'lawn chair', 'plastic table', 'patio furniture', 'bulk plastic'],
    'Large rigid plastic items can be set out next to your recycling bin.'),
  recycle('manual-plastic-pail', 'Plastic pail', ['pail', 'plastic pail']),
  recycle('manual-satellite-dish', 'Satellite dish', ['satellite dishes', 'dish antenna']),
  recycle('manual-nonfood-container', 'Rigid plastic non-food container', ['shampoo bottle', 'detergent bottle', 'soap bottle', 'lotion bottle', 'cleaning spray bottle', 'non-food container'],
    'Empty it out first.'),

  // ---- Wheelchairs. The id 'wheelchair' matches its guide page in guides.js (the repair shops).
  {
    id: 'wheelchair', name: 'Wheelchair', category: 'Household goods', subcategory: 'Mobility equipment',
    aliases: ['wheelchairs', 'wheel chair', 'power chair', 'power wheelchair', 'mobility scooter', 'walker', 'rollator'],
    rules: [
      // Shown first, so people throwing out a broken chair see that it can be fixed.
      { ...rule('manual-wheelchair-repair', 'Repair', 'recommended',
        { 'Broken?': 'Before you throw it out, a repair is often faster and cheaper than a new chair. These shops repair manual and power wheelchairs, and several accept Medicare, Medicaid or private insurance. Some offer free repairs. Call ahead to confirm hours, cost and insurance.' },
        []), sites: WHEELCHAIR_REPAIR },
      rule('manual-wheelchair-donate', 'Donate', 'conditional',
        { Conditions: 'Working, clean and safe to use' },
        [['https://www.nyc.gov/assets/donate/site/home', 'donateNYC']]),
      rule('manual-wheelchair-bulk', 'Bulk Collection', 'conditional',
        { Conditions: 'Cannot be repaired or reused', Preparation: 'Remove the battery from a power chair and recycle it separately. Set the metal frame out as a bulk metal item.' },
        [['https://portal.311.nyc.gov/article/?kanumber=KA-02013', 'Rules for Recycling Metal']]),
    ],
  },
]

// Extra search names for items that already exist in the generated data (matched by item name).
export const EXTRA_ALIASES = {
  'E-bike battery': ['ebike battery', 'electric bike battery'],
  'Button-cell battery': ['coin battery', 'coin cell battery'],
  'Sports ball': ['basketball', 'soccer ball', 'football', 'yoga ball', 'exercise ball', 'ball', 'balls', 'volleyball', 'tennis ball'],
  'Fruit pouch': ['juice pouch', 'baby food pouch', 'squeeze pouch', 'yogurt pouch', 'food pouch', 'drink pouch'],
  'Toothpaste tube': ['lotion tube', 'cosmetics tube', 'squeeze tube', 'tube', 'tubes'],
  'CD': ['compact disc', 'CDs', 'music cd'],
  'Cassette tape': ['cassette', 'cassettes'],
  'VHS tape': ['VHS', 'videotape', 'video tape'],
  Luggage: ['suitcase', 'suitcases'],
  Marker: ['markers', 'sharpie'],
  'Juice box': ['drink box', 'juice carton'],
  'Rigid plastic food container': ['tupperware', 'yogurt container', 'deli container', 'hummus container', 'takeout container', 'dairy tub', 'cookie tray', 'plastic container'],
  'Clamshell package': ['blister pack', 'blisterpak', 'acetate box', 'plastic packaging'],
  'Rigid plastic lid': ['plastic cap', 'bottle cap', 'plastic lid'],
  'Plastic toy': ['large plastic toy'],
  'Plastic plate': ['plates'],
  'Plastic hanger': ['hanger', 'hangers'],
  'Landline telephone': ['telephone', 'home phone', 'cordless phone'],
}

// The generated items plus the ones above (used by the site and by the AI lookup).
export function withManualItems(items) {
  const names = new Set(items.map(item => item.name.toLowerCase()))
  const extended = items.map(item => EXTRA_ALIASES[item.name]
    ? { ...item, aliases: [...new Set([...item.aliases, ...EXTRA_ALIASES[item.name]])] }
    : item)
  return [...extended, ...MANUAL_ITEMS.filter(item => !names.has(item.name.toLowerCase()))].map(withDsnyGuidance)
}
