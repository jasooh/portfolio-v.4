import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, test } from './helpers'

// The project slides (src/sections/Projects.tsx + ProjectSlides.tsx). The full fixture has two
// projects: first-project (picture, one badge, one link) and second-project (no picture, no badges,
// no links). The test-only page /__projects renders the same section with made-up projects:
// ?n=projects, &nopic=1 (the first has no picture), &long=1 (the first has an 80-character name
// without spaces), &nolinks=1, &nobadges=1, &noalt=1 (pictures without alt text),
// &picture=wide|tall|tiny (the first picture's shape).

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

const desktop = () => test.info().project.name === 'desktop'
const LONG = 'Abcdefghij'.repeat(8)

async function openFixture(page: Page, query: string) {
  await page.goto(`/__projects?${query}`)
  await expect(page.locator('#fx [data-projects]')).toHaveAttribute('data-enhanced', '')
}

/** Scrolls so the top of `sel` is `offset` px below the top of the screen (in its place in the page, not where it sticks). */
const scrollToSlide = (page: Page, sel: string, offset = 0) =>
  page.evaluate(
    ([s, o]) => {
      const el = document.querySelector<HTMLElement>(s as string)!
      // A slide's place in the page: its list's top plus the heights of the slides before it.
      let top = el.parentElement!.getBoundingClientRect().top + scrollY
      for (
        let e = el.previousElementSibling as HTMLElement | null;
        e;
        e = e.previousElementSibling as HTMLElement | null
      )
        top += e.offsetHeight
      // A sticking slide's address skips its slanted red edge (a negative scroll margin).
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
      window.scrollTo({ top: top - margin - (o as number), behavior: 'instant' })
    },
    [sel, offset] as const,
  )

/** Is the middle of the element drawn on top (not under another slide)? */
const uncovered = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return {
      onScreen: r.top >= 0 && r.bottom <= innerHeight,
      mine: !!hit && hit.closest('article') === el.closest('article'),
    }
  })

const plainShape = (page: Page, root: string) =>
  page.locator(`${root} [data-project]`).evaluateAll((list) =>
    list.map((a) => {
      const s = getComputedStyle(a)
      const r = a.getBoundingClientRect()
      return {
        position: s.position,
        clip: s.clipPath,
        top: r.top + scrollY,
        bottom: r.bottom + scrollY,
      }
    }),
  )

/** With scripts but nothing sticking: every slide after the first has the slanted edge, and they follow one another without overlapping. */
async function expectEdgedStack(page: Page) {
  const shape = await plainShape(page, '#projects')
  expect(shape.map((s) => s.position)).toEqual(['relative', 'relative'])
  expect(shape[0].clip).toBe('none')
  expect(shape[1].clip).toContain('polygon')
  expect(shape[1].top).toBeGreaterThanOrEqual(shape[0].bottom - 1)
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw).toBeLessThanOrEqual(cw)
}

/** The panel picture: placed absolutely, it reaches the side of the screen (right, or left when flipped) and the foot of its slide. */
async function expectPanel(page: Page) {
  for (const [slug, side] of [
    ['first-project', 'right'],
    ['second-project', 'left'],
  ]) {
    await scrollToSlide(page, `#projects-${slug}`)
    const r = await page.locator(`#projects-${slug}`).evaluate((a) => {
      const shot = a.querySelector<HTMLElement>('.proj-shot')!
      const f = a.querySelector('[data-frame]')!.getBoundingClientRect()
      return {
        position: getComputedStyle(shot).position,
        left: f.left,
        right: f.right,
        bottom: f.bottom,
        slideBottom: a.getBoundingClientRect().bottom,
        vw: document.documentElement.clientWidth,
        clip: getComputedStyle(a.querySelector('[data-frame]')!).clipPath,
      }
    })
    expect(r.position, slug).toBe('absolute')
    if (side === 'right') expect(Math.round(r.right), slug).toBe(r.vw)
    else expect(Math.round(r.left), slug).toBe(0)
    expect(Math.abs(r.bottom - r.slideBottom), slug).toBeLessThan(2)
    expect(r.clip, slug).toContain('polygon')
  }
}

