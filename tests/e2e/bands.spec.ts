import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, SPARSE, test } from './helpers'

// The bands between sections (src/sections/Band.tsx): decorative, one per section that renders.
const BANDS = '[data-band]'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

/** Each band's text and the id of the element right after it. */
const order = (page: Page) =>
  page.locator(BANDS).evaluateAll((els) =>
    els.map((el) => ({
      text: el.querySelector('.band-main span')!.textContent,
      next: el.nextElementSibling?.id,
      hidden: el.getAttribute('aria-hidden'),
      dir: el.getAttribute('data-band'),
    })),
  )

/** Scrolls so the top of the element is `top` px from the top of the screen. */
const scrollTop = (page: Page, sel: string, top: number) =>
  page.evaluate(
    ([s, t]) => {
      const r = document.querySelector(s as string)!.getBoundingClientRect()
      window.scrollTo({ top: r.top + scrollY - (t as number), behavior: 'instant' })
    },
    [sel, top],
  )

/** What a band looks like as laid out now: is it the tall pinned stage or one plain line? */
const shape = (page: Page, n = 0) =>
  page
    .locator(BANDS)
    .nth(n)
    .evaluate((track) => {
      const stage = track.firstElementChild as HTMLElement
      const rows = [...track.querySelectorAll<HTMLElement>('.band')]
      const shown = rows.filter((r) => getComputedStyle(r).display !== 'none')
      const spans = [...track.querySelectorAll<HTMLElement>('.band-main span')].filter(
        (s) => getComputedStyle(s).display !== 'none',
      )
      return {
        trackPosition: getComputedStyle(track).position,
        trackHeight: track.getBoundingClientRect().height,
        stagePosition: getComputedStyle(stage).position,
        stageHeight: stage.getBoundingClientRect().height,
        rows: shown.length,
        spans: spans.length,
        // The red row's repeats: one text run, split by en spaces, when moving.
        repeats: spans.reduce((n, sp) => n + sp.textContent!.split('\u2002').length, 0),
        transforms: shown.map((r) => getComputedStyle(r).transform),
        bandsTransform: getComputedStyle(track.querySelector('.bands')!).transform,
        wipes: [...track.querySelectorAll('.band-wipe')].filter(
          (w) => getComputedStyle(w).display !== 'none',
        ).length,
        font: getComputedStyle(shown[0]).fontFamily,
        fontSize: Number.parseFloat(getComputedStyle(shown[0]).fontSize),
      }
    })

test('a band comes before each section, in the mockup order, and is decorative', async ({
  page,
}) => {
  await page.goto('/')
  expect(await order(page)).toEqual([
    { text: 'Work experience', next: 'work', hidden: 'true', dir: 'down' },
    { text: 'Projects', next: 'projects', hidden: 'true', dir: 'up' },
    { text: 'More', next: 'more', hidden: 'true', dir: 'down' },
    { text: 'Contact', next: 'contact', hidden: 'true', dir: 'up' },
  ])
})

test('a section that does not render has no band', async ({ page }) => {
  await page.goto(`${SPARSE}/`)
  expect((await order(page)).map((b) => b.next)).toEqual(['work', 'contact'])
})

test('bands hold nothing focusable and are not in the menu', async ({ page }) => {
  await page.goto('/')
  const focusable = await page
    .locator(`${BANDS} :is(a, button, input, select, textarea, [tabindex], [contenteditable])`)
    .count()
  expect(focusable).toBe(0)
  const hrefs = await page
    .getByRole('navigation', { name: 'Main' })
    .locator('a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  expect(hrefs.some((h) => /band/i.test(h ?? ''))).toBe(false)
})

test('axe reads no band text, and finds no problems in the bands', async ({ page }) => {
  await page.goto('/')
  const names = await page.locator('main').evaluate((m) => {
    // Text the accessibility tree would expose: not under aria-hidden.
    const out: string[] = []
    const walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const t = walk.currentNode as Text
      if (t.parentElement && !t.parentElement.closest('[aria-hidden="true"]')) out.push(t.data)
    }
    return out.join(' ')
  })
  expect(names).not.toContain('Work experience')
  // Contrast is left out: the band text is pure decoration (WCAG 1.4.3 exempts it), the outlined rows are
  // black on black on purpose, and most repeats sit outside the stage, which clips them where axe cannot see.
  const result = await new AxeBuilder({ page })
    .include(BANDS)
    .disableRules(['color-contrast'])
    .analyze()
  expect(result.violations.map((v) => v.id)).toEqual([])
})

