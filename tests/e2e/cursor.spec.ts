import type { Page } from '@playwright/test'
import { expect, test } from './helpers'

// The lens cursor (src/sections/CursorGate.tsx, Cursor.tsx, src/lib/lens.ts). Mouse only: it loads
// on computers with a fine pointer that can hover, motion allowed, wider than a phone. The full
// fixture has two jobs (acme open first, globex), two projects, More and Contact.

const phone = () => test.info().project.name === 'phone'
// Only the cursor's own chunk renders this class name; it tells that chunk apart from the others.
const MARKER = 'cur-blob'

const cur = (page: Page) => page.locator('body > .cur')
const at = (page: Page) => cur(page).getAttribute('data-at')
const hasCursorAttr = (page: Page) =>
  page.evaluate(() => document.documentElement.hasAttribute('data-cursor'))
const cursorOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).cursor)

/** Moves the mouse to the middle of the first element matching `selector`. */
async function hover(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox()
  expect(box, selector).not.toBeNull()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
}

/** Every script the page asks for, from the start, and whether any of them is the cursor's chunk. */
function recordScripts(page: Page) {
  const urls: string[] = []
  page.on('request', (r) => r.resourceType() === 'script' && urls.push(r.url()))
  return {
    urls,
    cursorLoaded: async () => {
      const bodies = await Promise.all(
        [...new Set(urls)].map(async (u) => (await page.request.get(u)).text()),
      )
      return bodies.some((b) => b.includes(MARKER))
    },
  }
}

