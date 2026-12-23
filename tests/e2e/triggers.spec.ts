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

/**
 * Resolves once the browser has delivered an intersection update for `sel` at its current place.
 * Observers are told in the order they were made, in one task, so by the time this new one hears
 * about the element, Triggers' observer (made at load) has already been told too.
 */
const seenAtRest = (page: Page, sel: string) =>
  page.evaluate(
    (s) =>
      new Promise<number>((done) => {
        const io = new IntersectionObserver(
          ([e]) => {
            io.disconnect()
            done(e.intersectionRatio)
          },
          { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
        )
        io.observe(document.querySelector(s)!)
      }),
    sel,
  )

test('a 0.9 threshold flips later than the default', async ({ page }) => {
  await open(page)
  // Half of the element is on screen: enough for 0.3, not for 0.9. (Straight there from below the
  // screen: on the way it is never more than half shown.)
  await page.evaluate(() => {
    const r = document.querySelector('#late')!.getBoundingClientRect()
    window.scrollTo({ top: scrollY + r.top - innerHeight + r.height * 0.5, behavior: 'instant' })
  })
  expect(await seenAtRest(page, '#late')).toBeCloseTo(0.5, 1)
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
  // observer on every page. Every page also has the bands (the home page sits behind the details),
  // so Triggers is already running on the job page: the fixture page's extra elements must add no
  // observer and no listener, and one observer serves the bands' stages and every fixture element.
  await page.addInitScript(`
    window.__io = 0; window.__scroll = 0; window.__users = new Set();
    const IO = window.IntersectionObserver;
    window.IntersectionObserver = class extends IO {
      constructor(...a) { super(...a); window.__io++ }
      observe(el) { if (el.matches && el.matches('[data-reveal],[data-scrub],.stage')) window.__users.add(this); return super.observe(el) }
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
  expect(base.users).toBe(1)
  await page.goto(PAGE)
  await page.waitForTimeout(1200)
  const fixture = await counts()
  expect(fixture.users).toBe(1)
  expect(fixture.io - base.io).toBe(0)
  expect(fixture.scroll - base.scroll).toBe(0)
})

test('the home page: exactly one window scroll listener and exactly three IntersectionObservers', async ({ page }) => {
  // Absolute counts, so a section that adds its own scroll listener or observer fails here. The three
  // observers, told apart by their options:
  //  - Triggers: the one shared observer, thresholds 0 to 1 in 21 steps (src/sections/Triggers.tsx),
  //  - the hero: no options, its own onVisible (NameEnhancer.tsx; the one documented exception),
  //  - Next's <Link> prefetching: one shared observer with a 200px root margin (inside Next, not ours).
  // Counted after scrolling the whole page and waiting, so late chunks (the lens and the tattoo on
  // computers, the contact drawing) are in. The window's only scroll listener is Triggers'; React's own
  // listeners sit on the document and its root element and are not counted.
  test.setTimeout(60_000)
  await page.addInitScript(`
    window.__io = []; window.__scroll = 0;
    const IO = window.IntersectionObserver;
    window.IntersectionObserver = class extends IO {
      constructor(cb, o) {
        super(cb, o);
        const t = o && o.threshold;
        window.__io.push(!o ? 'none' : Array.isArray(t) && t.length === 21 ? 'steps21' : 'margin ' + (o.rootMargin || ''));
      }
    };
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, ...r) {
      if (type === 'scroll' && this === window) window.__scroll++;
      return add.call(this, type, ...r);
    };
  `)
  await page.goto('/')
  await page.mouse.move(300, 300)
  await page.waitForTimeout(1500)
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += 400) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(40)
  }
  await page.waitForTimeout(2500)
  const got = await page.evaluate(() => {
    const w = window as unknown as { __io: string[]; __scroll: number }
    return { io: [...w.__io].sort(), scroll: w.__scroll }
  })
  expect(got.scroll).toBe(1)
  expect(got.io).toEqual(['margin 200px', 'none', 'steps21'])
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

/** Scrolls so the top of the element is `top` px from the top of the screen. */
const scrollTop = (page: Page, sel: string, top: number) =>
  page.evaluate(
    ([s, t]) => {
      const r = document.querySelector(s as string)!.getBoundingClientRect()
      window.scrollTo({ top: r.top + scrollY - (t as number), behavior: 'instant' })
    },
    [sel, top],
  )
const prop = (page: Page, sel: string, name: string) =>
  page.locator(sel).evaluate((el, n) => (el as HTMLElement).style.getPropertyValue(n), name)

test('data-scrub="sticky": --p crosses the screen with the .stage, --pin runs through its pinned part', async ({ page }) => {
  await open(page)
  const vh = page.viewportSize()!.height
  // The track is 2.3 screens tall, so it is pinned for 1.3 screens of scrolling.
  await scrollTop(page, '#track', 0)
  await expect.poll(async () => Number(await prop(page, '#sticky', '--pin'))).toBe(0)
  await expect.poll(async () => Number(await prop(page, '#sticky', '--p'))).toBeCloseTo(1 / 3.3, 2)
  await scrollTop(page, '#track', -0.65 * vh)
  await expect.poll(async () => Number(await prop(page, '#sticky', '--pin'))).toBeCloseTo(0.5, 2)
  await scrollTop(page, '#track', -1.3 * vh)
  await expect.poll(async () => Number(await prop(page, '#sticky', '--pin'))).toBe(1)
  await scrollTop(page, '#track', vh / 2)
  await expect.poll(async () => Number(await prop(page, '#sticky', '--pin'))).toBe(0)
})

test('scroll speed --v is set on visible scrub elements while scrolling, then settles to 0', async ({ page }) => {
  await open(page)
  await scrollTop(page, '#track', -0.3 * page.viewportSize()!.height)
  await expect.poll(async () => Number(await prop(page, '#sticky', '--pin'))).toBeGreaterThan(0)
  const seen = await page.evaluate(async () => {
    const el = document.querySelector('#sticky') as HTMLElement
    const vs: number[] = []
    for (let i = 0; i < 20; i++) {
      window.scrollBy({ top: 30, behavior: 'instant' })
      await new Promise((r) => requestAnimationFrame(r))
      vs.push(Number(el.style.getPropertyValue('--v')))
    }
    return vs
  })
  expect(Math.max(...seen)).toBeGreaterThan(5)
  // It decays after the scrolling stops, even with no more scroll events, and ends at exactly 0.
  await expect.poll(async () => await prop(page, '#sticky', '--v'), { timeout: 3000 }).toBe('0')
  // Elements off the screen are left alone (at most the 0 from when they were first measured).
  expect(['', '0']).toContain(await prop(page, '#scrub', '--v'))
})

test('data-scrub-quiet: no CSS variables are written, but subscribers still hear the progress', async ({ page }) => {
  await open(page)
  const heard = () => page.locator('#quiet').evaluate((el) => (el as HTMLElement).dataset.heard ?? '')
  await scrollTo(page, '#quiet')
  await expect.poll(heard).toMatch(/ true$/)
  const [p] = (await heard()).split(' ').map(Number)
  expect(p).toBeGreaterThan(0.4)
  expect(p).toBeLessThan(0.6)
  // A few scroll frames later: still heard, still no --p, --pin or --v.
  await page.evaluate(async () => {
    for (let i = 0; i < 5; i++) {
      window.scrollBy({ top: 20, behavior: 'instant' })
      await new Promise((r) => requestAnimationFrame(r))
    }
  })
  await expect.poll(async () => Number((await heard()).split(' ')[0])).toBeGreaterThan(p)
  for (const name of ['--p', '--pin', '--v']) expect(await prop(page, '#quiet', name)).toBe('')
  // A loud neighbour on the same page still gets its variables.
  expect(await prop(page, '#scrub', '--p')).not.toBe('')
})

test('resizing the window without scrolling updates --p and --pin', async ({ page }) => {
  // #pxtrack is 2000px tall. Growing the screen by 20px changes its pinned progress (2000 minus the
  // screen height is the pinned run) while the share of it on screen stays inside one of the
  // observer's 5% steps, so the observer stays silent and only the resize listener can update it.
  // Scroll events are kept from the page while it resizes, in case the browser moves the scroll.
  await page.addInitScript(() => {
    const w = window as unknown as { __mute: boolean }
    w.__mute = false
    addEventListener('scroll', (e) => w.__mute && e.stopImmediatePropagation(), { capture: true })
  })
  await open(page)
  const { width, height } = page.viewportSize()!
  await scrollTop(page, '#pxtrack', -300)
  await expect.poll(async () => Number(await prop(page, '#pxsticky', '--pin'))).toBeGreaterThan(0)
  // Wait for the jump's speed to settle: until then every frame updates the numbers anyway.
  await expect.poll(async () => prop(page, '#pxsticky', '--v'), { timeout: 5000 }).toBe('0')
  const before = { p: await prop(page, '#pxsticky', '--p'), pin: await prop(page, '#pxsticky', '--pin') }
  await page.evaluate(() => ((window as unknown as { __mute: boolean }).__mute = true))
  await page.setViewportSize({ width, height: 840 })
  const want = () =>
    page.evaluate(() => {
      const r = document.querySelector('#pxtrack')!.getBoundingClientRect()
      const clamp = (x: number) => String(Math.min(1, Math.max(0, x)))
      return { p: clamp((innerHeight - r.top) / (innerHeight + r.height)), pin: clamp(-r.top / (r.height - innerHeight)) }
    })
  const after = await want()
  expect(after.pin).not.toBe(before.pin)
  expect(after.p).not.toBe(before.p)
  // The numbers become what the new screen says.
  await expect.poll(async () => prop(page, '#pxsticky', '--pin')).toBe(after.pin)
  expect(await prop(page, '#pxsticky', '--p')).toBe(after.p)
  expect(height).toBeLessThan(840)
})

test('removing a sticky scrub stops watching its .stage', async ({ page }) => {
  await page.addInitScript(`
    window.__unobserved = [];
    const un = IntersectionObserver.prototype.unobserve;
    IntersectionObserver.prototype.unobserve = function (el) { window.__unobserved.push(el.id); return un.call(this, el) };
  `)
  await open(page)
  await page.evaluate(() => document.querySelector('#sticky')!.remove())
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __unobserved: string[] }).__unobserved))
    .toContain('track')
  // Scrolling past the empty track afterwards is harmless.
  await scrollTop(page, '#track', 0)
  await page.waitForTimeout(100)
})
