import type { Page } from '@playwright/test'
import { expect, keepLocal, pageWithoutJs, SPARSE, test } from './helpers'

// The details sheet's look and transitions (plan 2, Task 8). The behaviour (keys, focus, Back, the
// shared-link close) is in details.spec.ts. /__details is a test-only page with made-up content:
// ?kind=work|project, &nopic=1, &nobody=1 (no summary, no body), &long=1 (an 80-character name with
// spaces and short names of 14 characters), &nospace=1 (a 64-character name without spaces),
// &blocks=all (every body block, a 120-character code line, a picture without alt text),
// &neighbours=0|1|3, &noshort=1 (the neighbours have no short name).

const dialog = (page: Page) => page.getByRole('dialog')
const phone = () => (test.info().project.use.viewport?.width ?? 1440) <= 800

/** The sheet's own scroll box never scrolls sideways, and neither does the page. */
async function noSideways(page: Page) {
  const r = await page.evaluate(() => {
    const box = document.querySelector<HTMLElement>('[data-sheet-page]')!
    return {
      box: box.scrollWidth - box.clientWidth,
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  expect(r.box, 'sheet scrolls sideways').toBeLessThanOrEqual(0)
  expect(r.doc, 'page scrolls sideways').toBeLessThanOrEqual(0)
}

/** Every element matched lies inside the box of `outer` (1px of rounding allowed). */
async function allInside(page: Page, inner: string, outer: string) {
  const bad = await page.evaluate(
    ([inner, outer]) => {
      const o = document.querySelector(outer)!.getBoundingClientRect()
      return [...document.querySelectorAll(inner)]
        .map((el) => [el.tagName, el.getBoundingClientRect()] as const)
        .filter(([, r]) => r.left < o.left - 1 || r.right > o.right + 1)
        .map(([t, r]) => `${t} ${Math.round(r.left)}..${Math.round(r.right)} not in ${Math.round(o.left)}..${Math.round(o.right)}`)
    },
    [inner, outer],
  )
  expect(bad).toEqual([])
}

test.describe('layout', () => {
  test('a job: year, name in a bar, role and badges on one side; picture, summary and body on the other', async ({
    page,
  }) => {
    await page.goto('/work/acme')
    const d = dialog(page)
    await expect(d.locator('[data-when] b')).toHaveText('2023')
    await expect(d.locator('[data-when] span')).toHaveText('Mar 2023 – now.')
    await expect(d.locator('[data-side] h2')).toHaveText('Acme Corp')
    await expect(d.locator('[data-side]').getByText('Developer.')).toBeVisible()
    await expect(d.locator('[data-side]').getByRole('list', { name: 'Built with' }).getByRole('listitem')).toHaveText([
      'TypeScript',
      'Next.js',
    ])
    const lead = d.locator('[data-lead] img')
    await expect(lead).toHaveAttribute('alt', 'Acme office')
    await expect(d.locator('[data-body] p').first()).toHaveText('Builds things at Acme.')
    // The name sits in a black bar with white words.
    const bar = await d.locator('[data-side] h2 [data-bar]').evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.backgroundColor, s.color]
    })
    expect(bar).toEqual(['rgb(0, 0, 0)', 'rgb(255, 255, 255)'])
    // The picture is 16:9 and covers its box.
    const box = await d.locator('[data-lead]').boundingBox()
    expect(Math.abs(box!.width / box!.height - 16 / 9)).toBeLessThan(0.02)
    expect(await lead.evaluate((el) => getComputedStyle(el).objectFit)).toBe('cover')

    const side = (await d.locator('[data-side]').boundingBox())!
    if (phone()) {
      // Phones: one column, picture first, then the side, then the body; nothing sticks.
      expect(box!.y).toBeLessThan(side.y)
      expect(await d.locator('[data-side]').evaluate((el) => getComputedStyle(el).position)).not.toBe('sticky')
    } else {
      // Wide screens: the side is left of the picture and sticks while the body scrolls.
      expect(side.x + side.width).toBeLessThanOrEqual(box!.x)
      expect(await d.locator('[data-side]').evaluate((el) => getComputedStyle(el).position)).toBe('sticky')
      await page.locator('[data-sheet-page]').evaluate((el) => el.scrollTo(0, 300))
      await expect.poll(async () => (await d.locator('[data-side]').boundingBox())!.y).toBeCloseTo(side.y, 0)
    }
    await noSideways(page)
  })

  test('a project: its year large, no role, links as buttons', async ({ page }) => {
    await page.goto('/projects/first-project')
    const d = dialog(page)
    await expect(d.locator('[data-when] b')).toHaveText('2024')
    await expect(d.locator('[data-when] span')).toHaveCount(0)
    await expect(d.locator('[data-side] h2')).toHaveText('First Project')
    await expect(d.getByRole('list', { name: 'Links' }).getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      'https://example.com',
    )
    await noSideways(page)
  })

  test('no picture: no empty box, the initials are drawn and named for screen readers', async ({ page }) => {
    for (const path of ['/work/globex', '/__details?kind=work&nopic=1', '/__details?kind=project&nopic=1']) {
      await page.goto(path)
      const d = dialog(page)
      await expect(d.locator('[data-lead] img'), path).toHaveCount(0)
      const canvas = d.locator('[data-lead] canvas')
      await expect(canvas, path).toHaveAttribute('role', 'img')
      const name = (await d.locator('h2').textContent())!.trim()
      await expect(canvas, path).toHaveAttribute('aria-label', name)
      await expect(canvas, path).toHaveAttribute('data-drawn', '1')
      const c = await canvas.evaluate((el) => {
        const cv = el as HTMLCanvasElement
        return { w: cv.width, cw: cv.clientWidth, ch: cv.clientHeight }
      })
      expect(c.cw, path).toBeGreaterThan(100)
      expect(Math.abs(c.cw / c.ch - 16 / 9), path).toBeLessThan(0.02)
      expect(c.w / c.cw, path).toBeLessThanOrEqual(2)
    }
  })

  test('no summary, body or picture: no empty gaps under the lead', async ({ page }) => {
    await page.goto('/__details?kind=work&nobody=1')
    const d = dialog(page)
    await expect(d.locator('[data-body]')).toHaveCount(0)
    // The page is no taller than the screen plus its own padding: nothing empty is reserved.
    const tall = await page.locator('[data-sheet-page]').evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(tall).toBeLessThan(phone() ? 700 : 40)
  })

  test('the body: all four block types sit inside the column and never widen it', async ({ page }) => {
    await page.goto('/__details?kind=work&blocks=all')
    const d = dialog(page)
    const body = d.locator('[data-body]')
    await expect(body.locator('figure')).toHaveCount(2)
    await expect(body.locator('figure img')).toHaveCount(3)
    await expect(body.locator('blockquote')).toHaveText('A pull quote that says something.')
    await expect(body.locator('pre')).toHaveCount(1)
    await expect(body.locator('h3')).toHaveCount(1)
    await expect(body.locator('h4')).toHaveCount(1)
    await expect(body.locator('ul li')).toHaveCount(3)
    await expect(body.locator('ol li')).toHaveCount(2)
    await allInside(page, '[data-body] > *, [data-body] img, [data-body] pre', '[data-body]')
    // The 120-character line scrolls inside the code block.
    const pre = await body.locator('pre').evaluate((el) => ({
      sw: el.scrollWidth,
      cw: el.clientWidth,
      bg: getComputedStyle(el).backgroundColor,
      ox: getComputedStyle(el).overflowX,
    }))
    expect(pre.sw).toBeGreaterThan(pre.cw)
    expect(pre.bg).toBe('rgb(0, 0, 0)')
    expect(pre.ox).toBe('auto')
    // A picture without alt text is marked as decoration.
    await expect(body.locator('img[alt=""]')).toHaveCount(1)
    expect(await body.locator('img:not([alt])').count()).toBe(0)
    // Headings in the wide font, in capitals; links dark red and underlined; list bullets in red.
    const look = await body.evaluate((b) => {
      const h4 = getComputedStyle(b.querySelector('h4')!)
      const a = getComputedStyle(b.querySelector('a')!)
      const ul = getComputedStyle(b.querySelector('ul')!)
      const marker = getComputedStyle(b.querySelector('li')!, '::marker')
      return {
        h4: [h4.fontFamily.includes('Syncopate') || h4.fontFamily.includes('wide'), h4.textTransform],
        a: [a.color, a.textDecorationLine],
        ul: ul.listStyleType,
        marker: marker.color,
      }
    })
    expect(look.h4).toEqual([true, 'uppercase'])
    expect(look.a).toEqual(['rgb(169, 15, 39)', 'underline'])
    expect(look.ul).toBe('disc')
    expect(look.marker).toBe('rgb(200, 16, 46)')
    // Long words without spaces wrap.
    await allInside(page, '[data-body] p', '[data-body]')
    await noSideways(page)
  })

  test('a name is set so no word breaks in the middle (each capital measured)', async ({ page }) => {
    // FIXTURE COMPANY: two wide words, one a line, never "COMPAN / Y".
    await page.goto('/__details?kind=work&nobody=1')
    const lines = await page.locator('[data-side] h2 [data-bar]').evaluate((el) => el.getClientRects().length)
    expect(lines).toBe(2)
  })

  test('an 80-character name wraps inside its bar; a long name without spaces never overflows', async ({ page }) => {
    for (const q of ['long=1', 'nospace=1']) {
      await page.goto(`/__details?kind=work&${q}`)
      const r = await page.evaluate(() => {
        const bar = document.querySelector('[data-side] h2 [data-bar]')!
        const lead = document.querySelector('[data-lead]')!.getBoundingClientRect()
        const rects = [...bar.getClientRects()]
        return {
          lines: rects.length,
          left: Math.min(...rects.map((x) => x.left)),
          right: Math.max(...rects.map((x) => x.right)),
          leadLeft: lead.left,
          leadTop: lead.top,
        }
      })
      expect(r.lines, q).toBeGreaterThan(1)
      expect(r.lines, q).toBeLessThanOrEqual(6)
      // On screen, and on wide screens clear of the picture beside it (the bar may lean into the gap).
      expect(r.left, q).toBeGreaterThanOrEqual(0)
      expect(r.right, q).toBeLessThanOrEqual(test.info().project.use.viewport!.width)
      if (!phone()) expect(r.right, q).toBeLessThan(r.leadLeft)
      await noSideways(page)
    }
  })
})

