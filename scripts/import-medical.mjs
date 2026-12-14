import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const url = 'https://data.cityofnewyork.us/resource/edk2-vkjh.json?$limit=4000'
const rows = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) : await (await fetch(url)).json()
const sites = { sharps: [], medication: [] }
const keys = new Set()
for (const r of rows) {
  const kind = { 'SYRINGE/SHARPS Drop-off': 'sharps', 'PHARMACEUTICALS Drop-off': 'medication' }[r.site_type]
  const lat = Number(r.latitude), lng = Number(r.longitude)
  const address = r.address?.replace(/\s+/g, ' ').trim()
  if (!kind || !r.sitename || !address || !(lat > 40.45 && lat < 40.95 && lng > -74.3 && lng < -73.68)) throw Error('Review ' + r.sitename)
  const key = kind + '-' + createHash('sha256').update(address.toLowerCase()).digest('hex').slice(0,12)
  if (keys.has(key)) throw Error('Review duplicate ' + address)
  keys.add(key)
  sites[kind].push({ id: key, name: r.sitename.trim(), address, lat, lng, borough: r.borough, zip: r.zipcode,
    phone: r.phonenum, hours: r.days_hours, notes: r.notes ? [r.notes] : [] })
}
for (const records of Object.values(sites)) {
  if (records.length < 100) throw Error('Incomplete medical export')
  records.sort((a,b) => a.id.localeCompare(b.id))
}
writeFileSync('src/data/medical.generated.json', JSON.stringify(sites) + '\n')