test('with motion: a tall pinned stage, five rows and a wipe that crosses as you scroll', async ({
  page,
}) => {
  await page.goto('/')
  const vh = page.viewportSize()!.height
  const s = await shape(page)
  expect(s.trackPosition).toBe('relative')
  expect(s.trackHeight).toBeGreaterThan(2.2 * vh)
  expect(s.stagePosition).toBe('sticky')
  expect(s.stageHeight).toBeCloseTo(vh, -1)
  expect(s.rows).toBe(5)
  expect(s.spans).toBe(1)
  expect(s.repeats).toBe(12)
  expect(s.wipes).toBe(1)
  expect(s.bandsTransform).not.toBe('none')

  const wipeEdge = () =>
    page
      .locator(BANDS)
      .first()
      .locator('.band-wipe')
      .evaluate((w) => getComputedStyle(w).clipPath)
  const mainX = () =>
    page
      .locator(`${BANDS} .band-main`)
      .first()
      .evaluate((b) => new DOMMatrix(getComputedStyle(b).transform).m41)

  // Pinned, just started: the rows are still far off to the side and the wipe has not come in.
  await scrollTop(page, BANDS, 0)
  await expect.poll(wipeEdge).toContain('134%')
  const start = await mainX()
  expect(Math.abs(start)).toBeGreaterThan(page.viewportSize()!.width)
  // Half way through the pinned part: rows across the screen, the wipe part way.
  await scrollTop(page, BANDS, -0.65 * vh)
  await expect
    .poll(async () => Math.abs(await mainX()))
    .toBeLessThan(page.viewportSize()!.width * 0.6)
  const mid = await wipeEdge()
  expect(mid).not.toContain('134%')
  // The end of the pinned part: the wipe covers everything.
  await scrollTop(page, BANDS, -1.3 * vh)
  await expect.poll(wipeEdge).toMatch(/polygon\(0% 0(px|%)?,/)
})

test('scrolling fast leans the rows and widens the red row, then they settle', async ({ page }) => {
  await page.goto('/')
  const vh = page.viewportSize()!.height
  await scrollTop(page, BANDS, -0.5 * vh)
  await page.waitForTimeout(300)
  const read = () =>
    page
      .locator(`${BANDS} .band-main`)
      .first()
      .evaluate((b) => {
        const m = new DOMMatrix(getComputedStyle(b).transform)
        return { skew: m.c / m.d, wd: getComputedStyle(b).fontVariationSettings }
      })
  const fast = await page.evaluate(async () => {
    const b = document.querySelector('[data-band] .band-main') as HTMLElement
    let skew = 0
    let wd = ''
    for (let i = 0; i < 12; i++) {
      window.scrollBy({ top: 40, behavior: 'instant' })
      await new Promise((r) => requestAnimationFrame(r))
      const m = new DOMMatrix(getComputedStyle(b).transform)
      skew = Math.max(skew, Math.abs(m.c / m.d))
      wd = getComputedStyle(b).fontVariationSettings
    }
    return { skew, wd }
  })
  expect(fast.skew).toBeGreaterThan(0.05)
  expect(Number(/"wdth" ([\d.]+)/.exec(fast.wd)?.[1])).toBeGreaterThan(75)
  await expect.poll(async () => (await read()).skew, { timeout: 3000 }).toBeCloseTo(0, 3)
  await expect.poll(async () => (await read()).wd).toBe('"wdth" 75')
})

for (const mode of ['reduced motion', 'print'] as const) {
  test(`${mode}: each band is one plain line in the tall font, nothing pinned or moving`, async ({
    page,
  }) => {
    if (mode === 'reduced motion') await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    if (mode === 'print') await page.emulateMedia({ media: 'print' })
    const count = await page.locator(BANDS).count()
    expect(count).toBe(4)
    for (let i = 0; i < count; i++) {
      const s = await shape(page, i)
      expect(s.trackPosition).toBe('static')
      expect(s.stagePosition).toBe('static')
      expect(s.trackHeight).toBeLessThan(400)
      expect(s.trackHeight).toBeCloseTo(s.stageHeight, 0)
      expect(s.rows).toBe(1)
      expect(s.spans).toBe(1)
      expect(s.repeats).toBe(1)
      expect(s.wipes).toBe(0)
      expect(s.transforms).toEqual(['none'])
      expect(s.bandsTransform).toBe('none')
      expect(s.font).toContain('League Gothic')
      expect(s.fontSize).toBeGreaterThan(40)
    }
  })
}

test('without JavaScript a band is the same plain line', async ({ browser, baseURL }) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  for (let i = 0; i < 4; i++) {
    const s = await shape(page, i)
    expect(s.trackPosition).toBe('static')
    expect(s.stagePosition).toBe('static')
    expect(s.trackHeight).toBeLessThan(400)
    expect(s.rows).toBe(1)
    expect(s.spans).toBe(1)
    expect(s.transforms).toEqual(['none'])
  }
  await page.context().close()
})