/** /#projects-second-project scrolls to the slide's content (just past its red edge), with the content on top. */
async function expectLanding(page: Page) {
  await page.goto('/#projects-second-project')
  await expect
    .poll(() =>
      page
        .locator('#projects-second-project .proj-pin')
        .evaluate((el) => Math.round(el.getBoundingClientRect().top)),
    )
    .toBeGreaterThanOrEqual(-2)
  const top = await page
    .locator('#projects-second-project .proj-pin')
    .evaluate((el) => el.getBoundingClientRect().top)
  expect(Math.abs(top)).toBeLessThan(3)
  expect(await uncovered(page, '#open-projects-second-project')).toEqual({
    onScreen: true,
    mine: true,
  })
}

test.describe('home page', () => {
  test('every project is an article with its name as a heading, its year, summary and links', async ({
    page,
  }) => {
    await page.goto('/')
    const section = page.locator('#projects')
    await expect(section.getByRole('heading', { level: 2, name: 'Projects' })).toHaveCount(1)
    for (const [slug, name] of [
      ['first-project', 'First Project'],
      ['second-project', 'Second Project'],
    ]) {
      const a = page.locator(`#projects-${slug}`)
      await expect(a).toHaveJSProperty('tagName', 'ARTICLE')
      await expect(a.getByRole('heading', { level: 3, name })).toHaveCount(1)
      await expect(a.locator(`#open-projects-${slug}`)).toHaveAttribute('href', `/projects/${slug}`)
      await expect(a.locator(`#open-projects-${slug}`)).toHaveAccessibleName(
        `See details about ${name}`,
      )
    }
    const first = page.locator('#projects-first-project')
    await expect(first.getByText('2024.')).toHaveCount(1)
    await expect(first.getByText('A small tool.')).toHaveCount(1)
    await expect(first.getByRole('list', { name: 'Built with' }).getByRole('listitem')).toHaveText([
      'React',
    ])
    await expect(first.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      'https://example.com',
    )
    await expect(first.getByRole('img', { name: 'First project screenshot' })).toHaveCount(1)
    // The second has no badges and no links: no empty lists.
    const second = page.locator('#projects-second-project')
    await expect(second.getByRole('list')).toHaveCount(0)
  })

  test('slides alternate sides: every second one is flipped', async ({ page }) => {
    await page.goto('/')
    const flips = await page
      .locator('#projects [data-project]')
      .evaluateAll((l) => l.map((a) => a.hasAttribute('data-flip')))
    expect(flips).toEqual([false, true])
  })

  test('a project without a picture shows its initials drawn on a canvas, named for screen readers', async ({
    page,
  }) => {
    await page.goto('/')
    const canvas = page.locator('#projects-second-project canvas')
    await expect(canvas).toHaveAttribute('role', 'img')
    await expect(canvas).toHaveAttribute('aria-label', 'Second Project')
    await expect(
      page.locator('#projects-second-project').getByRole('img', { name: 'Second Project' }),
    ).toHaveCount(1)
    await page.locator('#projects-second-project').scrollIntoViewIfNeeded()
    await expect(canvas).toHaveAttribute('data-drawn', '1')
    const c = await canvas.evaluate((el: HTMLCanvasElement) => {
      const frame = el.parentElement!.getBoundingClientRect()
      const x = el.getContext('2d')!
      const d = x.getImageData(0, 0, el.width, el.height).data
      let lit = 0
      for (let k = 0; k < d.length; k += 4 * 97) if (d[k] > 150) lit++
      return {
        w: el.width,
        cw: el.clientWidth,
        h: el.height,
        ch: el.clientHeight,
        fw: frame.width,
        fh: frame.height,
        lit,
      }
    })
    // Fills its frame, at most two device pixels per CSS pixel, and has light characters on it.
    expect(Math.abs(c.cw - c.fw)).toBeLessThan(2)
    expect(Math.abs(c.ch - c.fh)).toBeLessThan(2)
    expect(c.w / c.cw).toBeLessThanOrEqual(2)
    expect(c.lit).toBeGreaterThan(20)
  })

  test('the drawing code is not part of the first JavaScript', async ({ page }) => {
    const late: string[] = []
    page.on('request', (r) => r.resourceType() === 'script' && late.push(r.url()))
    await page.goto('/')
    // The first JavaScript is what the server's HTML links. (Not the live page's script tags: the
    // lazy chunk adds its own tag once it loads, which on a phone can be before goto returns.)
    const html = await (await page.request.get('/')).text()
    const first = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(m[1], page.url()).href)
    expect(first.length).toBeGreaterThan(3)
    await page.locator('#projects-second-project').scrollIntoViewIfNeeded()
    await expect(page.locator('#projects-second-project canvas')).toHaveAttribute('data-drawn', '1')
    // The drawing's ground colour (#121315) is only in its own chunk: in none of the scripts the
    // home page links, and in one loaded later. (All scripts are read back from the server.)
    const body = async (u: string) => (await page.request.get(u)).text()
    for (const u of first) expect(await body(u), u).not.toContain('#121315')
    const all = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((n) => n.endsWith('.js')),
    )
    const later = [...new Set([...all, ...late])].filter((u) => !first.includes(u))
    const bodies = await Promise.all(later.map(body))
    expect(bodies.some((b) => b.includes('#121315'))).toBe(true)
  })

  test('slides keep a slanted red edge; desktop slides stick and stack, phones follow one another', async ({
    page,
  }) => {
    await page.goto('/')
    if (desktop()) {
      const shape = await plainShape(page, '#projects')
      expect(shape.map((s) => s.position)).toEqual(['sticky', 'sticky'])
      expect(shape[0].clip).toBe('none')
      expect(shape[1].clip).toContain('polygon')
      // The second slides over the first: once in place, it covers the whole screen and the first is under it.
      await scrollToSlide(page, '#projects-second-project')
      await expect(page.locator('#projects-second-project [data-reveal]')).toHaveAttribute(
        'data-in',
        'true',
      )
      await page.waitForTimeout(900) // the name bar has slid in
      expect(await uncovered(page, '#projects-second-project h3')).toEqual({
        onScreen: true,
        mine: true,
      })
      const firstTop = await page
        .locator('#projects-first-project')
        .evaluate((el) => el.getBoundingClientRect().top)
      expect(firstTop).toBeLessThanOrEqual(0)
    } else {
      await expectEdgedStack(page)
    }
  })

  test('desktop: the picture runs off the side and the bottom of the screen in the slanted panel shape', async ({
    page,
  }) => {
    test.skip(!desktop(), 'desktop only')
    await page.goto('/')
    await scrollToSlide(page, '#projects-first-project')
    const r = await page.locator('#projects-first-project [data-frame]').evaluate((el) => {
      const b = el.getBoundingClientRect()
      return { right: b.right, bottom: b.bottom, clip: getComputedStyle(el).clipPath }
    })
    expect(Math.round(r.right)).toBe(
      await page.evaluate(() => document.documentElement.clientWidth),
    )
    expect(Math.abs(r.bottom - 820)).toBeLessThan(2)
    expect(r.clip).toContain('polygon')
    // Flipped: the picture runs off the left side instead.
    await scrollToSlide(page, '#projects-second-project')
    const left = await page
      .locator('#projects-second-project [data-frame]')
      .evaluate((el) => el.getBoundingClientRect().left)
    expect(Math.round(left)).toBe(0)
  })

  test('Tab reaches each project’s links in order, and each focused link is drawn on top', async ({
    page,
  }) => {
    await page.goto('/')
    const order: string[] = []
    for (let i = 0; i < 60 && order.length < 3; i++) {
      await page.keyboard.press('Tab')
      const id = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        return el.closest('#projects') ? el.id || el.textContent : null // (link words include the hidden "for <name>")
      })
      if (!id || order.includes(id)) continue
      order.push(id)
      const sel = id.startsWith('open-')
        ? `#${id}`
        : '#projects-first-project a[href="https://example.com"]'
      await page.waitForTimeout(100)
      expect(await uncovered(page, sel), id).toEqual({ onScreen: true, mine: true })
    }
    expect(order).toEqual([
      'open-projects-first-project',
      'Site for First Project',
      'open-projects-second-project',
    ])
    // Back again: the first slide's link comes out from under the second.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(page.locator('#open-projects-first-project')).toBeFocused()
    await page.waitForTimeout(100)
    expect(await uncovered(page, '#open-projects-first-project')).toEqual({
      onScreen: true,
      mine: true,
    })
  })

  test('the name bar slides in once and finishes, even if the visitor scrolls away at once', async ({
    page,
  }) => {
    await page.goto('/')
    const head = page.locator('#projects-second-project [data-reveal]')
    await expect(head).toHaveAttribute('data-reveal', 'bar')
    await expect(head).toHaveAttribute('data-threshold', '0.35')
    await expect(head).toHaveAttribute('data-in', 'false')
    await scrollToSlide(page, '#projects-second-project')
    await expect(head).toHaveAttribute('data-in', 'true')
    await page.waitForTimeout(150)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await page.waitForTimeout(1000)
    await expect(head).toHaveAttribute('data-in', 'true')
    // At rest: only the 11 degree slant, no sideways offset.
    const m = await head
      .locator('h3')
      .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform))
    expect(Math.abs(m.e)).toBeLessThan(0.5)
    expect(m.c).toBeCloseTo(-Math.tan((11 * Math.PI) / 180), 3)
  })

  test('closing shared details of a project returns to its slide and focuses its link', async ({
    page,
  }) => {
    await page.goto('/projects/second-project')
    await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click()
    await expect(page).toHaveURL(/\/#projects-second-project$/)
    await expect(page.locator('#open-projects-second-project')).toBeFocused()
    await expect(page.locator('#projects-second-project h3')).toBeInViewport()
    expect(await uncovered(page, '#open-projects-second-project')).toEqual({
      onScreen: true,
      mine: true,
    })
  })

  test('the slides add no scroll listener and no observer of their own', async ({ page }) => {
    await page.addInitScript(`
      window.__scroll = 0; window.__watchers = new Set(); window.__bandWatchers = new Set();
      const IO = window.IntersectionObserver;
      window.IntersectionObserver = class extends IO {
        observe(el) {
          if (el.closest && el.closest('[data-projects]') && !el.matches('a')) window.__watchers.add(this);
          if (el.matches && el.matches('[data-band]')) window.__bandWatchers.add(this);
          return super.observe(el)
        }
      };
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...r) {
        if (type === 'scroll' && this === window) window.__scroll++;
        return add.call(this, type, ...r);
      };
    `)
    await page.goto('/')
    await scrollToSlide(page, '#projects-second-project')
    await page.waitForTimeout(1500)
    const r = await page.evaluate(() => {
      const w = window as unknown as {
        __scroll: number
        __watchers: Set<unknown>
        __bandWatchers: Set<unknown>
      }
      return {
        scroll: w.__scroll,
        watchers: w.__watchers.size,
        shared: [...w.__watchers].every((o) => w.__bandWatchers.has(o)),
      }
    })
    expect(r.scroll).toBe(1)
    expect(r.watchers).toBe(1)
    expect(r.shared).toBe(true)
  })
})

