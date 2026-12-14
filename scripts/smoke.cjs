// Read-only browser regression checks. Use an installed Playwright and Chromium.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=process.argv[2] || 'https://sort-it-out.sort-it-out.workers.dev/'
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined})
try {
const ctx=await browser.newContext({viewport:{width:1440,height:960},locale:'en-US',timezoneId:'America/New_York'})
const p=await ctx.newPage(), $=q=>p.locator(q), errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(5800)
const go=async(path,sel)=>{await p.goto(site+'?'+path,{waitUntil:'domcontentloaded'});await $(sel).first().waitFor()}
const check=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+p.url())
try {
await go('page=officials','.boards form')
assert.equal(await $('.boards article').count(),0)
assert.equal(await $('select[aria-label="Community district"] option').count(),59)
await $('select[aria-label="Community district"]').selectOption('QN02')
await $('.boards form button').first().click()
assert.match(await $('.boards h2').first().innerText(),/QN02/)
assert.equal(await $('.boards .rep').count(),2)
const pdf = await p.pdf({format:'Letter'})
assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,2)
await $('select[aria-label="Community district"]').selectOption('BK01')
assert.equal(await $('.boards article').count(),0)
await $('.boards form button').first().click()
await p.setViewportSize({width:390,height:840});await check()
await go('learn=district&district=SI02','.district-report');assert.match(await $('.district-report h2').innerText(),/SI02/);await check()
console.log('reports OK')
await go('learn=quiz','button.opt')
for(let i=0;i<6;i++){
await $('button.opt').first().click();await p.getByText('Tips for you',{exact:true}).waitFor()
await check();await p.getByRole('button',{name:'Next',exact:true}).click()
}
await p.getByText('Play again').waitFor();console.log('quiz OK')
await go('item=ITEM_5eec0dc419aa','.item-condition')
await $('.item-condition').getByText('Damaged').first().click()
console.log('damaged',await $('.disposal-rule:visible summary').first().innerText())
assert.match(await $('.disposal-rule:visible summary').first().innerText(),/Repair/i)
await check()
await go('item=ITEM_d32ce7bf0277','.item-condition')
await $('.item-condition').getByText('Damaged').first().click()
assert.match(await $('.disposal-rule:visible summary').first().innerText(),/Bulk Collection/i)
await go('map=all','input[aria-label="Search places"]')
const input=$('input[aria-label="Search places"]')
for(const [q,n] of [['syringe','201'],['medication','138'],['laptop repair','6'],['药品回收','138']]){
await input.fill(q)
await p.getByText(new RegExp('^'+n+' listings')).first().waitFor()
await check()
}
await input.fill('clothes')
await $('.item-condition').getByText('Damaged').click()
console.log('map OK')
await p.setViewportSize({width:1440,height:960})
await input.fill('syringe')
await p.getByText(/^201 listings/).first().waitFor()
await $('.msite').first().click()
await $('.shop-info').getByText('Listed by a public source',{exact:true}).waitFor()
await go('events=calendar','.cal-layout')
console.log('events OK');assert.deepEqual(errors,[])
} catch(e){console.log((await $('main').innerText()).slice(0,445),errors);throw e}
}finally{await browser.close()}
})().catch(e=>{console.log(e.message.slice(0,420));process.exitCode=1})
