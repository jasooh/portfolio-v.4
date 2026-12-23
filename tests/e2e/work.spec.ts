import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, SPARSE, test } from './helpers'

// The work panels (src/sections/Work.tsx + WorkPanels.tsx). The full fixture has two jobs, newest
// first: acme (with a picture) and globex (no picture). The test-only page /__panels renders the
// same section with made-up jobs: ?n=jobs, &long=1 (70-character names without spaces on the first
// two), &nopic=1 (the first job has no picture), &pic=wide|tall|tiny (an awkward picture shape).

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

const phone = () => test.info().project.name === 'phone'
const job = (page: Page, slug: string) => page.locator(`#work-${slug}`)
const panelButton = (page: Page, slug: string) => job(page, slug).locator('[data-hit]')

/** Scrolls so the top of the work section is `top` px above the top of the screen. */
const scrollIntoWork = (page: Page, root: string, top = 0) =>
  page.evaluate(
    ([r, t]) => {
      const s = document.querySelector(`${r} [data-work]`)!.getBoundingClientRect()
      window.scrollTo({ top: s.top + scrollY + (t as number), behavior: 'instant' })
    },
    [root, top] as const,
  )

async function openPanels(page: Page, query: string) {
  await page.goto(`/__panels?${query}`)
  await expect(page.locator('#fx [data-work]')).toHaveAttribute('data-enhanced', '')
  await scrollIntoWork(page, '#fx')
  await page.waitForTimeout(250)
}

/** What each panel looks like now: its box, whether it is open, and whether its words fit inside it. */
const panels = (page: Page, root: string) =>
  page.locator(`${root} [data-job]`).evaluateAll((items) =>
    items.map((li) => {
      // Every panel has the same layout box and is cut to its width by clip-path; its button covers
      // exactly the visible part, so the button is the panel's box here.
      const hit = li.querySelector<HTMLElement>('[data-hit]')!
      const box = hit.getBoundingClientRect()
      const words = [...li.querySelectorAll<HTMLElement>('[data-tag] > *, [data-full] > *, [data-odate]')].filter(
        (el) => el.getBoundingClientRect().width > 2 && getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).opacity !== '0' && el.getClientRects().length > 0 && getComputedStyle(el.closest('[data-tag],[data-full],[data-odate]')!).opacity !== '0',
      )
      // Exact shapes, not bounding boxes: an element's corners are its centre plus its half size turned by
      // every transform from the panel down to it (translations only move the centre, which the
      // bounding box already gives). A word fits when all its corners fall inside the panel's button.
      const linear = (el: Element) => {
        let m = new DOMMatrix()
        for (let e: Element | null = el; e && e !== li.parentElement; e = e.parentElement) {
          const t = getComputedStyle(e).transform
          if (t !== 'none') {
            const k = new DOMMatrix(t)
            m = new DOMMatrix([k.a, k.b, k.c, k.d, 0, 0]).multiply(m)
          }
        }
        return m
      }
      const corners = (el: HTMLElement) => {
        const r = el.getBoundingClientRect()
        const m = linear(el)
        const [cx, cy, w, h] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2, el.offsetWidth / 2, el.offsetHeight / 2]
        return [[-w, -h], [w, -h], [-w, h], [w, h]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m)).map((q) => [cx + q.x, cy + q.y])
      }
      const panelInverse = linear(hit).inverse()
      const [hx, hy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2]
      const inside = ([x, y]: number[]) => {
        const q = new DOMPoint(x - hx, y - hy).matrixTransform(panelInverse)
        return Math.abs(q.x) <= hit.offsetWidth / 2 + 2 && Math.abs(q.y) <= hit.offsetHeight / 2 + 2
      }
      const outside = words.flatMap((el) => {
        const r = el.getBoundingClientRect()
        const clipped = el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis'
        const off = !corners(el).every(inside)
        const offScreen = r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1
        return clipped || off || offScreen ? [`${el.className || el.tagName}: ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`] : []
      })
      return {
        id: li.id,
        on: li.hasAttribute('data-on'),
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        // Layout sizes: the leaning box's bounding width also counts the slant.
        width: hit.offsetWidth,
        height: hit.offsetHeight,
        transform: getComputedStyle(li).transform,
        tagOpacity: getComputedStyle(li.querySelector('[data-tag]')!).opacity,
        outside,
      }
    }),
  )

