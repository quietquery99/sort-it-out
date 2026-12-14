import { parseCSV } from './csv.mjs'
import { createHash } from 'node:crypto'
import { evidenceLabels } from '../src/lib/evidence.js'

const methods = { Repair:'repair', Recycle:'recycle', 'Donate or resell':'donate', 'Take-back':'take-back' }
const sections = ['Electronics','Appliances','Household goods','Special waste','Food and yard']
const https = value => { try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password } catch { return false } }
const fingerprint = (name,addr) => (name+'|'+addr).toLowerCase().replace(/[^\p{L}\p{N}|]/gu,'')

export function changes(csv, original) {
  const [header,...rows] = parseCSV(csv)
  if (header?.[0]!=='Action' || header[19]!=='Record ID' || rows.length<original.size) throw Error('Download the full Locations tab.')
  const edits = {}, seen = new Set(), branches = new Set()
  for (const [i,row] of rows.entries()) {
    const [action,name,address,borough,zip,phone,hours,website,service,section,material,label,source,date,y,x,,,,key]=row.map(v=>v.trim())
    const invalid = msg => { throw Error('Locations row '+(i+2)+' — '+msg) }
    if (key && (!original.has(key) || seen.has(key))) invalid('Unknown or duplicate Record ID')
    if (key) seen.add(key)
    if (action==='Pause' && key) { edits[key]={paused:true}; continue }
    const identity = fingerprint(name,address)
    if (action==='Add' && branches.has(identity)) invalid('Duplicate branch')
    branches.add(identity)
    if (!action) continue
    if (!['Update','Add'].includes(action) || (action==='Add')===Boolean(key)) invalid('Check Action and Record ID')
    if (!name || !address || !['Brooklyn','Bronx','Manhattan','Queens','Staten Island'].includes(borough)) invalid('Check name, street address and borough')
    if (website && !https(website) || source && !https(source)) invalid('Use an HTTPS link')
    const lat=Number(y), lng=Number(x)
    if (!(lat>40.45 && lat<40.95 && lng>-74.3 && lng< -73.68)) invalid('Check NYC latitude and longitude')
    const evidenceLevel=Object.keys(evidenceLabels).find(k=>evidenceLabels[k]===label)
    const site={name,address,borough,zip,phone,hours,website,lat,lng,serviceHours:[],evidenceLevel}
    if (source) site.sources=[source]
    if (!evidenceLevel) invalid('Choose an evidence level')
    if (evidenceLevel==='confirmed') {
      if (!source || !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date || Date.parse(date)>Date.now()) invalid('Confirmation requires a source and valid date')
      Object.assign(site,{confirmationDate:date,confirmationSource:source})
    }
    if (key) edits[key]={site}
    else {
      if (!Object.hasOwn(methods,service) || !sections.includes(section) || !material || !source) invalid('Check service, category, accepted items and source')
      const id='local-'+createHash('sha256').update(identity).digest('hex').slice(0,16)
      edits[id]={site:{...site,id},method:methods[service],section,material}
    }
  }
  if (seen.size!==original.size) throw Error('Missing Record IDs. Keep the original rows.')
  return edits
}