test('menu anchors land on the section, past the tall band', async ({ page }) => {
  await page.goto('/')
  for (const id of ['work', 'projects', 'contact']) {
    const link = page.getByRole('navigation', { name: 'Main' }).locator(`a[href="/#${id}"]`)
    if (await link.isVisible()) await link.click()
    else await page.evaluate((h) => (location.hash = h), id)
    // The section's top is at the top of the screen, or (the last, short section) the page is at its end.
    const where = () =>
      page.locator(`#${id}`).evaluate((el) => ({
        top: Math.round(el.getBoundingClientRect().top),
        atEnd: Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight,
        hash: location.hash,
      }))
    await expect.poll(async () => (await where()).hash).toBe(`#${id}`)
    await expect
      .poll(async () => {
        const w = await where()
        return w.top <= 1 || w.atEnd
      })
      .toBe(true)
    const { top } = await where()
    expect(top).toBeGreaterThanOrEqual(-1)
    // Nothing of the band before it covers the section: its stage ends where the section starts.
    const stageBottom = await page
      .locator(`#${id}`)
      .evaluate(
        (el) =>
          (el.previousElementSibling!.firstElementChild as HTMLElement).getBoundingClientRect()
            .bottom,
      )
    expect(stageBottom).toBeLessThanOrEqual(top + 1)
  }
})

