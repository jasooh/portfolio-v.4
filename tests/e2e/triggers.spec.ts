import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, test } from './helpers'

// The test-only page (see src/app/(site)/%5F%5Ftriggers/page.tsx): one element per preset down a long page.
const PAGE = '/__triggers'
const REVEALS = ['fade', 'up', 'left', 'right', 'slant', 'repeat', 'delay', 'late', 'slow']

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

async function open(page: Page) {
  await page.goto(PAGE)
  await expect(page.locator('#first')).toHaveAttribute('data-in', 'true')
}
/** Scrolls so the middle of the element is at `at` (0 to 1) of the screen height. */
const scrollTo = (page: Page, sel: string, at = 0.5) =>
  page.evaluate(
    ([s, a]) => {
      const r = document.querySelector(s as string)!.getBoundingClientRect()
      window.scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight * (a as number), behavior: 'instant' })
    },
    [sel, at],
  )
const state = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => ({
    isIn: (el as HTMLElement).dataset.in,
    opacity: getComputedStyle(el).opacity,
    transform: getComputedStyle(el).transform,
  }))

test('the fixture page exists for this suite', async ({ page }) => {
  expect((await page.goto(PAGE))?.status()).toBe(200)
})

test('starts hidden below the first screen and shown inside it', async ({ page }) => {
  await open(page)
  for (const id of REVEALS) await expect(page.locator(`#${id}`)).toHaveAttribute('data-in', 'false')
  await expect.poll(async () => (await state(page, '#fade')).opacity).toBe('0')
})

test('every preset flips to in and ends fully shown', async ({ page }) => {
  await open(page)
  for (const id of ['fade', 'up', 'left', 'right', 'slant']) {
    await scrollTo(page, `#${id}`)
    await expect(page.locator(`#${id}`)).toHaveAttribute('data-in', 'true')
    await expect.poll(async () => (await state(page, `#${id}`)).opacity).toBe('1')
    await expect.poll(async () => (await state(page, `#${id}`)).transform).toBe('none')
  }
  await expect.poll(() => page.locator('#slant').evaluate((el) => getComputedStyle(el).clipPath)).toContain('polygon')
})

test('a 0.9 threshold flips later than the default', async ({ page }) => {
  await open(page)
  // Half of the element is on screen: enough for 0.3, not for 0.9.
  await scrollTo(page, '#late', 1)
  await scrollTo(page, '#late', 0.5 + 0.02)
  await page.evaluate(() => {
    const r = document.querySelector('#late')!.getBoundingClientRect()
    window.scrollTo({ top: scrollY + r.top - innerHeight + r.height * 0.5, behavior: 'instant' })
  })
  await page.waitForTimeout(150)
  await expect(page.locator('#late')).toHaveAttribute('data-in', 'false')
  await page.evaluate(() => {
    const r = document.querySelector('#fade')!.getBoundingClientRect()
    window.scrollTo({ top: scrollY + r.top - innerHeight + r.height * 0.5, behavior: 'instant' })
  })
  await expect(page.locator('#fade')).toHaveAttribute('data-in', 'true')
  await scrollTo(page, '#late')
  await expect(page.locator('#late')).toHaveAttribute('data-in', 'true')
})

test('once mode stays in; repeat mode goes out and in again', async ({ page }) => {
  await open(page)
  await scrollTo(page, '#up')
  await expect(page.locator('#up')).toHaveAttribute('data-in', 'true')
  await scrollTo(page, '#repeat')
  await expect(page.locator('#repeat')).toHaveAttribute('data-in', 'true')
  await page.waitForTimeout(800) // lets the entrance finish
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(page.locator('#repeat')).toHaveAttribute('data-in', 'false')
  await expect(page.locator('#up')).toHaveAttribute('data-in', 'true')
  await scrollTo(page, '#repeat')
  await expect(page.locator('#repeat')).toHaveAttribute('data-in', 'true')
})

test('data-delay holds the flip back', async ({ page }) => {
  await open(page)
  await scrollTo(page, '#delay')
  await page.waitForTimeout(100)
  await expect(page.locator('#delay')).toHaveAttribute('data-in', 'false')
  await page.waitForTimeout(400)
  await expect(page.locator('#delay')).toHaveAttribute('data-in', 'true')
})

test('data-scrub sets --p from 0 to 1 while the element crosses the screen', async ({ page }) => {
  await open(page)
  const p = () => page.locator('#scrub').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--p'))
  expect(Number(await p())).toBe(0)
  await scrollTo(page, '#scrub')
  await expect.poll(async () => Number(await p())).toBeGreaterThan(0.4)
  expect(Number(await p())).toBeLessThan(0.6)
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await expect.poll(async () => Number(await p())).toBe(1)
})

test('elements added after load are picked up', async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    const el = document.createElement('p')
    el.id = 'late-added'
    el.dataset.reveal = 'up'
    el.style.cssText = 'height:80px;margin:90vh 0;background:#000'
    document.querySelector('#fx')!.append(el)
  })
  await expect(page.locator('#late-added')).toHaveAttribute('data-in', 'false')
  await scrollTo(page, '#late-added')
  await expect(page.locator('#late-added')).toHaveAttribute('data-in', 'true')
})

