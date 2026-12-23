import { expect, keepLocal, menuContrast, pageWithoutJs, test } from './helpers'

// The full fixture: name 'Test Person', phrases Developer and Maker, status 'Open to work.', no "currently".
const NAME = 'Test Person'
const hero = '#top'
// Pin motion on for the default page: the reduced-motion contexts below share the browser, and
// Chromium was seen leaking that setting into other contexts on the same worker.
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

// The name as a visitor sees it: hidden letters count as nothing.
const nameText = (page: import('@playwright/test').Page) =>
  page
    .locator(`${hero} h1 > span`)
    .evaluateAll((els) =>
      els.map((e) => (getComputedStyle(e).visibility === 'visible' ? e.textContent : '')).join(' '),
    )

test('the h1 is named with the stored name, not whatever its letters show', async ({ page }) => {
  await page.goto('/')
  const h1 = page.getByRole('heading', { level: 1 })
  await expect(h1).toHaveAccessibleName(NAME)
  // The letters themselves are hidden from screen readers (they scramble during the entrance).
  for (const span of await h1.locator('span').all())
    await expect(span).toHaveAttribute('aria-hidden', 'true')
})

test('the name settles to the real words after the entrance', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  await expect(page.locator(hero)).not.toHaveAttribute('data-hero', 'intro')
})

test('the entrance plays once per visit', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  await page.reload()
  // Second load in the same tab: no strip, and the name never scrambles.
  for (const wait of [0, 300, 1000]) {
    await page.waitForTimeout(wait)
    expect(await nameText(page)).toBe(NAME)
  }
})

test('the phrase line is never empty while it changes', async ({ page }) => {
  await page.goto('/')
  const say = page.locator(`${hero} [data-intro] [data-say]`)
  const seen = new Set<string>()
  for (let i = 0; i < 30; i++) {
    const text = (await say.textContent()) ?? ''
    expect(text.trim()).not.toBe('')
    seen.add(text)
    await page.waitForTimeout(250)
  }
  // It moved on from the first phrase at least once in those 7.5 seconds.
  expect(seen.size).toBeGreaterThan(1)
})

test('with reduced motion the name is readable at once and nothing scrambles', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL })
  await keepLocal(context)
  const page = await context.newPage()
  await page.goto('/')
  for (const wait of [0, 300, 1200]) {
    await page.waitForTimeout(wait)
    expect(await nameText(page)).toBe(NAME)
    await expect(page.locator(hero)).not.toHaveAttribute('data-hero', 'intro')
  }
  await expect(page.locator(`${hero} [data-intro] [data-say]`)).toHaveText('Developer')
  await expect(page.locator(`${hero} .caret`)).toHaveCSS('animation-name', 'none')
  await context.close()
})

test('with JavaScript off the name, every phrase, the status and no empty lines show', async ({
  browser,
  baseURL,
}) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.goto('/')
  const section = page.locator(hero)
  await expect(section.locator('h1')).toBeVisible()
  expect(await nameText(page)).toBe(NAME)
  // The first phrase, then the rest in a sibling that only scripts hide: all of them, joined.
  const say = section.locator('[data-say]')
  await expect(say).toBeVisible()
  await expect(say.locator('+ span')).toBeVisible()
  expect(await say.evaluate((el) => `${el.textContent}${el.nextElementSibling?.textContent}`)).toBe(
    'Developer / Maker',
  )
  await expect(section.getByText('Open to work.')).toBeVisible()
  // "currently" is empty in the fixture: its line is not there at all, so it leaves no gap.
  const about = section.locator('[data-about] > p')
  await expect(about).toHaveCount(1)
  await page.context().close()
})

test('the drawing is hidden from screen readers and the hero fills the screen', async ({
  page,
}) => {
  await page.goto('/')
  const canvases = page.locator(`${hero} canvas`)
  expect(await canvases.count()).toBeGreaterThan(0)
  for (const c of await canvases.all()) {
    const hidden = await c.evaluate((el) => el.closest('[aria-hidden="true"]') !== null)
    expect(hidden).toBe(true)
  }
  const box = await page.locator(hero).boundingBox()
  const vh = page.viewportSize()!.height
  expect(box!.height).toBeGreaterThanOrEqual(Math.min(vh, 560) - 1)
})

test('the hero never scrolls sideways', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(800)
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw).toBeLessThanOrEqual(cw)
})