test.describe('home page', () => {
  test('the newest job is open on load; the others are closed buttons', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('[data-work]')).toHaveAttribute('data-enhanced', '')
    await expect(job(page, 'acme')).toHaveAttribute('data-on', /.*/)
    await expect(job(page, 'globex')).not.toHaveAttribute('data-on', /.*/)
    await expect(panelButton(page, 'acme')).toHaveAttribute('aria-expanded', 'true')
    await expect(panelButton(page, 'globex')).toHaveAttribute('aria-expanded', 'false')
    await expect(panelButton(page, 'globex')).toHaveAccessibleName(/Globex/)
    await scrollIntoWork(page, '')
    await expect(page.locator('#open-work-acme')).toBeVisible()
    await expect(page.locator('#open-work-globex')).toBeHidden()
    await expect(job(page, 'acme').getByRole('heading', { level: 3, name: 'Acme Corp' })).toBeVisible()
  })

  test('Tab reaches each panel button and the open panel’s link in order, with a visible focus ring', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('[data-work]')).toHaveAttribute('data-enhanced', '')
    const seen: string[] = []
    for (let i = 0; i < 25 && seen.length < 3; i++) {
      await page.keyboard.press('Tab')
      const f = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        if (!el.closest('[data-work]')) return null
        const s = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        return {
          what: el.matches('[data-hit]') ? `button ${el.closest('li')!.id}` : `link ${el.id}`,
          closed: el.matches('[data-hit]') && !el.closest('li')!.hasAttribute('data-on'),
          outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
          onScreen: r.bottom > 0 && r.top < innerHeight && r.width > 0,
        }
      })
      if (!f) continue
      seen.push(f.what)
      // Red on paper; paper-white on a closed panel, which is dark (red there would be only 3.2:1).
      expect(f.outline, f.what).toBe(f.closed ? 'solid 3px rgb(236, 237, 239)' : 'solid 3px rgb(200, 16, 46)')
      expect(f.onScreen, f.what).toBe(true)
    }
    expect(seen).toEqual(['button work-acme', 'link open-work-acme', 'button work-globex'])
  })

  test('Enter on a closed panel opens it and does not navigate; its link then opens details and Back returns to it', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('[data-work]')).toHaveAttribute('data-enhanced', '')
    await scrollIntoWork(page, '')
    await panelButton(page, 'globex').focus()
    await page.keyboard.press('Enter')
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    await expect(job(page, 'acme')).not.toHaveAttribute('data-on', /.*/)
    await expect(panelButton(page, 'globex')).toHaveAttribute('aria-expanded', 'true')
    await expect(page).toHaveURL(/\/$/)
    await expect(panelButton(page, 'globex')).toBeFocused()
    await page.waitForTimeout(900) // the smooth scroll settles
    const link = page.locator('#open-work-globex')
    await expect(link).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/work\/globex$/)
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Globex' })).toBeFocused()
    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    await expect(link).toBeFocused()
  })

  test('Enter on a closed panel marks it open at once, and a quick Tab reaches its link', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('[data-work]')).toHaveAttribute('data-enhanced', '')
    await scrollIntoWork(page, '')
    await panelButton(page, 'globex').focus()
    await page.keyboard.press('Enter')
    // Read at once, before the smooth scroll arrives (no waiting assertion).
    expect(await panelButton(page, 'globex').getAttribute('aria-expanded')).toBe('true')
    expect(await panelButton(page, 'acme').getAttribute('aria-expanded')).toBe('false')
    await page.keyboard.press('Tab')
    await expect(page.locator('#open-work-globex')).toBeFocused()
    // The scroll on its way does not flip it back.
    await page.waitForTimeout(900)
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    await expect(panelButton(page, 'globex')).toHaveAttribute('aria-expanded', 'true')
  })

  test('clicking a closed panel scrolls the pinned stage to it', async ({ page }) => {
    await page.goto('/')
    await scrollIntoWork(page, '')
    const before = await page.evaluate(() => scrollY)
    await panelButton(page, 'globex').click()
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 100)
    await expect(page).toHaveURL(/\/$/)
  })

  test('the wheel during the smooth scroll to a clicked panel hands picking back to the scroll at once', async ({
    page,
  }) => {
    test.skip(phone(), 'the wheel and the pinned stage are tried on a computer')
    await page.goto('/')
    await scrollIntoWork(page, '')
    await page.mouse.move(700, 400)
    await panelButton(page, 'globex').click()
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    // The visitor scrolls back up straight away: the first panel's share of the stage opens it again,
    // well before the 1.5 s the click's guard would otherwise last.
    await page.mouse.wheel(0, -100)
    await expect(job(page, 'acme')).toHaveAttribute('data-on', /.*/, { timeout: 1000 })
  })

  test('hovering the open panel’s picture brings back its colour', async ({ page }) => {
    await page.goto('/')
    await scrollIntoWork(page, '')
    const img = job(page, 'acme').locator('img')
    await expect(img).toBeVisible()
    await expect.poll(() => img.evaluate((el) => getComputedStyle(el).filter)).toMatch(/grayscale\((1|100%)\)/)
    await page.mouse.move(0, 0)
    const box = (await img.boundingBox())!
    // The middle of the visible strip of the picture (the panel crops it).
    // The middle of the visible strip of the picture (the panel crops it): the panel's right side on
    // wide screens (its slanted edge is a half slant in from the box's right at mid-height), the top on phones.
    const r = await job(page, 'acme').locator('[data-hit]').evaluate((el) => {
      const b = el.getBoundingClientRect()
      return innerWidth <= 800 ? { x: b.left + b.width / 2, y: b.top + 50 } : { x: b.right - 200, y: b.top + b.height / 2 }
    })
    expect(box.width).toBeGreaterThan(0)
    await page.mouse.move(r.x, r.y)
    await expect.poll(() => img.evaluate((el) => getComputedStyle(el).filter)).not.toMatch(/grayscale\((1|100%)\)/)
  })

  test('a job without a picture has no picture area', async ({ page }) => {
    await page.goto('/')
    await expect(job(page, 'globex').locator('img, [data-thumb]')).toHaveCount(0)
    await expect(job(page, 'globex')).toHaveAttribute('data-bare', /.*/)
  })

  test('an address pointing at a closed panel opens that panel', async ({ page }) => {
    await page.goto('/#work-globex')
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    await expect(job(page, 'globex')).toBeInViewport()
    await expect(page.locator('#open-work-globex')).toBeVisible()
  })

  test('closing shared details of a closed job opens its panel and focuses its link', async ({ page }) => {
    await page.goto('/work/globex')
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click()
    await expect(page).toHaveURL(/\/#work-globex$/)
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    await expect(page.locator('#open-work-globex')).toBeFocused()
  })

  test('the menu’s Work link lands at the top of the section with the newest job open', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' }).click()
    await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('#work')!.getBoundingClientRect().top))).toBeLessThan(4)
    await expect(job(page, 'acme')).toHaveAttribute('data-on', /.*/)
  })

  test('two jobs fill the stage with no gap and no sliver of a panel', async ({ page }) => {
    await page.goto('/')
    await scrollIntoWork(page, '')
    await page.waitForTimeout(800)
    const [a, b] = await panels(page, '')
    const vw = await page.evaluate(() => innerWidth)
    if (phone()) {
      expect(b.top - a.bottom).toBeLessThan(12)
      expect(a.height).toBeGreaterThan(b.height * 4)
      expect(b.height).toBeGreaterThan(40)
    } else {
      expect(a.left).toBeLessThanOrEqual(0)
      expect(b.right).toBeGreaterThanOrEqual(vw)
      expect(b.left - a.right).toBeLessThan(12)
      expect(a.width).toBeGreaterThan(b.width * 4)
      // The closed panel keeps a real strip on screen, with its name and years inside it.
      expect(vw - b.left).toBeGreaterThan(80)
    }
    expect([...a.outside, ...b.outside]).toEqual([])
  })

  test('one job is one open panel across the whole stage', async ({ page }) => {
    await page.goto(`${SPARSE}/`)
    await scrollIntoWork(page, '')
    await page.waitForTimeout(400)
    const [a] = await panels(page, '')
    const { vw, vh } = await page.evaluate(() => ({ vw: innerWidth, vh: innerHeight }))
    expect(a.on).toBe(true)
    if (phone()) expect(a.height).toBeGreaterThan(vh * 0.8)
    else {
      expect(a.left).toBeLessThanOrEqual(0)
      expect(a.right).toBeGreaterThanOrEqual(vw)
    }
    expect(a.outside).toEqual([])
    await expect(page.locator('[data-hit]')).toHaveAttribute('aria-expanded', 'true')
  })

  test('the tattoo draws only on desktop, only on screen, never inside the open panel, and stops behind details', async ({ page }) => {
    await page.goto('/')
    const ink = page.locator('#work [data-ink]')
    await scrollIntoWork(page, '', 200)
    if (phone()) {
      await page.waitForTimeout(1500)
      await expect(ink).toBeHidden()
      expect(await ink.getAttribute('data-live')).not.toBe('1')
      return
    }
    await expect(ink).toHaveAttribute('data-live', '1', { timeout: 10_000 })
    const drawn = await ink.evaluate((c: HTMLCanvasElement) => {
      const x = c.getContext('2d')!
      const all = x.getImageData(0, 0, c.width, c.height).data
      let lit = 0
      for (let k = 3; k < all.length; k += 4) if (all[k]) lit++
      // The open panel's middle, in canvas pixels (the panel leans, so a box well inside it).
      const on = document.querySelector('#work [data-job][data-on] [data-hit]')!.getBoundingClientRect()
      const box = c.getBoundingClientRect()
      const q = c.width / box.width
      const x0 = (on.left + on.width * 0.35 - box.left) * q
      const y0 = (on.top + on.height * 0.3 - box.top) * q
      const inside = x.getImageData(x0, y0, on.width * 0.3 * q, on.height * 0.4 * q).data
      let litInside = 0
      for (let k = 3; k < inside.length; k += 4) if (inside[k]) litInside++
      return { lit, litInside, dpr: q }
    })
    expect(drawn.lit).toBeGreaterThan(500)
    expect(drawn.litInside).toBe(0)
    expect(drawn.dpr).toBeLessThanOrEqual(2)
    // Off screen: stops.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect(ink).toHaveAttribute('data-live', '0')
    // Behind open details (the page is inert): stops.
    await scrollIntoWork(page, '', 200)
    await expect(ink).toHaveAttribute('data-live', '1')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    await expect(ink).toHaveAttribute('data-live', '0')
  })

  test('the panels add no scroll listener and no observer of their own', async ({ page }) => {
    await page.addInitScript(`
      window.__scroll = 0; window.__watchers = new Set(); window.__stageWatchers = new Set();
      const IO = window.IntersectionObserver;
      window.IntersectionObserver = class extends IO {
        observe(el) {
          // Next's links watch themselves for prefetching; that is the router's, not the panels'.
          if (el.closest && el.closest('[data-work]') && !el.matches('a')) window.__watchers.add(this);
          if (el.matches && el.matches('[data-band]')) window.__stageWatchers.add(this);
          return super.observe(el)
        }
      };
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...r) {
        // React itself listens on its root and the document; only listeners on the window watch the page's scroll.
        if (type === 'scroll' && this === window) window.__scroll++;
        return add.call(this, type, ...r);
      };
    `)
    await page.goto('/')
    await scrollIntoWork(page, '', 300)
    await page.waitForTimeout(2000)
    const r = await page.evaluate(() => {
      const w = window as unknown as { __scroll: number; __watchers: Set<unknown>; __stageWatchers: Set<unknown> }
      return {
        scroll: w.__scroll,
        watchers: w.__watchers.size,
        shared: [...w.__watchers].every((o) => w.__stageWatchers.has(o)),
      }
    })
    // One scroll listener on the whole page (Triggers), and the work section is watched only by
    // the observer that also watches the bands.
    expect(r.scroll).toBe(1)
    expect(r.watchers).toBe(1)
    expect(r.shared).toBe(true)
  })
})

