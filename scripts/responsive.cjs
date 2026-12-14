// Read-only UI regression checks. Pass a preview URL or the public website.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:4308/'
const sizes = [[1366,768,false],[1024,768,true],[820,1180,true],[768,1024,true],[390,844,true],[375,667,true]]
async function check(browser, [width,height,touch]) {
  const ctx = await browser.newContext({ viewport:{width,height}, isMobile:touch, hasTouch:touch, reducedMotion:touch?'reduce':'no-preference',
    locale:'en-US', timezoneId:'America/New_York' })
  const p = await ctx.newPage(), errors = []
  const $ = s => p.locator(s)
  const hit = el => touch ? el.tap() : el.click()
  const click = s => hit($(s).first())
  p.setDefaultTimeout(5100)
  p.on('pageerror',e=>errors.push(e.message))
  const fits = async () => assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), 'overflow '+p.url())
  const sources = async (title,container='.topbar') => {
    await click(container+' button[aria-label="Data sources"]')
    const dialog = $('.source-dialog[open]')
    await dialog.waitFor()
    assert.equal(await dialog.locator('h3').innerText(),title)
    const links = await dialog.locator('li a').evaluateAll(as=>as.map(a=>a.href))
    assert.ok(links.length>=2 && links.every(a=>a.startsWith('https://')),title)
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),title+' source width')
    await hit(dialog.getByLabel('Close data sources'))
    await dialog.waitFor({state:'hidden'})
  }
  const go = async (path,selector,title) => {
    await p.goto(base+path,{waitUntil:'domcontentloaded',timeout:30000})
    await $(selector).first().waitFor()
    await p.evaluate(()=>document.fonts.ready)
    await fits()
    await sources(title)
    if (width>980 && path && !path.includes('report')) assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),title+' below fold')
  }
  try {
    await go('','.home-side','Home')
    assert.equal(await $('.tile').count(),6)
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.tile,.coat-banner,.home-top input')].every(el=>{
      const r=el.getBoundingClientRect()
      return r.top>=0 && r.bottom<=(document.querySelector('.tabs-mobile')?.getBoundingClientRect().top||innerHeight)+1
    })), 'Home controls below fold')
    await click('.theme-switch')
    await sources('Home')
    await click('.theme-switch')
    await click('.sorty-hero')
    await sources('Sorty','.vp')
    await click('.vp-head > .xbtn:last-child')
    await $('input[aria-label="Describe the item"]').fill('Laptop')
    await click('.suggest li')
    await $('.lookup-page').waitFor()
    await sources('Item search')
    await go('?map=all','.mapbox','Find a place')
    await click('.map-suggest')
    await sources('Suggest a place','.sheet[role=dialog]')
    await click('.sheet[role=dialog] button[aria-label=Close]')
    const mapHeight = () => $('.mapbox').evaluate(el=>el.getBoundingClientRect().height)
    const before = await mapHeight()
    await click('.filter-switch')
    const chooseFilter = async (group,id,text) => {
      const select = $(group+' select')
      if (await select.isVisible()) await select.selectOption(id)
      else await hit($(group+' button').filter({hasText:text}))
    }
    const panelFits = async () => assert.ok(await $('#place-filters').evaluate(d =>
      d.scrollHeight <= d.clientHeight+1 && d.scrollWidth <= d.clientWidth+1), 'Map filters need scrolling')
    await panelFits()
    await chooseFilter('.map-methods','compost','Compost')
    await panelFits()
    await chooseFilter('.compost-locations','garden','Community gardens')
    assert.equal(new URL(p.url()).searchParams.get('place'),'compost-garden')
    await click('.filter-body header .linkish')
    await chooseFilter('.map-methods','give','Donate or resell')
    await chooseFilter('.map-categories','Household goods','Household goods')
    const subcategory = $('.map-fields select[aria-label="Subcategory"]')
    const location = $('.map-fields select[aria-label="Location type"]')
    await subcategory.selectOption('Clothing')
    await location.selectOption('secondhand')
    await panelFits()
    const total = (await $('.show-locations').innerText()).match(/[\d,]+/)[0]
    assert.notEqual(total,'0')
    await click('.show-locations')
    await $('.filter-recap').waitFor()
    await fits()
    const after = await mapHeight()
    assert.ok((await $('.mcount').innerText()).startsWith(total+' '))
    await p.reload({waitUntil:'domcontentloaded'})
    await click('.filter-switch')
    assert.equal(await subcategory.inputValue(),'Clothing')
    assert.equal(await location.inputValue(),'secondhand')
    await click('button[aria-label="Close filters"]')
    assert.ok(after>=height*(width > 980 ? .74 : .45) && after>=before-(width>980?1:48), 'map height '+[before,after])
    if (await $('.map-count-bar .map-mobile').isVisible()) await click('.map-count-bar .map-mobile')
    await click('.msite')
    await $('.shop-info').waitFor()
    await click('.shop-close')
    await go('?page=disposal','.disposal-row','Disposal guide')
    await hit($('.guide-views button').last())
    const grid = $('.disposal-cards')
    await grid.waitFor()
    const columns = await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)
    assert.equal(columns, width >= 1280 ? 5 : width >= 768 ? 4 : 2)
    assert.ok(await grid.locator('.icard').evaluateAll(cards=>cards.every(c=>c.scrollWidth<=c.clientWidth+1)))
    await click('.guide-views button')
    const query = $('input[aria-label="Search items"]')
    await query.fill('laptop')
    const toggle = $('.guide-rail .search-tools .guide-toggle')
    if (await toggle.isVisible()) await hit(toggle)
    await hit($('.disposal-filters button').filter({hasText:'Electronics'}))
    if (await toggle.isVisible()) await click('.filter-panel .guide-toggle')
    await hit($('.guide-views button').last())
    await click('.disposal-cards .icard')
    await sources('Disposal guide','.disposal-dialog')
    await click('.disposal-dialog .x')
    await click('.guide-views button')
    await click('.disposal-row')
    await sources('Disposal guide','.disposal-detail')
    await click('.disposal-detail .x')
    assert.equal(await query.inputValue(),'laptop')
    await p.goto(base+'?item=clothes',{waitUntil:'domcontentloaded'})
    await $('.sheet:visible').first().waitFor()
    if (await $('.sheet details:has-text("Before you throw it")').count()) {
      await click('.sheet details:has-text("Before you throw it") summary')
    }
    await hit(p.getByRole('button',{name:/Before you throw it/}).first())
    await $('main[data-page=guide]').waitFor()
    await sources('Disposal guide')
    await go('?learn=quiz','.opt','Quiz & short guides')
    for(let i=0;i<6;i++){
      await click('.opt')
      await $('.quiz-answer').waitFor()
      await hit($('.quiz-switch button').last())
      await $('.quiz-tips').waitFor()
      await fits()
      if(width>980) assert.ok(await $('.quiz-next').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1),'Next below fold')
      await click('.quiz-next')
    }
    await p.getByText('Play again').waitFor()
    await go('?events=calendar','.cal-list','Waste & reuse events')
    if (await $('.event-toggles').isVisible()) {
      await click('.event-toggles button')
      await $('.event-area input').fill('11211')
      await hit($('.event-toggles button').last())
      await click('.cal-day')
      await fits()
    }
    await go('?learn=district','.district-grid','Your district in numbers')
    if(width >= 768) assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'District below fold')
    await click('.district-plot button')
    await go('?learn=pickup','.pickup-schedule','Pick Up Times')
    const choose = p.getByRole('button',{name:'Choose on map'})
    if (await choose.isVisible()) {
      await hit(choose)
      await $('.leaflet-container:visible').first().waitFor()
      await hit(p.getByRole('button',{name:'Hide map'}))
    }
    await go('?page=officials','.board-page','Community board briefing')
    if (width<=520) assert.ok(await $('.board-income b').evaluateAll(values =>
      values.every(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight)+1)))
    if (await $('.board-switch').isVisible()) {
      await hit($('.board-switch button').last())
      await $('.board-services').waitFor()
      if(width >= 768) assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'Report below fold')
      await fits()
    }
    await go('?page=report','main[data-page=report]','Report an issue')
    assert.deepEqual(errors,[])
    console.log(width+' × '+height+' OK, map '+Math.round(before)+' → '+Math.round(after)+' px')
  } catch (error) {
    console.error(width,p.url(),errors)
    throw error
  } finally { await ctx.close() }
}
;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined})
  try {
    for (const size of sizes) await check(browser,size)
  } finally { await browser.close() }
})().catch(e=>{console.error(e.stack);process.exitCode=1})