test.describe('on a computer with a mouse', () => {
  test.skip(() => phone(), 'mouse only')

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })

  test('loads late, then follows the mouse; the system cursor hides only once the lens shows', async ({
    page,
  }) => {
    const scripts = recordScripts(page)
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    // Decoration only: hidden from screen readers, never focusable, never in the way of the pointer.
    await expect(cur(page)).toHaveAttribute('aria-hidden', 'true')
    expect(await cur(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none')
    expect(await cur(page).evaluate((el) => el.matches('[tabindex], :focus-within'))).toBe(false)
    expect(await cur(page).evaluate((el) => !!el.closest('#scroll, [inert]'))).toBe(false)
    // Not shown and the system cursor untouched until a mouse moves.
    await expect(cur(page)).not.toHaveAttribute('data-in', '')
    expect(await hasCursorAttr(page)).toBe(false)
    expect(await cursorOf(page, 'header a')).toBe('pointer')

    await page.mouse.move(400, 300)
    await expect(cur(page)).toHaveAttribute('data-in', '')
    expect(await hasCursorAttr(page)).toBe(true)
    expect(await cursorOf(page, 'header a')).toBe('none')
    await expect
      .poll(() => cur(page).evaluate((el) => el.style.transform))
      .toContain('translate3d(400px, 300px')
    await page.mouse.move(700, 500)
    await expect
      .poll(() => cur(page).evaluate((el) => el.style.transform))
      .toContain('translate3d(700px, 500px')
    expect(await scripts.cursorLoaded()).toBe(true)
  })

  test('its code is not part of the first JavaScript', async ({ page }) => {
    const html = await (await page.request.get('/')).text()
    const first = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1])
    expect(first.length).toBeGreaterThan(0)
    for (const u of first) expect(await (await page.request.get(u)).text(), u).not.toContain(MARKER)
  })

  test('changes shape by section, as in the mockup', async ({ page }) => {
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    await page.mouse.move(300, 600)
    await expect.poll(() => at(page)).toBe('home')
    await expect(cur(page).locator('.cur-blob')).toHaveAttribute('style', /scale\(0\.58, 0\.58\)/)

    await hover(page, 'header a[href="/#work"]')
    await expect.poll(() => at(page)).toBe('link')
    await expect(cur(page).locator('.cur-blob')).toHaveAttribute(
      'style',
      /skewX\(-11deg\) scale\(0\.78, 0\.36\)/,
    )

    // The band: straight black and white.
    await page.evaluate(() => {
      const b = document.querySelector('main [data-band]')!.getBoundingClientRect()
      scrollTo({ top: b.top + scrollY + innerHeight * 0.5, behavior: 'instant' })
    })
    await page.mouse.move(720, 410)
    await expect.poll(() => at(page)).toBe('band')
    expect(
      await cur(page)
        .locator('.cur-blob')
        .evaluate((el) => getComputedStyle(el).backdropFilter),
    ).toContain('grayscale(1)')

    // Work: a closed panel is the slanted blade, the open panel a small slanted square, its link a link.
    await page.evaluate(() => {
      const s = document.querySelector('main [data-work]')!.getBoundingClientRect()
      scrollTo({ top: s.top + scrollY, behavior: 'instant' })
    })
    await page.waitForTimeout(300)
    await hover(page, '#work-globex [data-tag]')
    await expect.poll(() => at(page)).toBe('work')
    await expect(cur(page).locator('.cur-blob')).toHaveAttribute(
      'style',
      /skewX\(-11deg\) scale\(0\.22, 0\.96\)/,
    )
    await hover(page, '#work-acme [data-full] h3')
    await expect.poll(() => at(page)).toBe('open')
    await hover(page, '#work-acme .work-go')
    await expect.poll(() => at(page)).toBe('link')

    // Projects and More are open; Contact is the square end.
    await page.locator('#projects-first-project .proj-im').scrollIntoViewIfNeeded()
    await hover(page, '#projects-first-project .proj-im')
    await expect.poll(() => at(page)).toBe('open')
    await page.locator('main #contact h2').scrollIntoViewIfNeeded()
    await hover(page, 'main #contact h2')
    await expect.poll(() => at(page)).toBe('end')
    await hover(page, 'main #contact [data-mail]')
    await expect.poll(() => at(page)).toBe('link')
  })

  test('picks the new section after scrolling, without the mouse moving', async ({ page }) => {
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    await page.mouse.move(720, 600)
    await expect.poll(() => at(page)).toBe('home')
    await page.mouse.wheel(0, 900)
    await expect.poll(() => at(page)).toBe('band')
  })

  test('in the details: the black buttons flip, the paper is open', async ({ page }) => {
    await page.goto('/work/acme')
    await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
    await expect(cur(page)).toHaveCount(1)
    await hover(page, '[data-details] .sheet-shut')
    await expect.poll(() => at(page)).toBe('flip')
    await hover(page, '[data-details] [data-lead]')
    await expect.poll(() => at(page)).toBe('open')
    await expect(cur(page)).toHaveAttribute('data-in', '')
  })

  test('the system cursor comes back when the mouse leaves, the window loses focus or the tab hides', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    const show = async () => {
      await page.mouse.move(300 + Math.random() * 100, 600)
      await expect(cur(page)).toHaveAttribute('data-in', '')
      expect(await hasCursorAttr(page)).toBe(true)
    }
    const restored = async () => {
      await expect(cur(page)).not.toHaveAttribute('data-in', '')
      expect(await hasCursorAttr(page)).toBe(false)
      expect(await cursorOf(page, 'header a')).toBe('pointer')
    }
    await show()
    await page.evaluate(() =>
      document.documentElement.dispatchEvent(new PointerEvent('pointerleave')),
    )
    await restored()
    await show()
    await page.evaluate(() =>
      document.dispatchEvent(new MouseEvent('mouseout', { relatedTarget: null })),
    )
    await restored()
    await show()
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await restored()
    await show()
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await restored()
  })

  test('a pen or a finger hides it; a form field keeps the system cursor', async ({ page }) => {
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    await page.mouse.move(300, 600)
    await expect(cur(page)).toHaveAttribute('data-in', '')
    await page.evaluate(() =>
      window.dispatchEvent(
        new PointerEvent('pointermove', { pointerType: 'touch', clientX: 10, clientY: 10 }),
      ),
    )
    await expect(cur(page)).not.toHaveAttribute('data-in', '')
    expect(await hasCursorAttr(page)).toBe(false)

    // There is no form on the site yet; a field added for the test stands in for one.
    await page.evaluate(() => {
      const f = document.createElement('input')
      f.id = 'probe'
      f.style.cssText = 'position:fixed;left:100px;top:300px;width:200px;height:40px;z-index:30'
      document.body.append(f)
    })
    await page.mouse.move(300, 600)
    await expect(cur(page)).toHaveAttribute('data-in', '')
    await hover(page, '#probe')
    await expect(cur(page)).not.toHaveAttribute('data-in', '')
    expect(await hasCursorAttr(page)).toBe(false)
    expect(await cursorOf(page, '#probe')).toBe('text')
  })

  test('rests while the mouse is still: no frames after 1.5 s; a move or the page scrolling under it wakes it', async ({
    page,
  }) => {
    // Counts every animation frame the page asks for. Over More nothing else animates (no canvas there).
    await page.addInitScript(() => {
      const w = window as unknown as { frames: number }
      w.frames = 0
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => {
        w.frames++
        return raf(cb)
      }
    })
    const frames = () => page.evaluate(() => (window as unknown as { frames: number }).frames)
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    await page.locator('#more').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.mouse.move(700, 400)
    await page.mouse.move(720, 410)
    await expect(cur(page)).toHaveAttribute('data-in', '')
    await expect.poll(() => at(page)).toMatch(/^(open|link)$/)
    // Still for 2 s: the frames have stopped (the lens stays shown where it was).
    await page.waitForTimeout(2000)
    const a = await frames()
    await page.waitForTimeout(1000)
    expect((await frames()) - a, 'frames asked for in 1 s at rest').toBe(0)
    await expect(cur(page)).toHaveAttribute('data-in', '')
    // A move wakes it: it follows at once.
    await page.mouse.move(600, 300)
    await expect.poll(() => cur(page).evaluate((el) => el.style.transform)).toContain('600px, 300px')
    // After another rest, the page scrolling under the still mouse still picks the new section.
    await page.waitForTimeout(2000)
    await page.locator('main #contact').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await expect.poll(() => at(page)).toMatch(/^(end|link)$/)
  })

  test('skipped where the browser cannot draw it (no backdrop-filter): the system cursor stays', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const supports = CSS.supports.bind(CSS)
      CSS.supports = ((...a: [string, string?]) =>
        /backdrop-filter/.test(a.join(' ')) ? false : supports(...(a as [string]))) as typeof CSS.supports
    })
    const scripts = recordScripts(page)
    await page.goto('/')
    await page.mouse.move(400, 300)
    await page.waitForTimeout(800)
    await expect(cur(page)).toHaveCount(0)
    expect(await hasCursorAttr(page)).toBe(false)
    expect(await cursorOf(page, 'header a')).toBe('pointer')
    expect(await scripts.cursorLoaded()).toBe(false)
  })

  test('links and buttons stay clickable through the lens', async ({ page }) => {
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    await hover(page, 'header a[href="/#work"]')
    await expect(cur(page)).toHaveAttribute('data-in', '')
    const box = (await page.locator('header a[href="/#work"]').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page).toHaveURL(/#work$/)
  })

  test('absent with reduced motion; it follows the setting when it changes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const scripts = recordScripts(page)
    await page.goto('/')
    await page.mouse.move(400, 300)
    await page.waitForTimeout(800)
    await expect(cur(page)).toHaveCount(0)
    expect(await hasCursorAttr(page)).toBe(false)
    expect(await cursorOf(page, 'header a')).toBe('pointer')
    expect(await scripts.cursorLoaded()).toBe(false)

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(cur(page)).toHaveCount(1)
    await page.mouse.move(420, 320)
    await expect(cur(page)).toHaveAttribute('data-in', '')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(cur(page)).toHaveCount(0)
    expect(await hasCursorAttr(page)).toBe(false)
  })

  test('absent on a phone-sized window, even with a mouse', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 820 })
    const scripts = recordScripts(page)
    await page.goto('/')
    await page.mouse.move(400, 300)
    await page.waitForTimeout(800)
    await expect(cur(page)).toHaveCount(0)
    expect(await scripts.cursorLoaded()).toBe(false)
    await page.setViewportSize({ width: 1440, height: 820 })
    await expect(cur(page)).toHaveCount(1)
  })

  test('the lens lights the characters under it on the hero, contact and work canvases', async ({
    page,
  }) => {
    await page.addInitScript(() => sessionStorage.setItem('hero-seen', '1'))
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)

    /** A point over drawn characters on `canvas`, away from links, in the given section key. */
    const inkPoint = (canvas: string, filter: string) =>
      page.evaluate(
        ([sel, not]) => {
          const cv = document.querySelector<HTMLCanvasElement>(sel)!
          const b = cv.getBoundingClientRect()
          const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data
          const q = cv.width / b.width
          for (let y = 120; y < innerHeight - 60; y += 6)
            for (let x = innerWidth * 0.35; x < innerWidth - 60; x += 6) {
              const px = Math.round((x - b.left) * q),
                py = Math.round((y - b.top) * q)
              if (px < 0 || py < 0 || px >= cv.width || py >= cv.height) continue
              if (d[(py * cv.width + px) * 4 + 3] < 200) continue
              const e = document.elementFromPoint(x, y)
              if (!e || e.closest(not)) continue
              return { x, y }
            }
          return null
        },
        [canvas, filter] as const,
      )
    /** How many lit pixels (`kind`) the canvas has within 20 px of (x, y). */
    const lit = (canvas: string, x: number, y: number, kind: 'dark' | 'white') =>
      page.evaluate(
        ([sel, x, y, kind]) => {
          const cv = document.querySelector<HTMLCanvasElement>(sel as string)!
          const b = cv.getBoundingClientRect()
          const q = cv.width / b.width
          const d = cv
            .getContext('2d')!
            .getImageData(
              ((x as number) - b.left - 20) * q,
              ((y as number) - b.top - 20) * q,
              40 * q,
              40 * q,
            ).data
          let n = 0
          for (let i = 0; i < d.length; i += 4)
            if (
              d[i + 3] > 150 &&
              (kind === 'dark' ? d[i] < 45 && d[i + 1] < 45 : d[i] > 230 && d[i + 1] > 230)
            )
              n++
          return n
        },
        [canvas, x, y, kind] as const,
      )

    // Hero: the lily's characters turn bold and dark (so the inverting lens shows them bright).
    const hero = 'main #top > canvas'
    await expect
      .poll(() => inkPoint(hero, 'a, button, [data-intro] h1'), { timeout: 8000 })
      .not.toBeNull()
    const h = (await inkPoint(hero, 'a, button, [data-intro] h1'))!
    expect(await lit(hero, h.x, h.y, 'dark')).toBe(0)
    await page.mouse.move(h.x, h.y)
    await expect.poll(() => at(page)).toBe('home')
    await expect.poll(() => lit(hero, h.x, h.y, 'dark')).toBeGreaterThan(0)

    // Contact.
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    const contact = 'main #contact [data-ink]'
    await expect(page.locator(contact)).toHaveAttribute('data-live', '1', { timeout: 10_000 })
    await expect.poll(() => inkPoint(contact, 'a, button, h2')).not.toBeNull()
    const c = (await inkPoint(contact, 'a, button, h2'))!
    expect(await lit(contact, c.x, c.y, 'dark')).toBe(0)
    await page.mouse.move(c.x, c.y)
    await expect.poll(() => at(page)).toBe('end')
    await expect.poll(() => lit(contact, c.x, c.y, 'dark')).toBeGreaterThan(0)

    // Work: over a closed panel the tattoo's characters turn white.
    await page.evaluate(() => {
      const s = document.querySelector('main [data-work]')!.getBoundingClientRect()
      scrollTo({ top: s.top + scrollY, behavior: 'instant' })
    })
    const work = 'main [data-work] canvas[data-ink]'
    await expect(page.locator(work)).toHaveAttribute('data-live', '1', { timeout: 10_000 })
    await expect
      .poll(() => inkPoint(work, 'a, [data-on], [data-hit]:not(#work-globex *)'))
      .not.toBeNull()
    const w = (await inkPoint(work, 'a, [data-on], [data-hit]:not(#work-globex *)'))!
    await page.mouse.move(w.x, w.y)
    await expect.poll(() => at(page)).toBe('work')
    await expect.poll(() => lit(work, w.x, w.y, 'white')).toBeGreaterThan(0)
  })

  test('moving the lens over the page shifts nothing', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number }
      w.cls = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
          if (!e.hadRecentInput) w.cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto('/')
    await expect(cur(page)).toHaveCount(1)
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < height; y += 400) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y)
      for (const [x, yy] of [
        [200, 200],
        [720, 410],
        [1200, 700],
        [100, 30],
      ])
        await page.mouse.move(x, yy, { steps: 3 })
    }
    await expect(cur(page)).toHaveAttribute('data-in', '')
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.1)
  })
})

test.describe('on a phone', () => {
  test.skip(() => !phone(), 'touch screens only')

  test('the cursor chunk is never asked for and there is no lens', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const scripts = recordScripts(page)
    await page.goto('/')
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    await page.tap('main #contact h2')
    await page.waitForTimeout(1000)
    await expect(page.locator('.cur')).toHaveCount(0)
    expect(await hasCursorAttr(page)).toBe(false)
    expect(scripts.urls.length).toBeGreaterThan(0)
    expect(await scripts.cursorLoaded()).toBe(false)
  })
})