test.describe('neighbours', () => {
  test('the neighbours show their short names, and a 14-character name fits its control', async ({ page }) => {
    await page.goto('/__details?kind=work&neighbours=3&long=1')
    const d = dialog(page)
    const prev = d.getByRole('link', { name: /^Previous/ })
    const next = d.getByRole('link', { name: /^Next/ })
    await expect(prev).toHaveAccessibleName('Previous: Fourteen Chars')
    await expect(next).toHaveAccessibleName('Next: Abcdefghijklmn')
    for (const link of [prev, next]) {
      const fit = await link.locator('b').evaluate((b) => {
        const r = b.getBoundingClientRect()
        const p = b.closest('a')!.getBoundingClientRect()
        return {
          inside: r.left >= p.left - 1 && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1,
          cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1,
        }
      })
      expect(fit.inside).toBe(true)
      expect(fit.cut).toBe(false)
    }
    await noSideways(page)
  })

  test('without a short name, the full name is cut short with an ellipsis', async ({ page }) => {
    await page.goto('/__details?kind=work&neighbours=3&noshort=1')
    const next = dialog(page).getByRole('link', { name: /^Next/ })
    await expect(next).toHaveAccessibleName(/^Next: A Company With A Very Long Name/)
    const b = await next.locator('b').evaluate((el) => {
      const s = getComputedStyle(el)
      return { overflow: s.overflow, ellipsis: s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' }
    })
    expect(b.overflow).toBe('hidden')
    expect(b.ellipsis).toBe(true)
    await noSideways(page)
  })

  test('with one item there are no neighbour controls', async ({ page }) => {
    await page.goto('/__details?kind=project&neighbours=0')
    await expect(dialog(page).getByRole('link', { name: /^(Previous|Next)/ })).toHaveCount(0)
    await expect(dialog(page).getByRole('link', { name: 'Close' })).toBeVisible()
  })

  test('the controls: edges on wide screens, one bottom bar on phones, Close always reachable', async ({ page }) => {
    await page.goto('/__details?kind=work&neighbours=3')
    const d = dialog(page)
    const vw = test.info().project.use.viewport!.width
    const vh = test.info().project.use.viewport!.height
    const prev = (await d.getByRole('link', { name: /^Previous/ }).boundingBox())!
    const next = (await d.getByRole('link', { name: /^Next/ }).boundingBox())!
    const close = (await d.getByRole('link', { name: 'Close' }).boundingBox())!
    if (phone()) {
      for (const b of [prev, next, close]) expect(b.y + b.height).toBeGreaterThan(vh - 90)
      expect(prev.x).toBeLessThan(close.x)
      expect(close.x + close.width).toBeLessThan(next.x + next.width)
    } else {
      expect(prev.x).toBeLessThan(10)
      expect(next.x + next.width).toBeGreaterThan(vw - 10)
      expect(prev.height).toBeGreaterThan(vh * 0.9)
      expect(close.y).toBeLessThan(150)
    }
  })

  test('Tab never leaves the dialog, and every control shows a focus ring (red; white inside the edge panels)', async ({ page }) => {
    await page.goto('/__details?kind=work&neighbours=3&blocks=all')
    await expect(page.locator('#scroll')).toHaveAttribute('inert', '')
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      const r = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement
        const s = getComputedStyle(a)
        return {
          inside: a.closest('[role="dialog"]') !== null,
          name: a.getAttribute('aria-label') || a.textContent?.trim().slice(0, 30) || a.tagName,
          ring: [s.outlineStyle, s.outlineWidth, s.outlineColor],
          // Wide screens: the neighbours' panels run off the screen, so their ring is white, inside the black panel.
          edge: a.matches('.sheet-nb') && innerWidth > 800,
        }
      })
      expect(r.inside, `Tab ${i + 1}`).toBe(true)
      seen.add(r.name)
      expect(r.ring, r.name).toEqual(['solid', '3px', r.edge ? 'rgb(255, 255, 255)' : 'rgb(200, 16, 46)'])
    }
    expect([...seen].some((n) => n.startsWith('Next'))).toBe(true)
    expect([...seen].some((n) => n.startsWith('Close'))).toBe(true)
  })

  test('a Tab pressed before the scripts run keeps its place: the sheet does not take focus back to its title', async ({
    page,
  }) => {
    // The scripts are held until after the first Tab, so the sheet opens (its focus effect runs) after the
    // visitor has already moved into it, as happened on a slow CI runner.
    let release!: () => void
    const held = new Promise<void>((r) => (release = r))
    await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, async (route) => {
      await held
      await route.continue()
    })
    await page.goto('/__details?kind=work&neighbours=3', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#scroll')).toHaveAttribute('inert', '')
    await page.keyboard.press('Tab')
    const reached = await page.evaluate(() => document.activeElement?.textContent?.trim())
    expect(reached).toBe('Close')
    release()
    // The scripts arrive and React takes over the sheet (it marks its elements), then its effects run.
    await expect
      .poll(() => page.locator('[data-details]').evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactFiber'))))
      .toBe(true)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.waitForTimeout(300)
    await expect(dialog(page).getByRole('link', { name: 'Close' })).toBeFocused()
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)
    expect(ring).toBe('solid')
  })

  test('Close is the first stop in the Tab order (as in plan 1): Tab from the last control wraps to it', async ({
    page,
  }) => {
    await page.goto('/work/acme')
    await expect(dialog(page).getByRole('heading', { name: 'Acme Corp' })).toBeFocused()
    const order = await dialog(page).evaluate((d) =>
      [...d.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')].map(
        (el) => el.textContent?.trim() ?? '',
      ),
    )
    expect(order[0]).toBe('Close')
    await dialog(page).getByRole('link', { name: /^Next/ }).focus()
    expect(order.at(-1)).toMatch(/^Next/)
    await page.keyboard.press('Tab')
    await expect(dialog(page).getByRole('link', { name: 'Close' })).toBeFocused()
  })

  test('moving to a neighbour plays one red slash across, hidden from screen readers', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await page.keyboard.press('ArrowRight')
    const cut = page.locator('.sheet-cut')
    await expect(cut).toHaveCount(1)
    await expect(cut).toHaveAttribute('aria-hidden', 'true')
    // A second move while it crosses does not start another one.
    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(/\/work\/acme$/)
    expect(await cut.count()).toBeLessThanOrEqual(1)
    await expect(cut).toHaveCount(0, { timeout: 2000 })
  })
})

