import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, test } from './helpers'

// Plan 2, Task 10: three sweeps over every page kind with the full fixture (two jobs, two projects,
// More, Contact): reduced motion, no JavaScript, and a phone at 375 x 812.

const PAGES = ['/', '/work/acme', '/projects/first-project'] as const
const ALL_KINDS = [...PAGES, '/nope'] as const
const phone = () => test.info().project.name === 'phone'

// Reading text is at least 16 px on a phone. These labels keep the mockup's smaller sizes (the mockup
// decides looks): the menu (15 px), the badges (15.5 px), code (15 px), picture captions (15 px) and the
// neighbours' names in the details bar (13 px, two lines at most). Each label has its own floor, so a
// label shrunk below its mockup size fails. `ul[aria-label] > li` also matches the More stats and the
// details' links, which are 16 px or more and never reach this rule.
const MOCKUP_LABELS: [selector: string, minPx: number][] = [
  ['nav[aria-label="Main"], a[href="#top"]', 15],
  ['ul[aria-label] > li', 15.5],
  ['pre, figcaption', 15],
  ['.sheet-nb', 13],
]

/** Counts every animation frame the page asks for, from its first script on. */
async function countFrames(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { frames: number }
    w.frames = 0
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => {
      w.frames++
      return raf(cb)
    }
  })
  return async (ms: number) => {
    const a = await page.evaluate(() => (window as unknown as { frames: number }).frames)
    await page.waitForTimeout(ms)
    return (await page.evaluate(() => (window as unknown as { frames: number }).frames)) - a
  }
}

