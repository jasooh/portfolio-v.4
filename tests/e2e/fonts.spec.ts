import type { Page } from '@playwright/test'
import { expect, shiftTotal, test, watchShifts } from './helpers'

// The web fonts swap in late (display: swap). Every other test has them before the first paint (they
// are preloaded from this computer), so the fallback never shows there. Here every .woff2 waits 3 s,
// or never arrives, and the home page must still not shift: each family has a fallback face (globals.css:
// Arial or its metric twins, size-adjusted to the web font's measurements), so swapping should move nothing.
const CLS_BUDGET = 0.1
const FONT = /\.woff2(\?.*)?$/
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const loaded = (page: Page, family: string) =>
  page.evaluate(
    (f) => [...document.fonts].some((x) => x.family.replace(/["']/g, '') === f && x.status === 'loaded'),
    family,
  )

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await watchShifts(page)
})

test('fonts arriving 3 s late shift nothing on the home page', async ({ page }) => {
  test.setTimeout(60_000)
  let fonts = 0
  await page.route(FONT, async (route) => {
    fonts++
    await wait(3000)
    await route.continue()
  })
  // Not until "load": the preloaded fonts hold the load event back.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  // The fallback is on screen first...
  expect(await loaded(page, 'League Gothic')).toBe(false)
  // ...then the fonts arrive and swap in.
  await expect.poll(() => loaded(page, 'League Gothic'), { timeout: 15_000 }).toBe(true)
  await expect.poll(() => loaded(page, 'Host Grotesk'), { timeout: 15_000 }).toBe(true)
  await page.waitForTimeout(1000)
  expect(fonts).toBeGreaterThan(0)
  const t = await shiftTotal(page)
  console.log(`late fonts (${test.info().project.name}): CLS ${t.cls.toFixed(4)} ${JSON.stringify(t.sources)}`)
  expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(CLS_BUDGET)
})

test('with the fonts blocked the home page shifts nothing and the poster stats fit', async ({ page }) => {
  test.setTimeout(60_000)
  let fonts = 0
  await page.route(FONT, (route) => {
    fonts++
    return route.abort()
  })
  await page.goto('/')
  await page.waitForTimeout(5000)
  expect(fonts).toBeGreaterThan(0)
  expect(await loaded(page, 'League Gothic'), 'League Gothic must not have loaded').toBe(false)
  const t = await shiftTotal(page)
  console.log(`blocked fonts (${test.info().project.name}): CLS ${t.cls.toFixed(4)} ${JSON.stringify(t.sources)}`)
  expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(CLS_BUDGET)
  // The poster's widths are League Gothic's (src/lib/poster.ts); in the fallback each stat must still
  // stay inside the screen (as more.spec.ts checks on its fixture page, here on the home page).
  await page.locator('#more [data-stats]').scrollIntoViewIfNeeded()
  const vw = await page.evaluate(() => document.documentElement.clientWidth)
  const boxes = await page.locator('#more [data-stats] > li').evaluateAll((list) =>
    list.map((li) => {
      const rects = [...li.getClientRects()].filter((r) => r.width > 1)
      const value = li.querySelector('b')!.getBoundingClientRect()
      return { left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)), vl: value.left, vr: value.right }
    }),
  )
  expect(boxes.length).toBeGreaterThan(0)
  for (const b of boxes) {
    expect(b.left).toBeGreaterThanOrEqual(0)
    expect(b.vl).toBeGreaterThanOrEqual(0)
    expect(b.right).toBeLessThanOrEqual(vw)
    expect(b.vr).toBeLessThanOrEqual(vw)
  }
})

// A machine with no font named Arial (Linux: it has the metric twin Liberation Sans; CI's Ubuntu is one).
// local() does not follow font aliases, so the fallback faces (globals.css) list the twins too. Emulated
// here by rewriting the page's CSS: Arial's names find nothing, and the Liberation Sans entry finds Arial,
// which has exactly its measures. The More test page has the blurb and stats in its first screen, where a
// swap that moves text is counted.
const LIBERATION_ONLY = (css: string) =>
  css
    .replace(/local\((["']?)(Arial|ArialMT)\1\)/g, 'local(NoSuchFontAnywhere)')
    .replace(/local\((["']?)Liberation Sans\1\)/g, 'local(Arial)')
const NO_TWIN = (css: string) => css.replace(/local\((["']?)(Arial|ArialMT|Liberation Sans|LiberationSans|Arimo)\1\)/g, 'local(NoSuchFontAnywhere)')

async function swapShift(page: Page, rewrite: (css: string) => string) {
  await page.route(/\.css(\?.*)?$/, async (route) => {
    const res = await route.fetch()
    await route.fulfill({ response: res, body: rewrite(await res.text()) })
  })
  await page.route(FONT, async (route) => {
    await wait(1500)
    await route.continue()
  })
  await page.goto('/__more?commits=1', { waitUntil: 'domcontentloaded' })
  expect(await loaded(page, 'Host Grotesk')).toBe(false)
  await expect.poll(() => loaded(page, 'Host Grotesk'), { timeout: 15_000 }).toBe(true)
  await expect.poll(() => loaded(page, 'League Gothic'), { timeout: 15_000 }).toBe(true)
  await page.waitForTimeout(1000)
  return shiftTotal(page)
}

test('without a font named Arial (Linux, with Liberation Sans) the swap still shifts nothing', async ({ page }) => {
  test.setTimeout(60_000)
  const t = await swapShift(page, LIBERATION_ONLY)
  expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(CLS_BUDGET)
})

test('control: a fallback that finds no Arial-sized font at all does shift (so the test above can fail)', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'desktop', 'one size is enough for the control')
  test.setTimeout(60_000)
  const t = await swapShift(page, NO_TWIN)
  expect(t.cls).toBeGreaterThan(CLS_BUDGET)
})