test.describe('transitions', () => {
  test('opening grows (opening, then open); closing is faster and finishes before the address changes', async ({
    page,
  }) => {
    await page.goto('/')
    await page.evaluate(() => {
      const w = window as unknown as { states: string[]; durations: Record<string, number> }
      w.states = []
      w.durations = {}
      new MutationObserver(() => {
        const s = document.querySelector('[data-details]')
        const state = s?.getAttribute('data-state')
        if (state && w.states[w.states.length - 1] !== state) {
          w.states.push(state)
          const paper = s!.querySelector('[data-paper]')!
          const end = paper
            .getAnimations()
            .map((a) => Number(a.effect!.getComputedTiming().endTime))
            .reduce((x, y) => Math.max(x, y), 0)
          w.durations[state] = end
        }
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state'] })
    })
    await page.locator('#open-work-acme').click()
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await expect(page.locator('html')).toHaveClass(/sheet-open/)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('html')).not.toHaveClass(/sheet-open/)
    const w = await page.evaluate(() => {
      const { states, durations } = window as unknown as { states: string[]; durations: Record<string, number> }
      return { states, durations }
    })
    expect(w.states).toEqual(['opening', 'open', 'closing'])
    expect(w.durations.opening).toBeGreaterThan(400)
    expect(w.durations.opening).toBeLessThanOrEqual(700)
    expect(w.durations.closing).toBeGreaterThan(100)
    expect(w.durations.closing).toBeLessThan(w.durations.opening)
    await expect(page.locator('#open-work-acme')).toBeFocused()
  })

  test('reduced motion: fully shown in the first frame after the click, and closes at once', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      baseURL,
      viewport: test.info().project.use.viewport,
      isMobile: test.info().project.use.isMobile,
      hasTouch: test.info().project.use.hasTouch,
    })
    await keepLocal(context)
    const page = await context.newPage()
    await page.goto('/')
    await page.evaluate(() => {
      const w = window as unknown as { first: unknown }
      const look = () => {
        const s = document.querySelector('[data-details]')
        if (!s) return requestAnimationFrame(look)
        // The first frame in which the sheet exists.
        requestAnimationFrame(() => {
          const paper = s.querySelector<HTMLElement>('[data-paper]')!
          const cols = s.querySelector<HTMLElement>('[data-cols]')!
          w.first = {
            state: s.getAttribute('data-state'),
            animations: s.getAnimations({ subtree: true }).length,
            clip: getComputedStyle(paper).clipPath,
            opacity: getComputedStyle(cols).opacity,
          }
        })
      }
      requestAnimationFrame(look)
    })
    await page.locator('#open-work-acme').click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { first: unknown }).first)).toEqual({
      state: 'open',
      animations: 0,
      clip: 'none',
      opacity: '1',
    })
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(/\/work\/globex$/)
    await expect(dialog(page).getByRole('heading', { name: 'Globex' })).toBeFocused()
    await expect(page.locator('.sheet-cut')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/)
    await context.close()
  })

  test('Back during the opening leaves nothing behind: page scrolls, not inert, no second step back', async ({
    page,
  }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    // Back in the same task that reads the state, so it is certain the opening was still playing.
    const pressedDuring = await page.evaluate(() => {
      const state = document.querySelector('[data-details]')?.getAttribute('data-state')
      history.back()
      return state
    })
    expect(pressedDuring).toBe('opening')
    await expect(page).toHaveURL(/\/$/)
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.locator('html')).not.toHaveClass(/sheet-open/)
    await expect(page.locator('#scroll')).not.toHaveAttribute('inert', '')
    await page.waitForTimeout(900)
    await expect(page).toHaveURL(/\/$/)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe('hidden')
  })

  test('Back during the closing leaves the visitor on the home page (no second step back)', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await page.keyboard.press('Escape')
    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(900)
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('html')).not.toHaveClass(/sheet-open/)
    await expect(page.locator('#scroll')).not.toHaveAttribute('inert', '')
  })

  test('the page behind does not scroll while the details are open', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => window.scrollTo(0, 400))
    await page.locator('#open-work-acme').click()
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    const before = await page.evaluate(() => window.scrollY)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe('hidden')
    await page.mouse.move(200, 400)
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => window.scrollY)).toBe(before)
  })

  test('a shared link opens without growing and closes to its place in the scroll', async ({ page }) => {
    await page.goto('/work/acme')
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await expect(page.locator('html')).toHaveClass(/sheet-open/)
    await dialog(page).getByRole('link', { name: 'Close' }).click()
    await expect(page).toHaveURL(/\/#work-acme$/)
    await expect(page.locator('html')).not.toHaveClass(/sheet-open/)
    await expect(page.locator('#work-acme')).toBeInViewport()
    await expect(page.locator('#open-work-acme')).toBeFocused()
  })

  test('layout shift stays under 0.1 on the home page through open and close, and on a details load', async ({
    page,
  }) => {
    const watch = () =>
      page.evaluate(() => {
        const w = window as unknown as { cls: number }
        w.cls = 0
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
            if (!e.hadRecentInput) w.cls += e.value
        }).observe({ type: 'layout-shift', buffered: true })
      })
    const cls = () => page.evaluate(() => (window as unknown as { cls: number }).cls)
    await page.goto('/work/acme')
    await watch()
    await page.waitForTimeout(800)
    expect(await cls(), 'details load').toBeLessThan(0.1)

    await page.goto('/')
    await watch()
    await page.locator('#open-work-acme').click()
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(/\/work\/globex$/)
    // The neighbour is on screen before Escape (as in details.spec): under load the address can change first.
    await expect(dialog(page).getByRole('heading', { name: 'Globex' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(500)
    expect(await cls(), 'open, move, close').toBeLessThan(0.1)
  })

  test('the sparse site (one job) opens and closes the same way', async ({ page }) => {
    await page.goto(`${SPARSE}/work/acme`)
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await expect(dialog(page).getByRole('link', { name: /^(Previous|Next)/ })).toHaveCount(0)
  })
})

test('without JavaScript the details are a complete page with working links', async ({ browser, baseURL }) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.goto('/work/acme')
  const d = page.getByRole('dialog')
  await expect(d.locator('[data-lead] img')).toBeVisible()
  await expect(d.locator('[data-side] h2')).toBeVisible()
  await expect(d.getByText('Details about Acme.')).toBeVisible()
  await expect(d.getByRole('link', { name: /^Next/ })).toHaveAttribute('href', '/work/globex')
  await d.getByRole('link', { name: /^Next/ }).click()
  await expect(page).toHaveURL(/\/work\/globex$/)
  await expect(d.locator('[data-side] h2')).toHaveText('Globex')
  await page.context().close()
})
