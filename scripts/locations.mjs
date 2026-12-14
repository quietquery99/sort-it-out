import { changes } from './location-edits.mjs'
// Export a single row per public listing and compute district coverage offline.
import { createServer } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { evidence, evidenceLabels } from '../src/lib/evidence.js'
import { sourceLink } from '../src/data/shopDirectory.js'
const server = await createServer({ configFile:false, optimizeDeps:{noDiscovery:true}, mode:'production', server:{middlewareMode:true,hmr:false,ws:false} })
const load = n => server.ssrLoadModule('/src/'+n+'.js')
const json = n => JSON.parse(readFileSync('src/data/'+n+'.generated.json'))
const join = a => [...new Set(a.filter(Boolean))].join(' | ')
try {
  const {mapDirectory,browseMethods,mapSections,textilesSource,electronicsSource} = await load('data/mapPlaces')
  const {datasets} = await load('data/mapFacets')
  const {areaAt,decodeAreas} = await load('lib/collectionAreas')
  const boundaries = decodeAreas(json('collection-boundaries'))
  const {areas,districts} = json('collection')
  const measures = {give:'Donation or resale',repair:'Repair',recycle:'Recycling','take-back':'Take-back',compost:'Compost',bins:'Smart bins'}
  const coverage = Object.fromEntries(Object.keys(districts).map(k=>[k,Object.fromEntries(Object.values(measures).map(m=>[m,0]))]))
  const shops = json('shop-directory').shops, textiles = json('textiles-directory')
  const importing = process.argv[2]==='--import'
  let edits
  if (importing) {
    const ids = new Set(mapDirectory(shops,textiles,undefined,{}).map(r=>r.key))
    edits = changes(readFileSync(process.argv[3],'utf8'),ids)
    console.log('Marked rows:',Object.keys(edits).length,'Paused:',Object.values(edits).filter(e=>e.paused).length)
  }
  const rows = mapDirectory(shops,textiles,undefined,edits)
  const fallback = {'dsny-textiles':textilesSource,electronics:electronicsSource,scraps:'https://data.cityofnewyork.us/d/if26-z6xq'}
  const data = [['Action','Location','Street address','Borough','ZIP','Phone','Hours','Website','Services','Category','Accepted items / service notes','Evidence','Source page','Checked on','Latitude','Longitude','District','Dataset','Status','Record ID']]
  for (const {key,site:p,services:ss,mapped,aliasOf} of rows) {
    const status = evidence(p,ss), ids = [...new Set(ss.flatMap(s=>s.browseMethod))]
    const district = mapped && areas[areaAt(boundaries,[p.lat,p.lng])]?.code
    if (coverage[district] && !aliasOf && !p.closed && !p.programOnly && status!=='license' && !(p.checked && status==='contact')) {
      if (p.type === 'Smart Composting Bin' && ids.includes('compost')) coverage[district]['Smart bins']++
      for (const id of ids) if (measures[id] && ss.some(s=>s.browseMethod===id && !s.licenseOnly)) coverage[district][measures[id]]++
    }
    const links = ss.flatMap(s=>[...(s.site?.sources||[]),...(s.records||[]).map(r=>sourceLink(r)[0])])
    const sections = ss.flatMap(s=>s.items.flatMap(i=>i.sections)).filter(x=>mapSections.includes(x))
    data.push(['',p.name,p.address||p.nta,p.borough,p.zip,p.phone,p.hours||p.serviceHours?.join(' '),p.website,
      join(ids.map(id=>browseMethods.find(m=>m.id===id)?.label||id)),join(sections)||'Unspecified',
      aliasOf ? `Duplicate pin. Edit ${aliasOf} for this branch.` : p.serviceNotes || join(ss.flatMap(s=>[s.material,...s.items.map(i=>i.detail)]))||p.accepts||'Contact first',evidenceLabels[status],
      p.listing || p.reviewSource || links.find(x=>/^https?:/.test(x)) || p.website || fallback[ss[0].datasets[0]],p.confirmationDate || p.checked || p.verified,p.lat,p.lng,district||'',
      join([...ss.flatMap(s=>s.datasets.map(id=>datasets[id])),
        p.listing && 'Business directory', p.listing && p.reviewSource,
        p.directoryId && 'Overture Places Nov 2026 (cdla.dev/permissive-2-0/) · GERS '+p.directoryId,
        p.hoursSource?.startsWith('https://www.openstreetmap.org/') && '© OpenStreetMap contributors · '+p.hoursSource])||'Donation Sites tab',
      p.eventEnded?'Event ended':p.closed?'Closed':p.programOnly?'Program':mapped?'Mapped':'Contact only',key])
  }
  if (new Set(rows.map(r=>r.key)).size!==rows.length) throw Error('Duplicate location key')
  writeFileSync('src/data/coverage.generated.json',JSON.stringify(coverage)+'\n')
  if (importing) writeFileSync('src/data/location-edits.json',JSON.stringify(edits,null,2)+'\n')
  else if (process.argv[2]) writeFileSync(process.argv[2],JSON.stringify(data.map(row=>row.map(v=>String(v??'').replace(/\s+/g,' ').trim()))))
  console.log(rows.length, 'listings,',Object.keys(coverage).length,'districts',coverage.BK01)
} finally { await server.close() }