// Records, every frame from the very first, what the hero shows: so the first paint can be checked.
function recordHero() {
  type Sample = {
    t: number
    visible: boolean
    name: string
    say: string | null
    rest: string
    hero: string | null
  }
  const samples: Sample[] = []
  ;(window as unknown as { heroSamples: Sample[] }).heroSamples = samples
  const t0 = performance.now()
  const tick = () => {
    const spans = [...document.querySelectorAll<HTMLElement>('#top h1 > span')]
    const say = document.querySelector<HTMLElement>('#top [data-intro] [data-say]')
    if (spans.length)
      samples.push({
        t: performance.now() - t0,
        visible: spans.every((e) => getComputedStyle(e).visibility === 'visible'),
        name: spans.map((e) => e.textContent).join(' '),
        say: say?.textContent ?? null,
        rest: say?.nextElementSibling ? getComputedStyle(say.nextElementSibling).display : 'none',
        hero: document.querySelector<HTMLElement>('#top')?.dataset.hero ?? null,
      })
    if (performance.now() - t0 < 5000) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

test('a first visit plays the entrance, and the real name never shows before it', async ({
  page,
}) => {
  await page.addInitScript(recordHero)
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  const samples = await page.evaluate(
    () =>
      (
        window as unknown as {
          heroSamples: {
            visible: boolean
            name: string
            say: string | null
            rest: string
            hero: string | null
          }[]
        }
      ).heroSamples,
  )
  expect(samples.length).toBeGreaterThan(10)
  // Positive control: the strip came and the name was scrambled.
  const strip = samples.findIndex((s) => s.hero === 'intro')
  expect(strip, 'data-hero="intro" never appeared').toBeGreaterThanOrEqual(0)
  expect(samples.some((s) => s.visible && s.name !== NAME)).toBe(true)
  // Until the strip arrives, the real name is never on screen (hidden, or scrambled).
  for (const s of samples.slice(0, strip)) expect(s.visible && s.name === NAME).toBe(false)
  // The phrase line starts as the first phrase alone; the rest never shows with scripts on.
  expect(samples.find((s) => s.say)?.say).toBe('Developer')
  for (const s of samples) expect(s.rest).toBe('none')
})

test('the drawing stops while details cover the page', async ({ page }) => {
  // Counts every character drawn on any canvas.
  await page.addInitScript(() => {
    const w = window as unknown as { drawn: number }
    w.drawn = 0
    const fill = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      w.drawn++
      return fill.apply(this, args)
    }
  })
  const drawnOver = async (ms: number) => {
    const a = await page.evaluate(() => (window as unknown as { drawn: number }).drawn)
    await page.waitForTimeout(ms)
    return (await page.evaluate(() => (window as unknown as { drawn: number }).drawn)) - a
  }
  // Positive control: on the home page the lily keeps being drawn.
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  expect(await drawnOver(500)).toBeGreaterThan(0)
  // Details open (the scroll page behind is inert): nothing is drawn, the phrase stops changing.
  await page.goto('/work/acme')
  await expect(page.locator('#scroll')).toHaveAttribute('inert', '')
  await page.waitForTimeout(500)
  const say = page.locator(`${hero} [data-intro] [data-say]`)
  const before = await say.textContent()
  expect(await drawnOver(3000)).toBe(0)
  expect(await say.textContent()).toBe(before)
})

for (const path of ['/']) {
  test(`menu links stay readable over the hero on ${path}`, async ({ browser, baseURL }) => {
    // Reduced motion keeps the drawing still, so the three renders line up pixel for pixel.
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      baseURL,
      viewport: test.info().project.use.viewport,
      isMobile: test.info().project.use.isMobile,
      hasTouch: test.info().project.use.hasTouch,
    })
    await keepLocal(context)
    const page = await context.newPage()
    await page.goto(path)
    await page.waitForTimeout(1500)
    const links = await menuContrast(page)
    console.log(`menu contrast ${test.info().project.name}: ${JSON.stringify(links)}`)
    expect(links.length).toBeGreaterThan(0)
    for (const l of links) {
      expect(l.paperPixels, `${l.label}: no text pixels over paper`).toBeGreaterThan(0)
      expect(l.paperMin, `${l.label} over paper`).toBeGreaterThanOrEqual(4.5)
    }
    await context.close()
  })
}

test('if the entrance breaks after it has started, the real words come back', async ({ page }) => {
  // measure() (run as the strip starts) needs a Range; make that throw, inside the async entrance.
  await page.addInitScript(() => {
    Document.prototype.createRange = () => {
      throw new Error('test: no ranges')
    }
  })
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(`unhandled: ${e.message}`))
  await page.goto('/')
  await expect.poll(() => nameText(page), { timeout: 8000 }).toBe(NAME)
  await expect(page.locator(hero)).not.toHaveAttribute('data-hero', 'intro')
  await expect(page.locator(`${hero} [data-intro] [data-say]`)).toHaveText('Developer')
  // The error is logged once by the recovery, never left unhandled.
  await expect.poll(() => errors.some((e) => e.includes('test: no ranges'))).toBe(true)
  expect(errors.filter((e) => e.startsWith('unhandled'))).toEqual([])
})