test.describe('reduced motion', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
  })

  test('panels switch at once without scrolling, the stage is one screen, and there is no tattoo', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('[data-work]')).toHaveAttribute('data-enhanced', '')
    const { h, vh } = await page.evaluate(() => ({ h: document.querySelector('#work')!.getBoundingClientRect().height, vh: innerHeight }))
    expect(Math.abs(h - vh)).toBeLessThan(2)
    await scrollIntoWork(page, '')
    const before = await page.evaluate(() => scrollY)
    // A click event without Playwright's own scrolling into view: only the page's reaction counts.
    await panelButton(page, 'globex').dispatchEvent('click')
    await expect(job(page, 'globex')).toHaveAttribute('data-on', /.*/)
    expect(await page.evaluate(() => scrollY)).toBe(before)
    await expect(page.locator('#open-work-globex')).toBeVisible()
    expect(await job(page, 'globex').evaluate((li) => getComputedStyle(li).transitionDuration.split(',').every((d) => parseFloat(d) === 0))).toBe(true)
    await page.waitForTimeout(1200)
    expect(await page.locator('#work [data-ink]').getAttribute('data-live')).not.toBe('1')
  })
})

test('without JavaScript every job reads as a plain list with working links', async ({ browser, baseURL }) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.setViewportSize(test.info().project.use.viewport!)
  await page.goto('/')
  const work = page.locator('#work')
  for (const [slug, company, role, summary] of [
    ['acme', 'Acme Corp', 'Developer', 'Builds things at Acme.'],
    ['globex', 'Globex', 'Intern', 'Summer work at Globex.'],
  ]) {
    const li = job(page, slug)
    await li.scrollIntoViewIfNeeded()
    await expect(li.getByRole('heading', { level: 3, name: company })).toBeVisible()
    await expect(li.getByText(role)).toBeVisible()
    await expect(li.getByText(summary)).toBeVisible()
    await expect(li.locator(`#open-work-${slug}`)).toBeVisible()
    await expect(li.locator(`#open-work-${slug}`)).toHaveAttribute('href', `/work/${slug}`)
    await expect(li.locator('[data-hit]')).toBeHidden()
  }
  await expect(job(page, 'acme').locator('[data-full]').getByText('Mar 2023 – now.')).toBeVisible()
  await expect(work.locator('[data-odate]').first()).toBeHidden()
  await expect(job(page, 'acme').getByRole('img', { name: 'Acme office' })).toBeVisible()
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw)
  await page.locator('#open-work-globex').click()
  await expect(page).toHaveURL(/\/work\/globex$/)
  await page.context().close()
})