const runningAnimations = (page: Page) =>
  page.evaluate(() =>
    document.getAnimations().map((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null
      return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'script'} on ${t?.tagName.toLowerCase()}.${t?.className}`
    }),
  )

test.describe('reduced motion', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
  })

  for (const path of PAGES) {
    test(`${path}: nothing animates, no drawing loop runs, every band is a plain line`, async ({ page }) => {
      const frames = await countFrames(page)
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      await page.waitForTimeout(1200)
      expect(await runningAnimations(page), 'running animations after load').toEqual([])
      // The hero's lily and the contact drawing are drawn once and stop: no frames at rest.
      expect(await frames(1000), 'frames asked for in 1 s at the top').toBe(0)
      if (path === '/') {
        // Every section once, then rest at Contact (its drawing would loop there).
        const height = await page.evaluate(() => document.documentElement.scrollHeight)
        for (let y = 0; y < height; y += 400) {
          await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
          await page.waitForTimeout(30)
        }
        await page.locator('main #contact').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
        await page.waitForTimeout(600)
        expect(await runningAnimations(page), 'running animations after scrolling').toEqual([])
        expect(await frames(1000), 'frames asked for in 1 s at Contact').toBe(0)
        const bands = await page.locator('[data-band]').evaluateAll((tracks) =>
          tracks.map((track) => {
            const rows = [...track.querySelectorAll<HTMLElement>('.band')].filter(
              (r) => getComputedStyle(r).display !== 'none',
            )
            return {
              height: Math.round(track.getBoundingClientRect().height),
              pinned: getComputedStyle(track.firstElementChild!).position,
              rows: rows.length,
              transform: rows.map((r) => getComputedStyle(r).transform).join(),
            }
          }),
        )
        expect(bands.length).toBe(4)
        for (const b of bands) {
          expect(b.rows).toBe(1)
          expect(b.pinned).toBe('static')
          expect(b.transform).toBe('none')
          expect(b.height).toBeLessThan(400)
        }
      }
    })
  }
})

/**
 * Every element on the page with words of its own (and every link), that is meant to be seen: not
 * display none, not screen-reader-only, not inside decoration hidden from screen readers. For each:
 * is it visible (size, opacity, visibility), and is it on top at its middle once scrolled to?
 */
async function hiddenOrCovered(page: Page, root: string) {
  const ids = await page.evaluate((root) => {
    const shown = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e)
        if (s.display === 'none' || e.getAttribute('aria-hidden') === 'true') return false
      }
      return true
    }
    const srOnly = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement)
        if (getComputedStyle(e).clipPath === 'inset(50%)' || e.classList.contains('sr-only')) return true
      return false
    }
    const own = (el: Element) =>
      [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== '') || el.matches('a[href]')
    const picked = [...document.querySelector(root)!.querySelectorAll('*')].filter(
      (el) => !el.closest('script, style, noscript, svg') && own(el) && shown(el) && !srOnly(el),
    )
    return picked.map((el, i) => {
      el.setAttribute('data-sweep', String(i))
      return i
    })
  }, root)
  const bad: string[] = []
  for (const i of ids) {
    const r = await page.locator(`[data-sweep="${i}"]`).evaluate((el) => {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
      const name = `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 40)}"`
      let opacity = 1
      for (let e: Element | null = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity)
      const rect = [...el.getClientRects()].find((x) => x.width > 0 && x.height > 0)
      if (!rect) return `${name}: no size`
      if (opacity < 0.99) return `${name}: opacity ${opacity}`
      if (getComputedStyle(el).visibility !== 'visible') return `${name}: not visible`
      const x = Math.min(Math.max(rect.left + rect.width / 2, 1), innerWidth - 1)
      const y = Math.min(Math.max(rect.top + rect.height / 2, 1), innerHeight - 1)
      // Covered means: above it at that point is an element that paints there (a background, a picture
      // or words of its own) and whose own box holds the point. A transparent box over it, or the
      // invisible overflow of large letters above it, covers nothing a reader can see.
      const paints = (e: Element) => {
        const b = e.getBoundingClientRect()
        if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false
        const s = getComputedStyle(e)
        return (
          e.matches('img, canvas, video, svg, picture') ||
          s.backgroundImage !== 'none' ||
          !/rgba\(.*,\s*0\)|transparent/.test(s.backgroundColor) ||
          [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== '')
        )
      }
      for (const hit of document.elementsFromPoint(x, y)) {
        if (el.contains(hit) || hit.contains(el)) return null
        if (paints(hit)) return `${name}: covered by ${hit.tagName.toLowerCase()}.${hit.className}`
      }
      return `${name}: not found at its own place`
    })
    if (r) bad.push(r)
  }
  return { count: ids.length, bad }
}

test.describe('without JavaScript', () => {
  for (const path of PAGES) {
    test(`${path}: every word and link the fixture has is shown, and nothing covers anything`, async ({
      browser,
      baseURL,
    }) => {
      const page = await pageWithoutJs(browser, baseURL)
      await page.setViewportSize(test.info().project.use.viewport!)
      await page.goto(path)
      const expected =
        path === '/'
          ? ['Test Person', 'Acme Corp', 'Globex', 'First Project', 'Second Project', '3 cats', 'TypeScript']
          : path === '/work/acme'
            ? ['Acme Corp', 'Details about Acme.', 'Close']
            : ['First Project', 'Close']
      for (const words of expected)
        await expect(page.getByText(words, { exact: false }).filter({ visible: true }).first(), words).toBeVisible()
      // Details pages: the dialog is the page (the scroll it stands for is behind it, covered on purpose).
      const r = await hiddenOrCovered(page, path === '/' ? 'body' : '[role="dialog"]')
      expect(r.count).toBeGreaterThan(10)
      expect(r.bad).toEqual([])
      await page.context().close()
    })
  }
})

