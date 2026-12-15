import test, {after} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import {changes} from './location-edits.mjs'
import {evidence} from '../src/lib/evidence.js'
import {eventReminder} from '../src/lib/reminders.js'
import {nextOccurrence} from '../src/lib/calendarDates.js'

const server = await createServer({configFile:false,optimizeDeps:{noDiscovery:true},mode:'production',server:{middlewareMode:true,ws:false,hmr:false}})
after(()=>server.close())
const load = n=>server.ssrLoadModule('/src/'+n+'.js')
const {guideItems:items,searchItems}=await load('data/disposal')
const {guideOptions,optionPlaces}=await load('lib/guideOptions')
const {rankByCondition,conditionGroup}=await load('lib/condition')
const {question}=await load('lib/quiz')
const {DISTRICTS,districtWaste,diversionLabel,collectionPeriod,districtComparison}=await load('data/districts')
const {filterMap,mapDirectory}=await load('data/mapPlaces')
const lookup = name=>items.find(i=>i.name===name)
const data = n=>JSON.parse(readFileSync('src/data/'+n+'.generated.json'))
test('display labels clarify collection streams without changing the source rules',()=>{
  const expected = new Map([
    ['Regular Trash','Trash'], ['MGP Recycling','Metal, glass & plastic recycling'],
    ['Paper Recycling','Paper & cardboard recycling'], ['Curbside Composting','Organics collection'],
    ['Compost Drop-Off · Smart Composting Bins','Smart composting bins'],
    ['Special Waste Drop-Off','DSNY special waste drop-off'],
  ])
  const actual = new Map(items.flatMap(i=>guideOptions(i)).filter(o=>expected.has(o.title)).map(o=>[o.title,o.label]))
  assert.deepEqual(actual,expected)
})
test('organics collection and curbside composting select the same method across the site',async()=>{
  const {sortyMethod,guideMatches}=await load('lib/sortySearch')
  const rows=mapDirectory([],[])
  const compost=filterMap(rows,{method:'compost'}).results.map(r=>r.key)
  assert.ok(compost.length>0)
  for(const q of ['Organics collection','Curbside composting']){
    assert.equal(sortyMethod(q),'compost')
    assert.deepEqual(guideMatches(items,q,lookup('Pizza box')),[lookup('Pizza box')])
    assert.deepEqual(filterMap(rows,{query:q}).results.map(r=>r.key),compost)
    assert.deepEqual(searchItems(items,q).map(i=>i.id),items.filter(i=>i.methods.includes('compost')).map(i=>i.id))
  }
})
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

test('both reports use monthly diversion by weight, with no fabricated rate for a missing total',()=>{
  assert.equal(diversionLabel({total:0}),'—')
  assert.equal(diversionLabel({total:10,paper:1,mgp:1,organics:1}),'30.0%')
  for(const d of DISTRICTS) {
    const w=districtWaste(d)
    assert.equal(diversionLabel(w),diversionLabel(w.history.at(-1)))
    for(const h of w.history) assert.equal(diversionLabel(h),((h.paper+h.mgp+h.organics)/h.total*100).toFixed(1)+'%')
  }
})
test('use original DSNY hundredths, including near rounding thresholds, before displaying rates',()=>{
  const rows = [
    ['BK10','2026-01','18.6%'], ['BK13','2026-04','16.6%'], ['BK15','2026-10','23.7%'],
    ['BX06','2026-09','12.4%'], ['MN02','2026-08','22.8%'], ['MN11','2026-02','14.3%'],
    ['QN02','2026-09','26.8%'], ['QN04','2026-02','18.9%'],
  ]
  for (const [code,month,rate] of rows) {
    const w = districtWaste({code}), row = w.history.find(r=>r.month===month)
    if (month >= w.history[0].month) assert.equal(diversionLabel(row),rate,code)
  }
})
test('annual totals keep hundredths and diversion uses tonnage weights, not mean monthly rates',()=>{
  const period = collectionPeriod([{total:1.15,paper:1,mgp:0,organics:0},{total:8.14,paper:0,mgp:0,organics:0}])
  assert.equal(period.total,9.29)
  assert.equal(period.diversion.toFixed(1),'10.8')
  assert.equal(collectionPeriod([]).diversion,null)
  const w = districtWaste({code:'BK01'})
  if (w.month==='2026-11') {
    assert.equal(w.current,88023.73)
    assert.equal(w.annualRate.toFixed(1),'17.7')
    assert.equal(w.rateChange.toFixed(1),'-0.4')
  }
})
test('a thrift retailer is a lead, only an explicit offer establishes clothing intake',()=>{
  const rows=mapDirectory(data('shop-directory').shops,[])
  const lookup=path=>rows.find(r=>r.site.reviewSource?.includes(path))
  const vendor=lookup('ltrainvintagenyc.com/new-page-4'),buyer=lookup('unearthvintage.com')
  assert.equal(evidence(vendor.site,vendor.services),'contact')
  assert.ok(!vendor.services.some(s=>s.listed))
  assert.ok(buyer.services.some(s=>s.listed?.some(i=>i.detail==='Clothing')))
  const phone=lookup('luigywireless.com')
  assert.equal(evidence(phone.site,phone.services.filter(s=>s.method==='reuse'||s.browseMethod==='give')),'license')
})
test('the board template has real district-specific profiles and council crosswalks for all 59 boards',()=>{
  const {districts,members,city}=data('boards'), coverage=data('coverage')
  assert.deepEqual(city,{life:81.5,asthma:143.7})
  assert.deepEqual(Object.keys(districts).sort(),DISTRICTS.map(d=>d.code).sort())
  assert.equal(Object.keys(members).length,51)
  for(const [cd,p] of Object.entries(districts)){
    assert.ok(p.population>0 && p.phone && p.council.length && p.council.every(n=>members[n]))
    for(const values of [p.age,p.race]) assert.ok(Math.abs(values.reduce((a,b)=>a+b,0)-100)<0.4)
    assert.ok(p.life>0 && p.asthma>0 && p.permits>=0)
    assert.ok(coverage[cd].Compost>=coverage[cd]['Smart bins'])
  }
  assert.deepEqual(districts.BK01.council,[33,34])
  assert.equal(districts.BK01.permits,12)
  assert.equal(districts.BK01.population,201467)
})

