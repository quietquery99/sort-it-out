// Downloads the New York Cares Coat Drive collection sites in Brooklyn and saves them to
// src/data/coat-drive.json (shown on the Map and on the Donate page for coats).
//
// Run it again to refresh the list while the drive is on:   node scripts/build-coat-drive.mjs
//
// Where the data comes from: the Coat Drive Drop-Off Map (https://www.newyorkcares.org/coat-drive/map)
// loads its sites from /api/map/coat_drive. That feed has the name, map point, dates and borough;
// each site's own page (/coat-drive/collection/<id>) adds the street address, phone and hours.

import { writeFileSync } from 'node:fs'

const BASE = 'https://www.newyorkcares.org'
const BOROUGH = 'Brooklyn'
const OUT = new URL('../src/data/coat-drive.json', import.meta.url)

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SHORT = { Sunday: 'Sun', Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat' }

const get = async (path, type) => {
  const res = await fetch(BASE + path, { headers: { 'User-Agent': 'Mozilla/5.0 (coat drive site list)' } })
  if (!res.ok) throw new Error(`${res.status} for ${path}`)
  return type === 'json' ? res.json() : res.text()
}
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
const field = (html, cls) => { const m = html.match(new RegExp(`class="coat-drive-collection__${cls}"[^>]*>([\\s\\S]*?)</(div|a)>`)); return m ? text(m[1]) : '' }

// "#CD26", "CD26" are the drive's internal tags, not part of the name.
const cleanName = name => name.replace(/\s*#?CD26\b/gi, '').replace(/\s+/g, ' ').trim()

// Day-by-day hours → "Mon–Fri 10 AM–4 PM; Sat 11 AM–2 PM".
function hoursSummary(html) {
  const rows = [...html.matchAll(/<dt>\s*(\w+)\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)]
    .map(([, day, dd]) => [day, text((dd.match(/hours-time">([\s\S]*?)<\/span>/) || [, ''])[1]).replace(/ – /g, '–')])
  const open = new Map(rows.filter(([, h]) => h && h !== 'Closed'))
  const groups = []
  for (const day of [...DAYS.slice(1), 'Sunday']) {   // Monday first
    const h = open.get(day)
    const last = groups.at(-1)
    if (h && last && last.h === h && last.end === DAYS[(DAYS.indexOf(day) + 6) % 7]) last.end = day
    else if (h) groups.push({ start: day, end: day, h })
  }
  const days = g => g.start === 'Monday' && g.end === 'Sunday' ? 'Every day' : `${SHORT[g.start]}${g.end !== g.start ? '–' + SHORT[g.end] : ''}`
  return groups.map(g => `${days(g)} ${g.h.replace(/:00 /g, ' ')}`).join('; ')
}

// A few end dates in the feed are a year off (e.g. ends 2026-02-28 but starts 2026-11-23).
function fixEnd(start, end) {
  if (!start || !end || end >= start) return end
  return String(Number(end.slice(0, 4)) + 1) + end.slice(4)
}

const feed = await get('/api/map/coat_drive', 'json')
const wanted = feed.features.filter(f => f.properties.borough === BOROUGH)
console.log(`${feed.features.length} sites in the feed, ${wanted.length} in ${BOROUGH}`)

const sites = []
for (const f of wanted) {
  const p = f.properties, item = p.items[0]
  const html = await get(item.url)
  const phone = (html.match(/href="tel:([^"]*)"/) || [, ''])[1]
  sites.push({
    id: `coat-${item.id}`,
    layer: 'coat',
    name: cleanName(item.title || p.title),
    borough: BOROUGH, cd: '', nta: '',
    address: field(html, 'address'),
    hours: hoursSummary(html),
    accepts: 'New, clean or gently used coats',
    description: field(html, 'description'),
    phone: /\d{3}/.test(phone) ? phone : '',
    start: item.start_date,
    end: fixEnd(item.start_date, item.end_date),
    website: BASE + item.url,
    lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
    source: 'New York Cares Coat Drive',
  })
  await new Promise(r => setTimeout(r, 300))   // be gentle with their server
}

sites.sort((a, b) => a.name.localeCompare(b.name))
writeFileSync(OUT, JSON.stringify(sites, null, 2) + '\n')
console.log(`Saved ${sites.length} sites to src/data/coat-drive.json`)