test.describe('on a phone (375 x 812)', () => {
  test.skip(() => !phone(), 'phone only')

  for (const path of ALL_KINDS) {
    test(`${path}: no sideways scroll, targets at least 44 px, text at least 16 px`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      await page.waitForTimeout(800)
      const r = await page.evaluate((labels) => {
        const shown = (el: Element) => {
          for (let e: Element | null = el; e; e = e.parentElement) {
            const s = getComputedStyle(e)
            // Inert: the page behind open details, which nobody can tap or read there.
            if (s.display === 'none' || s.visibility === 'hidden' || e.getAttribute('aria-hidden') === 'true' || e.hasAttribute('inert'))
              return false
          }
          return true
        }
        const srOnly = (el: Element) => !!el.closest('.sr-only')
        // Links inside a sentence (rich text, a line of words) are exempt from the size rule (WCAG 2.5.5).
        const inline = (el: Element) =>
          getComputedStyle(el).display === 'inline' &&
          (el.parentElement?.textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 1
        const targets = [
          ...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex="0"]'),
        ]
          .filter((el) => shown(el) && !srOnly(el) && !inline(el))
          .map((el) => {
            const b = el.getBoundingClientRect()
            return { what: `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}"`, w: b.width, h: b.height }
          })
          .filter((t) => t.w > 0 && t.h > 0)
        const small = targets.filter((t) => t.w < 44 - 0.5 || t.h < 44 - 0.5).map((t) => `${t.what} ${t.w.toFixed(0)}x${t.h.toFixed(0)}`)
        // Text: every element with words of its own that a reader is meant to read (decoration hidden
        // from screen readers, like the bands and the drawings, is left out; so is screen-reader-only text).
        const tiny = [...document.body.querySelectorAll<HTMLElement>('body *')]
          .filter(
            (el) =>
              !el.closest('script, style, noscript, svg') &&
              [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== '') &&
              shown(el) &&
              !srOnly(el) &&
              el.getClientRects().length > 0,
          )
          .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < 16)
          .filter((el) => {
            const rule = labels.find(([selector]) => el.closest(selector))
            // A label at its mockup size is fine; any smaller is not.
            return !rule || Number.parseFloat(getComputedStyle(el).fontSize) < rule[1] - 0.01
          })
          .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ${getComputedStyle(el).fontSize}`)
        const box = document.querySelector('[data-sheet-page]')
        return {
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          sheetSideways: box ? box.scrollWidth - box.clientWidth : 0,
          targets: targets.length,
          small,
          tiny,
        }
      }, MOCKUP_LABELS)
      expect.soft(r.sideways, 'page scrolls sideways').toBeLessThanOrEqual(0)
      expect.soft(r.sheetSideways, 'sheet scrolls sideways').toBeLessThanOrEqual(0)
      expect.soft(r.small, 'targets smaller than 44 x 44').toEqual([])
      expect.soft(r.tiny, 'text smaller than 16 px').toEqual([])
      expect(r.targets).toBeGreaterThan(path === '/nope' ? 0 : 3)
    })
  }

  test('the details bar never covers the last lines of a long body', async ({ page }) => {
    for (const path of ['/work/acme', '/__details?kind=work&blocks=all', '/__details?kind=project&blocks=all']) {
      await page.goto(path)
      await expect(page.locator('[data-details]')).toHaveAttribute('data-state', 'open')
      const r = await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('[data-sheet-page]')!
        box.scrollTop = box.scrollHeight
        const cols = document.querySelector<HTMLElement>('[data-cols]')!
        // The last element with words in the details' content.
        const words = [...cols.querySelectorAll<HTMLElement>('p, li, pre, blockquote, figcaption, h3, h4, a')].filter(
          (el) => el.getClientRects().length > 0,
        )
        const last = words.at(-1)!
        const bar = Math.min(
          ...[...document.querySelectorAll<HTMLElement>('[data-details] .sheet-btn')].map((b) => b.getBoundingClientRect().top),
        )
        return { lastBottom: last.getBoundingClientRect().bottom, lastText: last.textContent?.slice(0, 30), bar }
      })
      expect(r.lastBottom, `${path}: "${r.lastText}" ends above the bar`).toBeLessThanOrEqual(r.bar)
    }
  })
})