test.describe('reduced motion', () => {
  test('slides keep their edge and panel picture but follow one another; the name bar is in place at once', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expectEdgedStack(page)
    if (desktop()) await expectPanel(page)
    await page.locator('#projects-second-project').scrollIntoViewIfNeeded()
    const m = await page
      .locator('#projects-second-project h3')
      .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform))
    expect(Math.abs(m.e)).toBeLessThan(0.5)
  })

  test('an address of a project lands on its content, past the edge', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expectLanding(page)
  })
})

test('desktop with a short screen: slides keep their edge and panel picture but do not stick', async ({
  page,
}) => {
  test.skip(!desktop(), 'desktop only')
  await page.setViewportSize({ width: 1200, height: 540 })
  await page.goto('/')
  await expectEdgedStack(page)
  await expectPanel(page)
  await expectLanding(page)
})

test('an address of a project lands on its content, past the edge', async ({ page }) => {
  await expectLanding(page)
})

test('without JavaScript the projects are plain stacked cards with working links', async ({
  browser,
  baseURL,
}) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.setViewportSize(test.info().project.use.viewport!)
  await page.goto('/')
  await expect(
    page.locator('#projects').getByRole('heading', { level: 2, name: 'Projects' }),
  ).toBeVisible()
  const shape = await plainShape(page, '#projects')
  expect(shape.map((s) => s.position)).toEqual(['static', 'static'])
  expect(shape[1].top).toBeGreaterThanOrEqual(shape[0].bottom - 1)
  for (const [slug, name] of [
    ['first-project', 'First Project'],
    ['second-project', 'Second Project'],
  ]) {
    const a = page.locator(`#projects-${slug}`)
    await a.scrollIntoViewIfNeeded()
    await expect(a.getByRole('heading', { level: 3, name })).toBeVisible()
    await expect(a.locator(`#open-projects-${slug}`)).toBeVisible()
  }
  // The initials stand in for the drawing.
  await expect(page.locator('#projects-second-project [data-initials-text]')).toHaveText('SP')
  await expect(page.locator('#projects-second-project [data-initials-text]')).toBeVisible()
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw).toBeLessThanOrEqual(cw)
  await page.locator('#open-projects-second-project').click()
  await expect(page).toHaveURL(/\/projects\/second-project$/)
  await page.context().close()
})