test.describe('layout shift while scrolling through a band', () => {
  // Every layout shift is counted, bands included; only shifts right after a click or key are left out.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      type Shift = { value: number; hadRecentInput: boolean; sources: { node?: Node | null }[] }
      const w = window as unknown as { cls: number; shifts: string[] }
      w.cls = 0
      w.shifts = []
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as Shift[]) {
          if (e.hadRecentInput) continue
          w.cls += e.value
          for (const s of e.sources) {
            const n = s.node
            const el = n && (n.nodeType === 3 ? n.parentElement : (n as Element))
            w.shifts.push(el ? `${el.tagName.toLowerCase()}.${el.className}` : String(n))
          }
        }
      }).observe({ type: 'layout-shift', buffered: true })
      // Every width the red row on screen takes, sampled each frame, so the test can prove the axis moved.
      const widths = new Set<number>()
      ;(window as unknown as { widths: Set<number> }).widths = widths
      const sample = () => {
        const row = [...document.querySelectorAll('[data-band] .band-main')].find((r) => {
          const b = r.getBoundingClientRect()
          return b.bottom > 0 && b.top < innerHeight
        })
        const wd = row && /([\d.]+)\s*$/.exec(getComputedStyle(row).fontVariationSettings)
        if (wd) (window as unknown as { widths: Set<number> }).widths.add(Number(wd[1]))
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
  })

  const total = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { cls: number; shifts: string[] }
      return { cls: w.cls, sources: [...new Set(w.shifts)].slice(0, 6) }
    })
  const reset = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { cls: number; shifts: string[] }
      w.cls = 0
      w.shifts = []
      ;(window as unknown as { widths: Set<number> }).widths.clear()
    })

  test('a wheel scroll at normal speed, and the slowing down after it, shifts nothing', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    await page.goto('/')
    const vh = page.viewportSize()!.height
    await page.mouse.move(page.viewportSize()!.width / 2, vh / 2)
    const count = await page.locator(BANDS).count()
    for (let n = 0; n < count; n++) {
      const sel = `${BANDS} >> nth=${n}`
      // Start with the band's top just on screen and everything at rest.
      await page
        .locator(BANDS)
        .nth(n)
        .evaluate((el, t) => {
          window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - t, behavior: 'instant' })
        }, 0.8 * vh)
      await page.waitForTimeout(1200)
      await reset(page)
      // Two bursts of small wheel steps (about 30 px a frame for about a second), each followed by
      // the speed decaying while the band is still pinned on screen.
      for (let burst = 0; burst < 2; burst++) {
        const steps = Math.round((1 * vh) / 30)
        for (let i = 0; i < steps; i++) {
          await page.mouse.wheel(0, 30)
          await page.waitForTimeout(16)
        }
        await page.waitForTimeout(600)
      }
      const top = await page
        .locator(BANDS)
        .nth(n)
        .evaluate((el) => el.getBoundingClientRect().top)
      expect(top, `${sel} is still pinned on screen`).toBeLessThan(0)
      expect(top).toBeGreaterThan(-1.3 * vh)
      // Not a pass by standing still: the red row really widened, through many widths, while scrolling.
      const widths = await page.evaluate(() => [...(window as unknown as { widths: Set<number> }).widths])
      expect(widths.filter((x) => x > 75).length, `band ${n} widths`).toBeGreaterThanOrEqual(10)
      expect(Math.max(...widths), `band ${n} widest`).toBeGreaterThan(75)
      const t = await total(page)
      expect(t.cls, `band ${n}: ${JSON.stringify(t.sources)}`).toBeLessThan(0.1)
    }
  })

  test('a fast jump onto each band, then waiting there, shifts nothing', async ({ page }) => {
    await page.goto('/')
    const vh = page.viewportSize()!.height
    const count = await page.locator(BANDS).count()
    await page.waitForTimeout(600)
    await reset(page)
    for (let n = 0; n < count; n++) {
      // Half a screen at a time onto the middle of the pinned part, as the whole-page test scrolls.
      const target = await page
        .locator(BANDS)
        .nth(n)
        .evaluate((el, h) => el.getBoundingClientRect().top + scrollY + 0.65 * h, vh)
      for (let y = await page.evaluate(() => scrollY); y < target; y += vh / 2) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
        await page.waitForTimeout(40)
      }
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), target)
      await page.waitForTimeout(600)
    }
    const t = await total(page)
    expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(0.1)
  })
})

test('scrolling the whole home page shifts nothing and never scrolls sideways', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cls: number }
    w.cls = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
        if (!e.hadRecentInput) w.cls += e.value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto('/')
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  const step = page.viewportSize()!.height / 2
  for (let y = 0; y < height; y += step) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(40)
    const [sw, cw] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ])
    expect(sw).toBeLessThanOrEqual(cw)
  }
  await page.waitForTimeout(600)
  expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.1)
})
