// Public-facing operator policies checked on this date. Each rule applies only
// to the named branches and guide items. The hours are for the listed service.
const reviewed = '2026-12-12'
const beaconsPolicy = 'https://beaconscloset.com/pages/in-store-buy-sell-trade-faqs'
const beaconsLocations = 'https://beaconscloset.com/pages/locations'
const brooklynRepair = 'https://www.ubreakifix.com/locations/downtownbrooklyn'
const queensRepair = 'https://www.ubreakifix.com/locations/collegepoint'
const bookPolicy = 'https://bookculture.com/sell-us-your-books'
const bookLocation = 'https://bookculture.com/locations'
const academy = 'https://www.academy-records.com/'
const geoSearch = 'https://geosearch.planninglabs.nyc/v2/search'

const repairBranches = [
  {
    id: 'operator-ubreakifix-downtown-brooklyn', name: 'uBreakiFix (Downtown Brooklyn)',
    address: '392 Court St, Brooklyn, NY 11231', borough: 'Brooklyn',
    lat: 40.680917, lng: -73.996822, coordinateSource: geoSearch,
    phone: '929-324-0277', hours: 'Monday–Saturday 10 AM–7 PM. Closed Sunday.',
    website: brooklynRepair, sources: [brooklynRepair],
  },
  {
    id: 'operator-ubreakifix-college-point', name: 'uBreakiFix (College Point)',
    address: '132-07 14th Ave, Queens, NY 11356', borough: 'Queens',
    lat: 40.787497, lng: -73.835719, coordinateSource: geoSearch,
    phone: '718-662-8414', hours: 'Monday–Saturday 10 AM–7 PM. Call for Sunday hours.',
    website: queensRepair, sources: [queensRepair],
  },
]

const beaconsHours = 'Store hours daily 11 AM–8 PM. The buying queue can close early.'
const beaconBranches = [
  {
    id: 'operator-beacons-greenpoint', name: "Beacon's Closet (Greenpoint)",
    address: '74 Guernsey St, Brooklyn, NY 11222', borough: 'Brooklyn',
    phone: '718-486-0816', hours: beaconsHours,
  },
  {
    id: 'operator-beacons-bushwick', name: "Beacon's Closet (Bushwick)",
    address: '23 Bogart St, Brooklyn, NY 11206', borough: 'Brooklyn',
    phone: '718-417-5683', hours: beaconsHours,
  },
  {
    id: 'operator-beacons-park-slope', name: "Beacon's Closet (Park Slope)",
    address: '92 5th Ave, Brooklyn, NY 11217', borough: 'Brooklyn',
    phone: '718-230-1630', hours: 'Store hours Monday–Friday noon–8 PM, Saturday–Sunday 11 AM–8 PM. The buying queue can close early.',
  },
  {
    id: 'operator-beacons-manhattan', name: "Beacon's Closet (Manhattan)",
    address: '10 W 13th St, New York, NY 10011', borough: 'Manhattan',
    lat: 40.735509, lng: -73.995086, coordinateSource: geoSearch,
    phone: '917-261-4863', hours: beaconsHours,
  },
].map(branch => ({ ...branch, website: beaconsPolicy, sources: [beaconsPolicy, beaconsLocations] }))

const bookBranch = {
  id: 'operator-book-culture-112th', name: 'Book Culture (112th Street)',
  address: '536 West 112th St, New York, NY 10025', borough: 'Manhattan',
  lat: 40.804887, lng: -73.964998, coordinateSource: geoSearch,
  phone: '212-865-1588', hours: 'Book buying Monday–Saturday noon–4 PM.',
  website: bookPolicy, sources: [bookPolicy, bookLocation],
}
const recordBranch = {
  id: 'operator-academy-records-flatiron', name: 'Academy Records & CDs (Flatiron)',
  address: '12 West 18th Street, New York, NY 10011', borough: 'Manhattan',
  lat: 40.738814, lng: -73.993042, coordinateSource: geoSearch,
  phone: '212-242-3000', email: 'academylpcd@gmail.com',
  hours: 'Store hours Monday noon–6 PM, Tuesday–Thursday and Sunday noon–7 PM, Friday–Saturday noon–8 PM. Call before bringing a collection.',
  website: academy, sources: [academy],
}