test.describe('awkward content (test page)', () => {
  // (Its 404 outside the fixture build: tests/unit/projects.test.ts checks the guard.)
  test('the test page exists in the fixture build', async ({ page }) => {
    expect((await page.goto('/__projects?n=3'))?.status()).toBe(200)
  })

  for (const n of [1, 2, 3]) {
    test(`${n} project(s): stacked in order, alternating, no sideways scroll`, async ({ page }) => {
      await openFixture(page, `n=${n}`)
      const list = page.locator('#fx [data-project]')
      await expect(list).toHaveCount(n)
      const ids = await list.evaluateAll((l) => l.map((a) => [a.id, a.hasAttribute('data-flip')]))
      expect(ids).toEqual(
        Array.from({ length: n }, (_, i) => [`projects-project-${i + 1}`, i % 2 === 1]),
      )
      const height = await page.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; y < height; y += 400) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
        const [sw, cw] = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.clientWidth,
        ])
        expect(sw, `at ${y}`).toBeLessThanOrEqual(cw)
      }
      // The last one can be reached by scrolling: in its place it is on top.
      await scrollToSlide(page, `#projects-project-${n}`)
      await expect(page.locator(`#projects-project-${n} [data-reveal]`)).toHaveAttribute(
        'data-in',
        'true',
      )
      await page.waitForTimeout(900) // the name bar has slid in
      expect(await uncovered(page, `#projects-project-${n} h3`)).toEqual({
        onScreen: true,
        mine: true,
      })
    })
  }

  test('an 80-character name without spaces wraps inside its bar and clears the words under it', async ({
    page,
  }) => {
    await openFixture(page, 'n=2&long=1')
    await scrollToSlide(page, '#projects-project-1')
    await page.waitForTimeout(900)
    const r = await page.locator('#projects-project-1').evaluate((a) => {
      const h3 = a.querySelector('h3')!
      const box = h3.getBoundingClientRect()
      const lines = [...h3.querySelector('span')!.getClientRects()]
      const info = a.querySelector('[data-info]')!.getBoundingClientRect()
      return {
        text: h3.textContent,
        lines: lines.length,
        inside: lines.every((l) => l.left >= box.left - 2 && l.right <= box.right + 2),
        onScreen: box.left >= -1 && box.right <= innerWidth + 1,
        bottom: box.bottom,
        infoTop: info.top,
      }
    })
    expect(r.text).toBe(LONG)
    expect(r.lines).toBeGreaterThan(1)
    expect(r.inside).toBe(true)
    expect(r.onScreen).toBe(true)
    if (desktop()) expect(r.bottom).toBeLessThanOrEqual(r.infoTop)
  })

  test('no links and no badges leave no empty box', async ({ page }) => {
    await openFixture(page, 'n=2&nolinks=1&nobadges=1')
    const r = await page.locator('#projects-project-1 [data-info]').evaluate((info) => {
      const kids = [...info.children] as HTMLElement[]
      const box = info.getBoundingClientRect()
      return {
        lists: info.querySelectorAll('ul').length,
        empty: kids.filter(
          (k) => k.getBoundingClientRect().height < 1 || k.textContent!.trim() === '',
        ).length,
        height: box.height,
        content:
          kids[kids.length - 1].getBoundingClientRect().bottom -
          kids[0].getBoundingClientRect().top,
      }
    })
    expect(r.lists).toBe(0)
    expect(r.empty).toBe(0)
    expect(Math.abs(r.height - r.content)).toBeLessThan(1)
  })

  for (const shape of ['wide', 'tall', 'tiny']) {
    test(`a ${shape} picture fills its frame and never spills out`, async ({ page }) => {
      await openFixture(page, `n=1&picture=${shape}`)
      const img = page.locator('#projects-project-1 img')
      await img.scrollIntoViewIfNeeded()
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true)
      const r = await img.evaluate((el) => {
        const frame = el.closest('[data-frame]')!.getBoundingClientRect()
        const b = el.getBoundingClientRect()
        return {
          fit: getComputedStyle(el).objectFit,
          d: [
            b.left - frame.left,
            b.top - frame.top,
            b.right - frame.right,
            b.bottom - frame.bottom,
          ],
          fw: frame.width,
          fh: frame.height,
        }
      })
      expect(r.fit).toBe('cover')
      for (const d of r.d) expect(Math.abs(d)).toBeLessThan(1)
      expect(r.fw).toBeGreaterThan(100)
      expect(r.fh).toBeGreaterThan(50)
    })
  }

  test('a picture without alt text still renders', async ({ page }) => {
    await openFixture(page, 'n=1&noalt=1')
    const img = page.locator('#projects-project-1 img')
    await expect(img).toHaveAttribute('alt', '')
    await img.scrollIntoViewIfNeeded()
    expect(await img.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(100)
  })

  test('the drawn initials fill the frame and are drawn again at a new size', async ({ page }) => {
    await openFixture(page, 'n=1&nopic=1')
    const canvas = page.locator('#projects-project-1 canvas')
    await expect(canvas).toHaveAttribute('data-drawn', '1')
    await expect(canvas).toHaveAttribute('aria-label', 'Project 1')
    const size = () =>
      canvas.evaluate((el: HTMLCanvasElement) => ({
        w: el.width,
        cw: el.clientWidth,
        fw: el.parentElement!.clientWidth,
      }))
    const before = await size()
    expect(Math.abs(before.cw - before.fw)).toBeLessThan(2)
    const vp = page.viewportSize()!
    await page.setViewportSize({ width: vp.width - 60, height: vp.height })
    await expect.poll(async () => (await size()).w).not.toBe(before.w)
    const after = await size()
    expect(Math.abs(after.cw - after.fw)).toBeLessThan(2)
    expect(after.w / after.cw).toBeLessThanOrEqual(2)
  })

  test('scrolling through three slides shifts nothing', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number }
      w.cls = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as {
          value: number
          hadRecentInput: boolean
        }[])
          if (!e.hadRecentInput) w.cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await openFixture(page, 'n=3&nopic=1')
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < height; y += page.viewportSize()!.height / 2) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
      await page.waitForTimeout(40)
    }
    await page.waitForTimeout(800)
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.1)
  })
})