test('first-screen elements are never hidden, not even before the script runs', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { seen: string[] }
    w.seen = []
    const sample = () => {
      const el = document.querySelector('#first')
      if (el) w.seen.push(getComputedStyle(el).opacity)
    }
    document.addEventListener('DOMContentLoaded', sample)
    const loop = () => {
      sample()
      if (performance.now() < 2500) requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  })
  await open(page)
  await page.waitForTimeout(500)
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.length).toBeGreaterThan(2)
  expect(new Set(seen)).toEqual(new Set(['1']))
})

test('reduced motion: everything is shown, data-in is still set, nothing animates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(PAGE)
  await expect(page.locator('#first')).toHaveAttribute('data-in', 'true')
  for (const id of REVEALS) {
    await scrollTo(page, `#${id}`)
    await expect(page.locator(`#${id}`)).toHaveAttribute('data-in', /true|false/)
    expect((await state(page, `#${id}`)).opacity).toBe('1')
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  }
})

test('print shows everything', async ({ page }) => {
  await open(page)
  await page.emulateMedia({ media: 'print' })
  for (const id of REVEALS) {
    const s = await state(page, `#${id}`)
    expect(s.opacity).toBe('1')
    expect(s.transform).toBe('none')
  }
  expect(await page.locator('#slant').evaluate((el) => getComputedStyle(el).clipPath)).toBe('none')
})

test('without JavaScript everything is shown', async ({ browser, baseURL }) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.goto(PAGE)
  for (const id of REVEALS) expect((await state(page, `#${id}`)).opacity).toBe('1')
  await page.context().close()
})

test('scrolling the whole page shifts nothing', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cls: number }
    w.cls = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
        if (!e.hadRecentInput) w.cls += e.value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await open(page)
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  const step = page.viewportSize()!.height / 2
  for (let y = 0; y < height; y += step) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(60)
  }
  await page.waitForTimeout(800)
  expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.01)
})

test('one observer and one scroll listener serve every element', async ({ page }) => {
  // Counts constructions and listeners (wrapping the globals before load). The hero builds its own
  // observer on every page, so Triggers' share is the difference against a page with no markup.
  await page.addInitScript(`
    window.__io = 0; window.__scroll = 0; window.__users = new Set();
    const IO = window.IntersectionObserver;
    window.IntersectionObserver = class extends IO {
      constructor(...a) { super(...a); window.__io++ }
      observe(el) { if (el.matches && el.matches('[data-reveal],[data-scrub]')) window.__users.add(this); return super.observe(el) }
    };
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, ...r) {
      if (type === 'scroll') window.__scroll++;
      return add.call(this, type, ...r);
    };
  `)
  const counts = () =>
    page.evaluate(() => {
      const w = window as unknown as { __io: number; __scroll: number; __users: Set<unknown> }
      return { io: w.__io, scroll: w.__scroll, users: w.__users.size }
    })
  await page.goto('/work/acme')
  await page.waitForTimeout(1200)
  const base = await counts()
  expect(base.users).toBe(0)
  await page.goto(PAGE)
  await page.waitForTimeout(1200)
  const fixture = await counts()
  expect(fixture.users).toBe(1)
  expect(fixture.io - base.io).toBe(1)
  expect(fixture.scroll - base.scroll).toBe(1)
})

for (const [id, ms] of [
  ['repeat', 600],
  ['slow', 1200],
] as const) {
  test(`#${id} always plays to the end before it reverses`, async ({ page }) => {
    await open(page)
    // Enter, leave, enter, leave, all inside one entrance; the changes of data-in are logged per frame.
    const log = await page.evaluate(
      async ([sel]) => {
        const el = document.querySelector(sel as string) as HTMLElement
        const log: [number, string][] = []
        let last = el.dataset.in ?? ''
        let on = true
        const watch = () => {
          if (el.dataset.in !== last) log.push([performance.now(), (last = el.dataset.in ?? '')])
          if (on) requestAnimationFrame(watch)
        }
        watch()
        const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
        const r = el.getBoundingClientRect()
        const center = () => window.scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight / 2, behavior: 'instant' })
        const top = () => window.scrollTo({ top: 0, behavior: 'instant' })
        center()
        await wait(150)
        top()
        await wait(150)
        center()
        await wait(150)
        top()
        await wait(3500)
        on = false
        return log
      },
      [`#${id}`],
    )
    expect(log.map((l) => l[1])).toEqual(['true', 'false'])
    // The reverse waited for the whole entrance (one frame of slack).
    expect(log[1][0] - log[0][0]).toBeGreaterThanOrEqual(ms - 40)
  })
}

test('once mode: leaving mid-entrance and coming back still ends fully shown', async ({ page }) => {
  await open(page)
  await page.evaluate(async () => {
    const el = document.querySelector('#up')!
    const r = el.getBoundingClientRect()
    const wait = (ms: number) => new Promise((x) => setTimeout(x, ms))
    window.scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight / 2, behavior: 'instant' })
    await wait(100)
    window.scrollTo({ top: 0, behavior: 'instant' })
    await wait(100)
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
  })
  await expect(page.locator('#up')).toHaveAttribute('data-in', 'true')
  await expect.poll(async () => (await state(page, '#up')).opacity).toBe('1')
  await expect.poll(async () => (await state(page, '#up')).transform).toBe('none')
})