const scrapPolicy = 'https://fabscrap.org/recycling-for-individuals'
const scrapBranch = 'https://fabscrap.org/contact'
const bigReuse = 'https://bigreuse.org/pages/donate-materials'
// Remote services have an application link, never a fictitious walk-in pin.
const remote = (id, itemIds, method, title, summary, url) => ({
  id, itemIds, method, title, summary, sites: [], reviewed: '2026-12-14',
  details: { Conditions: summary }, sources: [[url, title]],
})
const apparel = ['ITEM_12d264de09a5','ITEM_8218f3d6780a','donation-jeans']
const computers = ['ITEM_5eec0dc419aa','ITEM_8abbbcb0d71e','ITEM_5bed85bd69a5']
const offerings = [
  remote('bike-repair',['ITEM_d29af8a2e160'],'Repair','Check bicycle repair shops',
    'Ask about the specific repair and an estimate first. Directory listings do not guarantee a service.',
    'https://www.bike.nyc/recycleabicycle/'),
  remote('building-electronics', [...computers,'ITEM_452192f5c9f4','ITEM_ba70e1dacc17','ITEM_a031eda273ac'],
    'Appointment-Based Collection','Request ecycleNYC through your building',
    'In buildings with 10 or more apartments, ask management to enroll or schedule electronics pickup from the building collection area.',
    'https://www.nyc.gov/site/dsny/what-we-do/programs/ecyclenyc.page'),
  remote('housing-works', ['ITEM_d32ce7bf0277','ITEM_351c77d37185','ITEM_0d4fc4a78d37','ITEM_3d7eb3d3dab1'],
    'Private Collection','Request Housing Works furniture pickup',
    'Submit photos of at least five pieces in excellent condition for review. Fees apply. Excludes office furniture, damage and stained upholstery.',
    'https://www.housingworks.org/donate/furniture-pickup'),
  remote('building-textiles',apparel,'Appointment-Based Collection','Request building textile collection',
    'Ask building management about a refashionNYC collection bin and scheduled emptying. Confirm participation before leaving clothing.',
    'https://www.nyc.gov/site/dsny/what-we-do/programs/refashionnyc.page'),
  remote('patagonia',apparel,'Repair','Request a Patagonia repair',
    'For clean Patagonia garments only. Start a mail-in repair and review shipping charges and repair eligibility.',
    'https://www.patagonia.com/start-repair/'),
  remote('apple-return',[...computers,'ITEM_c339fb7706a7'],'Specialized Recycling','Check Apple recycling',
    'Check your model for trade-in or recycling with Apple. Back up and erase your personal data before handing over the device.',
    'https://www.apple.com/shop/trade-in'),
  {
    id: 'big-reuse-sofa', itemIds: ['ITEM_d32ce7bf0277'], method: 'Donate', title: 'Donate a new sofa',
    summary: 'Big Reuse in Gowanus considers new sofas only. Contact the donation team first.',
    details: {
      Conditions: 'Clean, undamaged new sofas only. Used couches and upholstered cushions are excluded.',
      Preparation: 'Email donate@bigreuse.org before moving large furniture. Use the Gowanus location for furniture.',
    },
    sites: [{ id: 'big-reuse-gowanus', name: 'BigReuse', address: '1 12th St, Brooklyn, NY 11215', borough: 'Brooklyn',
      hours: 'Daily 10 AM–5 PM for donations', email: 'donate@bigreuse.org', website: bigReuse, sources: [bigReuse] }],
    sources: [[bigReuse, 'Big Reuse furniture guidelines']],
  },
  {
    id: 'fabscrap-fabric', itemIds: ['ITEM_ad2a542c84c7'], method: 'Textile Recycling', title: 'Drop off unused fabric, including bolts',
    summary: 'FABSCRAP in Brooklyn takes unused fabric, from sewing scraps to whole bolts and long yardage. Drop-offs cost $2 per pound.',
    details: {
      Conditions: 'Unused fabric, trims, leather hides and yarn cones that are clean, unstained and odor-free. Staff may waive the fee for fabric they can reuse, such as pieces of 2 yards or more.',
      Preparation: 'Book a drop-off appointment online, then bring fabric to Brooklyn Army Terminal, Building B, Unit 5H-3.',
      Limits: 'Up to 50 lb per visit. For more, email service@fabscrap.org. There is no pickup for individuals.',
      Restrictions: 'No used clothing, shoes, bedding, curtains, towels or table linens.',
    },
    sites: [{ id: 'fabscrap-brooklyn', name: 'FABSCRAP', address: '140 58th Street, Brooklyn NY 11220', borough: 'Brooklyn',
      hours: 'Tuesday–Saturday 9 AM–5 PM', phone: '929-441-6484', website: scrapBranch, sources: [scrapPolicy, scrapBranch] }],
    sources: [[scrapPolicy, 'FABSCRAP fees and exclusions'], [scrapBranch, 'Warehouse directions']],
  },
  {
    id: 'ubreakifix-device-repair', itemIds: [...computers, 'ITEM_c339fb7706a7'], method: 'Repair',
    details: {
      Conditions: 'Ask the store to assess the model and damage. Walk in or schedule an appointment.',
      Preparation: 'Back up personal data and remove accessories before taking the device in.',
      Restrictions: 'Check the estimate before authorizing work. More complex diagnostics can carry a fee.',
    },
    sites: repairBranches, sources: [[brooklynRepair, 'Downtown Brooklyn repair services'], [queensRepair, 'College Point repair services']],
  },
  {
    id: 'ubreakifix-recycle', itemIds: ['ITEM_5eec0dc419aa', 'ITEM_c339fb7706a7'], method: 'Electronics Recycling',
    title: 'Recycle at uBreakiFix', reviewed: '2026-12-14',
    summary: 'These two shops list phone and laptop recycling. Call to confirm your device and condition.',
    details: { Preparation: 'Back up and erase personal data first.' },
    sites: repairBranches, sources: [brooklynRepair, queensRepair].map(url=>[url+'/tech-recycling','Branch recycling policy']),
  },
  {
    id: 'beacons-clothing-buyback', itemIds: ['ITEM_12d264de09a5'], method: 'Resell',
    details: {
      Conditions: 'Buyers assess gently used adult clothing for style, condition, season and local demand. They offer payment or store credit for selected pieces.',
      Preparation: 'Arrive early with identification accepted under the seller policy. Staff assess items in arrival order.',
      Restrictions: 'Sellers must be 18 or older. Children’s clothes and jewelry are excluded. Same-day assessments depend on the queue.',
      'Quantity or size': 'Up to 50 items per seller.',
    },
    sites: beaconBranches, sources: [[beaconsPolicy, 'Clothing buying policy'], [beaconsLocations, 'Branch locations and store hours']],
  },
  {
    id: 'book-culture-book-buyback', itemIds: ['ITEM_6aa3e0d3572b', 'ITEM_6640fbcd563f'], method: 'Resell',
    details: {
      Conditions: 'The 112th Street buying desk considers recent literary fiction, nonfiction and current academic works in good condition. Its guidelines favor paperbacks from the last 15 years and hardcovers from the last year.',
      Preparation: 'Bring a government or university photo ID during buyback hours. Stay in the store during assessment and take unpurchased books home.',
      Restrictions: 'Check the buyer’s exclusions, including children’s and young adult books, cookbooks, art monographs and damaged copies.',
      'Quantity or size': 'Discuss batches of more than 30 books with the store in advance.',
    },
    sites: [bookBranch], sources: [[bookPolicy, 'Book buying criteria'], [bookLocation, '112th Street buying hours']],
  },
  {
    id: 'academy-media-buyback', itemIds: ['ITEM_21e721c35a58', 'manual-dvd', 'manual-vinyl'], method: 'Resell',
    details: {
      Conditions: 'The Flatiron shop buys selected used music CDs, vinyl LPs and movies on DVD or Blu-ray.',
      Preparation: 'For collections of 1–100 items, call the shop first. For larger lots or estates, submit its collection form and provide photos if requested.',
      Restrictions: 'The buyer evaluates titles and condition before making an offer.',
    },
    sites: [recordBranch], sources: [[academy, 'Media buying policy and store hours']],
  },
]

const normalized = text => (text || '').toLowerCase().replace(/['’]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
const street = address => normalized(address?.split(',')[0]).replace(/\bavenue\b/g, 'ave').replace(/\bstreet\b/g, 'st')
  .replace(/\bwest\b/g, 'w').replace(/\b(\d+)(?:st|nd|rd|th)\b/g, '$1')
const operator = name => normalized(name?.split('(')[0])

function resolveBranch(branch, directorySites) {
  const match = directorySites.find(site => !site.sample && street(site.address) === street(branch.address) &&
    operator(site.name) === operator(branch.name) && normalized(site.borough) === normalized(branch.borough))
  const site = { ...branch, id: match?.id || branch.id, verified: reviewed }
  if (!Number.isFinite(site.lat) && Number.isFinite(match?.lat) && Number.isFinite(match?.lng)) {
    site.lat = match.lat
    site.lng = match.lng
    site.coordinateSource = match.source
  }
  return site
}

export function getOperatorServices(directorySites) {
  return offerings.map(offering => ({
    ...offering, status: 'conditional', reviewed: offering.reviewed || reviewed,
    sites: offering.sites.map(branch => resolveBranch(branch, directorySites)),
  }))
}