test.describe('many and few jobs (test page)', () => {
  // (Its 404 outside the fixture build: tests/unit/fixture.test.ts tests the guard.)
  test('the test page exists in the fixture build', async ({ page }) => {
    expect((await page.goto('/__panels?n=3'))?.status()).toBe(200)
  })

  for (const n of [1, 2, 5, 7, 11]) {
    test(`${n} jobs: panels fill the stage, words stay inside their panels, no sideways scroll`, async ({ page }) => {
      await openPanels(page, `n=${n}`)
      const list = await panels(page, '#fx')
      const { vw, vh } = await page.evaluate(() => ({ vw: innerWidth, vh: innerHeight }))
      expect(list).toHaveLength(n)
      expect(list.filter((p) => p.on).map((p) => p.id)).toEqual(['work-job-1'])
      for (const p of list) expect(p.outside, p.id).toEqual([])
      if (phone()) {
        for (let k = 1; k < n; k++) expect(list[k].top - list[k - 1].bottom).toBeLessThan(12)
        expect(list[0].top).toBeLessThan(80)
        expect(list[n - 1].bottom).toBeGreaterThan(vh - 80)
        // Stacked with the smaller slant: skewY(-5deg).
        expect(list[0].transform).toMatch(/^matrix\(1, -0\.08\d+, 0, 1/)
      } else {
        expect(list[0].left).toBeLessThanOrEqual(0)
        expect(list[n - 1].right).toBeGreaterThanOrEqual(vw)
        for (let k = 1; k < n; k++) expect(list[k].left - list[k - 1].right).toBeLessThan(12)
        expect(list[0].transform).toMatch(/^matrix\(1, 0, -0\.19\d+, 1/)
      }
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
      expect(sw).toBeLessThanOrEqual(cw)
    })
  }

  test('above 6 jobs the far panels shrink and hide their names (desktop)', async ({ page }) => {
    await openPanels(page, 'n=11')
    const list = await panels(page, '#fx')
    if (phone()) {
      // Phones keep every closed panel the same height.
      const closed = list.filter((p) => !p.on).map((p) => Math.round(p.height))
      expect(Math.max(...closed) - Math.min(...closed)).toBeLessThan(3)
      return
    }
    const near = list[1].width
    for (const k of [3, 6, 10]) {
      expect(list[k].width / near).toBeLessThan(0.6)
      expect(list[k].tagOpacity).toBe('0')
    }
    expect(list[2].tagOpacity).toBe('1')
  })

  test('selecting a far panel opens it and the panels around it grow back', async ({ page }) => {
    await openPanels(page, 'n=7')
    await page.locator('#work-job-6 [data-hit]').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#work-job-6')).toHaveAttribute('data-on', /.*/)
    await page.waitForTimeout(1000)
    const list = await panels(page, '#fx')
    for (const p of list) expect(p.outside, p.id).toEqual([])
    // Job 6 open: jobs 1 to 3 are far now (the first also keeps its room for the slant).
    if (!phone()) expect(list[1].width / list[4].width).toBeLessThan(0.6)
  })

  // Phones: a closed panel's name and years sit on one level row (the mockup) whenever the slanted
  // strip is tall enough for it; only when it is not does each word stand up on its own.
  for (const [vh, n, level] of [
    [812, 7, true],
    [812, 10, true],
    [812, 11, false],
    [667, 7, true],
    [667, 10, false],
    [667, 11, false],
  ] as const) {
    test(`phone ${vh} px tall, ${n} jobs: closed panels ${level ? 'keep the level row' : 'stand each word up'}, every name at the same x`, async ({ page }) => {
      test.skip(!phone(), 'phone layout')
      await page.setViewportSize({ width: 375, height: vh })
      await openPanels(page, `n=${n}`)
      const list = await panels(page, '#fx')
      for (const p of list) expect(p.outside, p.id).toEqual([])
      const words = await page.locator('#fx [data-job]:not([data-on])').evaluateAll((items) =>
        items.map((li) => {
          const [side, yr] = ['.work-side', '.work-yr'].map((s) => li.querySelector(s)!.getBoundingClientRect())
          return { id: li.id, sideLeft: side.left, sideY: (side.top + side.bottom) / 2, yrY: (yr.top + yr.bottom) / 2, yrRight: yr.right }
        }),
      )
      expect(words).toHaveLength(n - 1)
      for (const w of words) {
        // Level: name and years share a middle. Standing up, each follows the slant (about 20 px apart).
        if (level) expect(Math.abs(w.sideY - w.yrY), w.id).toBeLessThan(2)
        else expect(w.sideY - w.yrY, w.id).toBeGreaterThan(10)
        expect(Math.abs(w.sideLeft - words[0].sideLeft), w.id).toBeLessThan(level ? 1.5 : 3)
        expect(Math.abs(w.yrRight - words[0].yrRight), w.id).toBeLessThan(level ? 1.5 : 3)
      }
    })
  }

  test('a 70-character name without spaces wraps or ends in an ellipsis inside its panel', async ({ page }) => {
    await openPanels(page, 'n=5&long=1')
    const open = page.locator('#work-job-1 h3')
    await expect(open).toHaveText(/^[A-Za-z]{70}$/)
    const list = await panels(page, '#fx')
    for (const p of list) expect(p.outside, p.id).toEqual([])
    const fits = await open.evaluate((h) => h.scrollWidth <= h.clientWidth + 1)
    expect(fits).toBe(true)
  })

  test('a job without a picture shows no empty picture area, and awkward pictures stay in their area', async ({ page }) => {
    await openPanels(page, 'n=3&nopic=1')
    await expect(page.locator('#work-job-1 img, #work-job-1 [data-thumb]')).toHaveCount(0)
    for (const p of await panels(page, '#fx')) expect(p.outside, p.id).toEqual([])
    for (const shape of ['wide', 'tall', 'tiny']) {
      await openPanels(page, `n=3&pic=${shape}`)
      // Whatever its shape, the picture fills its strip (cropped, never stretched out of it).
      const area = await page.locator('#work-job-1 img').evaluate((img) => {
        const panel = img.closest('li')!.querySelector('[data-hit]')!.getBoundingClientRect()
        const a = img.getBoundingClientRect()
        return { fill: getComputedStyle(img).objectFit, w: (img as HTMLElement).offsetWidth, h: (img as HTMLElement).offsetHeight, inside: a.top >= panel.top - 40 && a.bottom <= panel.bottom + 40 }
      })
      expect(area.fill, shape).toBe('cover')
      expect(area.w * area.h, shape).toBeGreaterThan(5000)
      expect(area.inside, shape).toBe(true)
      for (const p of await panels(page, '#fx')) expect(p.outside, `${shape} ${p.id}`).toEqual([])
    }
  })
})
