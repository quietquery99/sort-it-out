import review from './brooklyn.generated.json'

// A permit or a business phone can identify a contact, never item acceptance.
const vehicleTypes = {
  RS:'vehicle repairs', RSB:'auto body repairs', ISP:'public vehicle inspections', TRS:'vehicle transport',
  DLW:'wholesale dealing', DIS:'vehicle dismantling', DLU:'used cars', ATV:'ATV sales',
  IVC:'itinerant vehicles', SCC:'scrap collection', SCP:'scrap processing', DLB:'boat sales', ABK:'auto brokerage',
}
const phone = 'Mobile phone'
const devices = [phone,'Tablet','Laptop','Desktop computer']
const kiosk = 'Phone and iPod buyback. Bring a state-issued ID and meet the age requirement. The kiosk assesses the device and offer. Call ecoATM support to check availability.'
const policies = {
  kiosk: [kiosk+' No tablets at this kiosk.',[phone]],
  tablet: [kiosk+' This kiosk also lists tablets.',[phone,'Tablet']],
  tm: ['Phone trade-in for credit after appraisal. Check model eligibility and account requirements first.',[phone]],
  att: ['Device trade-in. Check phone eligibility, condition and promotion terms with the store.',[phone]],
  vz: ['Phone trade-in. Start with Verizon and select store drop-off if offered. Confirm the branch before visiting.',[phone]],
  spectrum: ['Phone trade-in with a new device purchase. Ask about device eligibility and appraisal.',[phone]],
  games: ['Select games, consoles and devices for trade-in. Check current trade values and bring the required components. Confirm store participation.', ['Video game console']],
  best: ['Geek Squad computer and tablet service by appointment. Trade-in eligibility varies by device and store. Check the quote and bring ID and accessories.',[],['Laptop','Desktop computer','Tablet']],
  books: ['Buys manga and Japanese collectibles at Japan Village, 2nd floor. Trading cards and Japanese retro games are for sale only. Confirm condition and quantity first.',['Manga','Japanese collectibles']],
  gem: ['Gold buying and pawn appraisals. Call to confirm eligible items, ID and appraisal hours. A pawn loan is separate from an outright sale.',['Gold']],
  geek: ['Computer, phone and tablet repair. Walk in or book an appointment. Ask about parts and costs.',[],devices],
  geekSale: ['This shop lists repair services. Confirm any resale or buyback directly before bringing an item.'],
  ub: ['Phone and computer repairs. Walk in or schedule a diagnostic. Confirm parts and turnaround time.',[],[phone,'Laptop','Desktop computer']],
  staples: ['Tech services and recycling. Confirm accepted devices, limits, repair options and fees with the store. Resale is unconfirmed.'],
  closed: ['The operator lists this branch as permanently closed.'],
}
const terms = {
  kiosk:'https://www.ecoatm.com/pages/frequently-asked-questions/', tablet:'https://www.ecoatm.com/pages/frequently-asked-questions/',
  games:'https://www.gamestop.com/trade/', tm:'https://www.t-mobile.com/devices/phone-trade-in/',
  att:'https://www.att.com/deals/phone-trade-in/', vz:'https://www.verizon.com/support/trade-in-program-faqs/',
  best:'https://www.bestbuy.com/site/best-buy-trade-in/trade-in-faqs/pcmcat257100050022.c?id=pcmcat257100050022',
  staples:'https://www.staples.com/stores/recycling', geek:'https://www.geekshopinc.com/',
}

export function brooklynReview({key,site,services}) {
  const r = review.rows[key]
  if (!r || site.borough !== 'Brooklyn' || r.address !== site.address || r.zip !== site.zip ||
    !services.every(s=>s.source==='shop' && s.records.every(id=>id.startsWith('dcwp-')))) return
  const info = { checked:review.checked, phone:r.phone || r.listingPhone || r.directoryPhone || site.phone }
  if (r.name) info.name = r.name
  if (r.facility) {
    info.reviewSource = 'https://data.ny.gov/resource/nhjr-rpi2.json?facility='+r.facility
    info.serviceNotes = 'NYS DMV registration covers '+r.types.map(t=>vehicleTypes[t]).join(', ')+'. Public intake of goods or parts is unverified. Call before visiting.'
  }
  // Secondary sources can describe a shop, but cannot certify intake or promote its rank.
  if (r.directory || r.osm || r.listing) {
    const scope = r.kind && 'Directory category: '+r.kind+'.'
    const contact = info.serviceNotes || 'Call to verify services, accepted items and fees before visiting.'
    return { ...info, directoryId:r.directory, hoursSource:r.osm, listing:r.listing,
      hours:r.hours && r.hours+(r.osm ? ' (community listing, confirm first)' : ' (directory hours, confirm first)'),
      serviceNotes:[scope,r.directoryPhone && 'Phone from Overture Places.',
        r.listingPhone && 'Phone from business directory.',contact].filter(Boolean).join(' ') }
  }
  if (!r.policy && !r.notes) return info
  const [notes,resale,repair] = policies[r.policy] || [r.notes,r.resale,r.repair]
  for (const s of services) {
    const items = s.method === 'repair' ? repair : resale
    s.licenseOnly = !items?.length && (['tm','best'].includes(r.policy) || !!(r.repair || r.resale))
    if (items?.length) {
      const section = r.section || (['gem','books'].includes(r.policy) ? 'Household goods' : 'Electronics')
      s.family = section === 'Household goods' ? section : 'Electronics & appliances'
      s.listed = items.map(detail=>({family:s.family, sections:[section], topic:detail, detail}))
    }
  }
  return { ...info, website:r.url, reviewSource:r.closed ? r.terms : r.url, hours:r.hours,
    closed:r.policy==='closed' || !!r.closed || !!r.ended, eventEnded:r.ended,
    evidenceLevel:r.notes ? (repair || resale ? 'public' : 'contact') : (['geekSale','staples'].includes(r.policy) ? 'contact' : 'public'),
    policySource:r.terms || terms[r.policy], hoursSource:r.host,
    serviceNotes:[r.inside,notes,services.some(s=>s.licenseOnly && s.method==='repair') && 'Repair scope is unverified.'].filter(Boolean).join(' · ') }
}
