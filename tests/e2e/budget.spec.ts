import { expect, firstLoadScripts, shiftTotal, test, watchShifts } from './helpers'

// The speed budget (plan 2, Task 10), on the production fixture build.
//
// JavaScript: the home page at 375 x 812 may download at most 170 KB of script, counted by
// firstLoadScripts (helpers.ts): every script response during the load and the 5 s after it, each
// compressed with gzip -9 and summed. That is what a phone really fetches; Next's noModule polyfills
// are never fetched by a browser that runs modules, so they are not in it. Chunks that wait for a
// mouse, a scroll or a click (the lens, the tattoo, the contact drawing on desktop) are not either.
const JS_BUDGET = 170_000
// Layout shift: at most 0.1 (Google's "good"), on a 5 s load and while scrolling the whole page.
const CLS_BUDGET = 0.1

const phone = () => test.info().project.name === 'phone'

test('the home page downloads at most 170 KB of JavaScript (gzip) on a phone', async ({ page }) => {
  test.skip(!phone(), 'measured at 375 x 812')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const scripts = await firstLoadScripts(page, '/')
  const gzip = scripts.reduce((s, x) => s + x.gzip, 0)
  const brotli = scripts.reduce((s, x) => s + x.brotli, 0)
  const list = scripts.map((s) => `${s.gzip} ${s.url.split('/').pop()}`).join(', ')
  console.log(`home first-load JS: ${gzip} B gzip -9, ${brotli} B brotli; ${list}`)
  expect(scripts.length).toBeGreaterThan(3)
  expect(gzip, list).toBeLessThan(JS_BUDGET)
})

test('loading the home page shifts nothing (5 s, the mouse resting on it)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await watchShifts(page)
  await page.goto('/')
  const { width, height } = page.viewportSize()!
  // A visitor's mouse resting on the page (on a computer this also brings the lens in).
  if (!phone()) await page.mouse.move(width / 2, height / 2)
  await page.waitForTimeout(5000)
  const t = await shiftTotal(page)
  expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(CLS_BUDGET)
})

test('scrolling the whole home page with the wheel shifts nothing', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await watchShifts(page)
  await page.goto('/')
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width / 2, height / 2)
  await page.waitForTimeout(600)
  // Small wheel steps (about 60 px a frame), like a hand on a wheel or trackpad, top to bottom.
  let last = -1
  for (let i = 0; i < 2000; i++) {
    await page.mouse.wheel(0, 60)
    await page.waitForTimeout(16)
    if (i % 20 === 19) {
      const y = await page.evaluate(() => scrollY)
      if (y === last) break
      last = y
    }
  }
  const atEnd = await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2)
  expect(atEnd, 'reached the foot of the page').toBe(true)
  await page.waitForTimeout(600)
  const t = await shiftTotal(page)
  expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(CLS_BUDGET)
})
