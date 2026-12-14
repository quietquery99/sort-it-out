// Browser-to-Worker contract test. Only run against a local preview, with a temporary SQLite database.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { DatabaseSync } = require('node:sqlite')
const { readFileSync } = require('node:fs')
const base = process.argv[2] || 'http://127.0.0.1:4313/'
assert.equal(new URL(base).hostname,'127.0.0.1')

;(async () => {
  const { submissions } = await import('../worker/submissions.js')
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('schema.sql','utf8'))
  const DB = { prepare: sql => ({bind: (...args) => ({run: () => ({success:true,meta:db.prepare(sql).run(...args)})})}) }
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN})
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}, serviceWorkers:'block'})
    page.setDefaultTimeout(8000)
    let first = true
    await page.route('**/api/submissions', async route => {
      if (first) {
        first = false
        return route.fulfill({json:{ok:true,stored:false}})
      }
      const res = await submissions(new Request(route.request().url(),{method:'POST',body:route.request().postData()}),{DB})
      await route.fulfill({status:res.status,json:await res.json()})
    })
    const panel = page.locator('dialog.report-dialog[open]')
    const click = sel => page.locator(sel).first().click()
    const fill = (name,value) => panel.locator('[name='+name+']').fill(value)
    async function send(retry=false) {
      await fill('details','Test description')
      const submit = panel.getByRole('button',{ name:/^Send / })
      await submit.click()
      if (retry) {
        await panel.getByRole('alert').waitFor()
        assert.equal(await panel.locator('textarea').inputValue(),'Test description')
        await submit.click()
      }
      await panel.getByRole('button',{name:'Done'}).click()
    }
    const go = path => page.goto(base+path,{waitUntil:'domcontentloaded'})
    await go('')
    await click('[data-report=bug]')
    await send(true)
    await click('[data-report=contact]')
    await fill('name','Community partnership')
    await fill('email','team@example.org')
    await send()
    await go('?map=all')
    await click('.map-suggest')
    await fill('name','Example Place')
    await fill('address','Brooklyn')
    await send()
    await click('.msite')
    await click('.shop-info .report-link')
    const place = await panel.locator('.report-context b').innerText()
    await send()
    await go('?events=calendar')
    await click('.event-suggest')
    await fill('name','Example Event')
    await fill('day','2027-05-12')
    await fill('address','Online')
    await send()
    await click('.event-headline .report-link')
    const event = await panel.locator('.report-context b').innerText()
    await send()
    const rows = db.prepare('SELECT * FROM submissions ORDER BY id').all()
    assert.deepEqual(rows.map(r=>r.kind), ['Website issue','Contact the team','New drop-off location','Place correction','New event','Event correction'])
    assert.equal(rows[3].name,place)
    assert.equal(rows[5].name,event)
    assert.match(rows[3].details,/Listing ID/)
    assert.match(rows[5].details,/Event date/)
    assert.ok(rows.every(r=>r.status==='pending'))
    console.log('All six submission paths and a failed save followed by retry passed.')
  } finally { await browser.close(); db.close() }
})().catch(e => {console.error(e); process.exitCode=1})