test('Brooklyn phone and vehicle licenses never establish intake. Only matched branches get service details',()=>{
  const shops=data('shop-directory').shops, review=data('brooklyn')
  const rows=mapDirectory(shops,data('textiles-directory'))
  const checked=rows.filter(r=>r.site.checked===review.checked)
  assert.equal(checked.length,Object.keys(review.rows).length)
  assert.equal(checked.filter(r=>r.site.phone).length,1252)
  for(const {site,key,services} of checked){
    const record=review.rows[key]
    assert.equal(site.borough,'Brooklyn')
    assert.equal(site.address,record.address)
    assert.equal(site.zip,record.zip)
    if(!record.policy && !record.notes) assert.equal(evidence(site,services),'license')
    else assert.ok(site.serviceNotes && site.reviewSource.startsWith('https://'))
    assert.ok(evidence(site,services)!=='confirmed')
    assert.ok(!site.serviceNotes?.includes('undefined'))
    if (record.listing) {
      assert.match(site.listing,/^https:\/\//)
      assert.ok(!site.website && !services.some(s=>s.listed))
      assert.equal(evidence(site,services),'license')
      if (record.hours) assert.match(site.hours,/directory hours, confirm first/)
      else assert.equal(site.hours,undefined)
      if (record.listingPhone) assert.match(site.serviceNotes,/Phone from business directory/)
    }
    if(record.directory || record.osm) {
      assert.ok(!services.some(s=>s.listed))
      assert.equal(site.serviceNotes.includes('Phone from Overture'),!!record.directoryPhone)
      if (record.directory) assert.match(site.directoryId,/^[a-f0-9-]{36}$/)
      if (record.osm) {
        assert.match(site.hours,/community listing/)
        assert.match(site.hoursSource,/^https:\/\/www\.openstreetmap\.org\//)
      }
    }
    if(record.host) assert.match(site.hours,/^Host hours/)
  }
  const laptopRepairs=filterMap(rows,{query:'laptop repair'}).results
  for(const address of ['1722 KINGS HWY','6908 BAY PARKWAY','1402 MYRTLE AVE','8319 3RD AVE','80 AVENUE O']){
    const branch=laptopRepairs.find(r=>r.site.address===address)
    assert.ok(branch?.site.phone && branch.site.website)
    if(!['1402 MYRTLE AVE','80 AVENUE O'].includes(address)) assert.ok(branch.site.hours)
    assert.equal(evidence(branch.site,branch.services),'public')
    assert.ok(!filterMap(rows,{method:'repair',section:'Appliances'}).results.some(r=>r.key===branch.key))
  }
  const movies=checked.find(r=>r.site.address==='288 GRAND ST' && r.site.website?.includes('nightowlvid'))
  assert.match(movies.site.hours,/trades Tue–Thu/)
  assert.match(movies.site.serviceNotes,/No donations/)
  assert.ok(!movies.services.some(s=>s.listed?.some(item=>/video game/i.test(item.detail))))
  const screens=checked.find(r=>r.site.website?.includes('screensfixcenter'))
  assert.equal(evidence(screens.site,screens.services.filter(s=>s.method==='repair')),'public')
  assert.equal(evidence(screens.site,screens.services.filter(s=>s.browseMethod==='give')),'license')
  const matches=filterMap(rows,{query:'screensfixcenter'}).results
  assert.deepEqual(matches.map(r=>r.key),[screens.key])
  assert.equal(rows.find(r=>r.key==='osm:node/4939084627').aliasOf,screens.key)
  assert.equal(matches[0].site.phone,'347-480-4808')
  const phones=filterMap(rows,{method:'give',query:'mobile phone'}).results
  assert.ok(phones.some(r=>r.site.inside || r.site.serviceNotes?.includes('ecoATM')))
  const tablets=filterMap(rows,{method:'give',query:'tablet'}).results
  assert.ok(!tablets.some(r=>review.rows[r.key]?.policy==='kiosk'))
  assert.equal(tablets.filter(r=>review.rows[r.key]?.policy==='tablet').length,3)
  const dual=checked.find(r=>r.site.address==='494 GATEWAY DRIVE' && r.site.name.startsWith('T-M'))
  assert.equal(evidence(dual.site,dual.services.filter(s=>s.method==='repair')),'license')
  const branch=shops.find(s=>s.records[0]==='dcwp-resale:2049641-DCA')
  assert.ok(!mapDirectory([{...branch,address:'Relocated'}],[],[])[0].site.reviewSource)
})
test('a spreadsheet address correction drops the old Brooklyn branch details',()=>{
  const branch = data('shop-directory').shops.find(s=>s.records[0]==='dcwp-resale:2049641-DCA')
  const [{key,site}] = mapDirectory([branch],[],[])
  assert.ok(site.reviewSource)
  const [updated] = mapDirectory([branch],[],[],{[key]:{site:{address:'Relocated'}}})
  assert.equal(updated.site.reviewSource,undefined)
  assert.equal(updated.site.serviceNotes,undefined)
  assert.ok(!updated.services.some(s=>s.listed))
})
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

test('district summaries compare the matching month and weight NYC rates by tons',()=>{
  const rows = Object.values(data('waste').districts)
  for (const {history} of rows) {
    for(const key of ['year',...history.slice(-12).map(h=>h.month)]){
      const {current,prior,month,lastYear,nyc,trend} = districtComparison(history,key)
      const i=key==='year'?23:history.findIndex(h=>h.month===key)
      assert.equal(month.month,history[i].month)
      assert.equal(lastYear.month,history[i-12].month)
      const start=key==='year'?12:i
      const all=rows.flatMap(d=>d.history.slice(start,i+1))
      const sum=(list,k)=>list.reduce((v,h)=>v+Math.round(h[k]*100),0)
      for(const k of ['total','paper','mgp','organics']) assert.equal(nyc[k],sum(all,k)/100)
      assert.ok(Math.abs(nyc.diversion-100*(1-sum(all,'refuse')/sum(all,'total')))<1e-8)
      assert.equal(current.total,sum(history.slice(start,i+1),'total')/100)
      assert.equal(prior.total,sum(history.slice(start-12,i-11),'total')/100)
      assert.equal(trend[i-12].average,sum(rows.map(d=>d.history[i]),'total')/100/rows.length)
      if (key !== 'year') {
        assert.equal(trend[i-12].month,key)
        assert.equal(trend[i-12].cityRate,nyc.diversion)
        assert.ok(Math.abs(trend[i-12].diversion-100*(1-month.refuse/month.total))<1e-8)
      }
    }
  }
})

test('selected event reminders preserve New York winter and summer times and calendar text',()=>{
  const e={id:'event',name:'Repair Café, Brooklyn;\nFriends',address:'123 Main St, Queens',
    accepts:'Electronics '.repeat(20),start:'10:00',end:'13:00'}
  for (const [day,expected] of [['2027-01-24','20270124T150000Z'],['2027-07-18','20270718T140000Z']]) {
    const ics = eventReminder(e,day,Date.parse('2026-12-21T12:00Z'))
    assert.ok(ics.includes('DTSTART:'+expected))
    assert.ok(ics.includes('TRIGGER:-PT1H'))
    assert.ok(ics.includes('SUMMARY:Repair Café\\, Brooklyn\\;\\nFriends'))
    assert.ok(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
    assert.ok(!ics.includes('RRULE'))
  }
  const ongoing=eventReminder(e,'2027-01-24',Date.parse('2027-01-24T16:00Z'))
  assert.ok(ongoing.includes('DTEND:20270124T180000Z'))
  assert.ok(ongoing.includes('TRIGGER;RELATED=END:-PT15M'))
  const untimed=eventReminder({id:'day', name:'Food drop-off',hours:'See schedule'},'2027-01-25')
  assert.ok(untimed.includes('DTSTART;VALUE=DATE:20270125'))
  assert.ok(!untimed.includes('DTEND'))
})
