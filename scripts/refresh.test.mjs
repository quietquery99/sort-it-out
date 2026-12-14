import test, {after} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import {changes} from './location-edits.mjs'
import {evidence} from '../src/lib/evidence.js'
import {nextOccurrence} from '../src/lib/calendarDates.js'

const server = await createServer({configFile:false,optimizeDeps:{noDiscovery:true},mode:'production',server:{middlewareMode:true,ws:false,hmr:false}})
after(()=>server.close())
const load = n=>server.ssrLoadModule('/src/'+n+'.js')
const {guideItems:items,searchItems}=await load('data/disposal')
const {guideOptions,optionPlaces}=await load('lib/guideOptions')
const {rankByCondition,conditionGroup}=await load('lib/condition')
const {question}=await load('lib/quiz')
const {DISTRICTS,districtWaste}=await load('data/districts')
const {filterMap,mapDirectory}=await load('data/mapPlaces')
const lookup = name=>items.find(i=>i.name===name)
const data = n=>JSON.parse(readFileSync('src/data/'+n+'.generated.json'))
test('all published items yield exactly one listed, non-prohibited answer among the choices',()=>{
  assert.equal(items.length,349)
  for(const item of items) {
    const q=question(item)
    assert.ok(q?.tip && q.title,item.name)
    assert.deepEqual(q.options.filter(id=>item.methods.includes(id)),[q.answer],item.name)
    assert.ok(q.options.length>=2)
  }
})
for(const [name,first] of [['Laptop','repair'],['Desktop computer','repair'],['Clothing','repair'],['Sofa','collection']]) {
  test('condition reorders '+name+' without deleting restrictions or altering original results',()=>{
    const routes=guideOptions(lookup(name))
    assert.ok(conditionGroup(name))
    assert.equal(rankByCondition(routes,'damaged')[0].method,first)
    assert.equal(rankByCondition(routes,'usable')[0].method,'donate')
    assert.deepEqual(new Set(rankByCondition(routes,'damaged')),new Set(routes))
    assert.equal(rankByCondition(routes,''),routes)
  })
}
test('public wheelchair repair contacts stay available without invented coordinates',async()=>{
  const {contactOption,placeOptions}=await load('lib/sortyPlaces')
  const item=lookup('Wheelchair')
  assert.equal(placeOptions(item.id,'repair').length,0)
  assert.equal(contactOption(item.id,'repair').contacts.length,20)
})
test('a unique catalog alias reaches the same map branches as the preferred name',()=>{
  const rows=mapDirectory([],[])
  const keys=q=>filterMap(rows,{query:q}).results.map(r=>r.key)
  assert.ok(keys('portable computer').length)
  assert.deepEqual(keys('portable computer'),keys('Laptop'))
})
test('a pickup request never yields a walk-in pin',()=>{
  for(const name of ['Sofa','Clothing','Laptop']) {
    const opt=guideOptions(lookup(name)).find(o=>o.rule?.remote && o.method==='collection')
    assert.ok(opt?.rule.sources[0][0].startsWith('https://'))
    assert.deepEqual(optionPlaces(lookup(name),opt),[])
  }
})
test('switching districts changes report and keeps aligned month and request windows for all 59',()=>{
  const coverage=data('coverage')
  assert.equal(DISTRICTS.length,59)
  for(const d of DISTRICTS) {
    const w=districtWaste(d)
    assert.equal(w.history.length,24)
    assert.equal(w.history.at(-1).month,w.month)
    assert.equal(w.history.at(-12).month,w.start)
    assert.ok(w.history.every(h=>Math.abs(h.refuse+h.mgp+h.paper+h.organics-h.total)<0.3))
    assert.ok(w.calls>0 && Object.values(coverage[d.code]).every(n=>Number.isInteger(n)))
  }
  assert.notEqual(districtWaste(DISTRICTS[0]).total,districtWaste(DISTRICTS[1]).total)
})
test('a license or import date alone cannot establish intake',()=>{
  assert.equal(evidence({verified:'2026-12-14'},[{datasets:['dcwp-repair']}]),'license')
  assert.equal(evidence({},[{datasets:['osm']}]),'contact')
  assert.equal(evidence({},[{datasets:['sharps']}]),'public')
  assert.equal(evidence({confirmationDate:'2026-12-12',confirmationSource:'https://example.org'}),'confirmed')
})
test('the next event includes recurring and seasonal schedules, and advances after selection',()=>{
  const key=d=>d.toISOString().slice(0,10)
  const next=day=>nextOccurrence(new Date('2026-12-14T12:00'),day,[{date:'2026-12-18'}],
    [{schedule:{days:[2],from:4,to:10}},{schedule:{days:[3]}}],key).date
  assert.equal(next('2026-12-14'),'2026-12-16')
  assert.equal(next('2026-12-16'),'2026-12-18')
})
test('cached map searches preserve independent source, method and rule scope',()=>{
  const rows=mapDirectory([],[])
  const first=filterMap(rows,{query:'Laptop repair'})
  assert.equal(first.results.length,2)
  assert.equal(filterMap(rows,{query:'Laptop repair'}),first)
  assert.equal(filterMap(rows,{query:'Laptop repair',scope:()=>false}).results.length,0)
  assert.equal(filterMap(rows,{query:'Laptop repair',borough:'Brooklyn'}).results.length,1)
  assert.deepEqual(searchItems(items,'针头').map(i=>i.name),['Household sharps'])
})
const row=['Update','Sample','12 Example Street','Brooklyn','11201','+17180000000','','https://example.org','Repair','Household goods','Shoes','Listed by a public source','https://example.org','','40.7','-73.9','','','','test']
const sheet=(...list)=>[['Action',...Array(18).fill(''),'Record ID'],...list].map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\n')
const parse=(entry,key='test')=>changes(sheet(entry),new Set([key]))
test('CSV keeps phone plus signs and quoted JSON record IDs',()=>{
  const key='["Example, LLC","12 St"]'
  assert.equal(parse(row.with(19,key),key)[key].site.phone,row[5])
})
test('CSV rejects mismatched keys, unsafe links, false confirmations and invalid coordinates',()=>{
  for (const [i,v] of [[19,'wrong'],[7,'javascript:void(0)'],[11,'Confirmed by organization'],[14,'-90']]) assert.throws(()=>parse(row.with(i,v)))
  assert.throws(()=>changes(sheet(row,row),new Set(['test'])))
})
test('a paused source is removed and a new service remains searchable by its specific item',()=>{
  const base=mapDirectory([],[])
  const extra=row.with(0,'Add').with(19,'')
  const edits=changes(sheet(row.with(0,'Pause').with(19,base[0].key),extra),new Set([base[0].key]))
  const edited=mapDirectory([],[],undefined,edits)
  assert.ok(!edited.some(r=>r.key===base[0].key))
  assert.ok(filterMap(edited,{query:'Sample',method:'repair',section:'Household goods'}).results.some(r=>r.site.name==='Sample'))
})
for (const [q,n] of [['药品回收',138],['needle recycling',201],['where can I recycle sharps?',201]]) {
  test(q+' matches the specific return route across map, guide and Sorty',async()=>{
    const {sortyMethod,guideMatches}=await load('lib/sortySearch')
    assert.equal(sortyMethod(q),'take-back')
    assert.equal(filterMap(mapDirectory([],[]),{query:q}).results.length,n)
    assert.deepEqual(guideMatches(items,q).map(i=>i.id).sort(),searchItems(items,q).map(i=>i.id).sort())
  })
}
