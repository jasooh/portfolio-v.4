import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, SPARSE, test } from './helpers'

// The More section (src/sections/More.tsx): the blurb, the stats poster and the stack badges. The full
// fixture has a short blurb, one stat ("3 cats") and one stack group ("Web": TypeScript, Next.js); the
// sparse fixture has nothing under "more". The test-only page /__more renders the same section with
// made-up content (default: the seeded words, as in the mockup): ?stats=0..8, &noblurb=1, &nostack=1,
// &emptygroup=1 (a group with no items), &bigblurb=1 (a 300+ character blurb), &value=N (the first
// stat's value is N characters), &longlabel=1 (the first stat's label is very long).

const desktop = () => test.info().project.name === 'desktop'

async function open(page: Page, query = '') {
  const res = await page.goto(`/__more?${query}`)
  expect(res?.status()).toBe(200)
}

async function noSideways(page: Page) {
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw, 'wider than the screen').toBeLessThanOrEqual(cw)
}

/** Each stat's box, and its line (stats whose tops match share a line). */
const statBoxes = (page: Page, root = '#fx') =>
  page.locator(`${root} [data-stats] > li`).evaluateAll((list) =>
    list.map((li) => {
      // An inline list item's box is one rectangle per line it sits on; the empty piece after its
      // forced line break (on the next line) has no width and is left out.
      const rects = [...li.getClientRects()].filter((r) => r.width > 1)
      const left = Math.min(...rects.map((r) => r.left))
      const right = Math.max(...rects.map((r) => r.right))
      const top = Math.min(...rects.map((r) => r.top))
      const value = li.querySelector('b')!.getBoundingClientRect()
      return {
        left,
        right,
        top: Math.round(top),
        lines: new Set(rects.map((r) => Math.round(r.top))).size,
        fontSize: parseFloat(getComputedStyle(li).fontSize),
        valueRight: value.right,
        valueLeft: value.left,
      }
    }),
  )

const contentBox = (page: Page, root = '#fx') =>
  page.locator(`${root} #more [data-stats]`).evaluate((ul) => {
    const r = ul.getBoundingClientRect()
    return { left: r.left, right: r.right, width: r.width }
  })

test.describe('on the home page', () => {
  test('shows the blurb, the stats and the stack, after its band', async ({ page }) => {
    await page.goto('/')
    const more = page.locator('main > section#more')
    await expect(more).toHaveCount(1)
    await expect(more.getByRole('heading', { level: 2, name: 'More' })).toHaveCount(1)
    await expect(more.locator('[data-blurb]')).toHaveText('Things that did not fit elsewhere.')
    const stats = more.locator('[data-stats] > li')
    await expect(stats).toHaveCount(1)
    await expect(stats.locator('b')).toHaveText('3')
    await expect(stats).toContainText('cats')
    await expect(more.getByRole('heading', { level: 3, name: 'Stack' })).toHaveCount(1)
    await expect(more.locator('dt')).toHaveText(['Web'])
    await expect(more.getByRole('list', { name: 'Web' }).getByRole('listitem')).toHaveText([
      'TypeScript',
      'Next.js',
    ])
    // The band comes right before it.
    const before = await more.evaluate((s) => {
      const band = s.previousElementSibling
      return band?.hasAttribute('data-band') ? band.querySelector('.band-main span')?.textContent : null
    })
    expect(before).toBe('More')
    await noSideways(page)
  })

  test('the address /#more lands at the section', async ({ page }) => {
    await page.goto('/#more')
    await expect
      .poll(() =>
        page.evaluate(() => Math.abs(document.querySelector('#more')!.getBoundingClientRect().top)),
      )
      .toBeLessThan(4)
  })

  test('is black, on the page’s seven lines, with paper-coloured words', async ({ page }) => {
    await page.goto('/')
    const look = await page.locator('#more').evaluate((s) => {
      const c = getComputedStyle(s)
      return { bg: c.backgroundColor, image: c.backgroundImage, color: c.color }
    })
    expect(look.bg).toBe('rgb(0, 0, 0)')
    expect(look.image).toContain('linear-gradient')
    expect(look.color).toBe('rgb(236, 238, 240)')
  })

  test('the sparse site has no More section, no More band and no menu link to it', async ({
    page,
  }) => {
    await page.goto(`${SPARSE}/`)
    await expect(page.locator('#more')).toHaveCount(0)
    const bands = await page
      .locator('[data-band] .band-main span')
      .evaluateAll((list) => list.map((e) => e.textContent))
    expect(bands).not.toContain('More')
    await expect(page.locator('header a[href$="#more"]')).toHaveCount(0)
  })

  test('without JavaScript it is a readable section: heading, blurb, a list of stats, the stack', async ({
    browser,
    baseURL,
  }) => {
    const page = await pageWithoutJs(browser, baseURL)
    await page.setViewportSize(test.info().project.use.viewport!)
    await page.goto('/')
    const more = page.locator('#more')
    await expect(more.getByRole('heading', { level: 2, name: 'More' })).toBeVisible()
    await expect(more.locator('[data-blurb]')).toBeVisible()
    await expect(more.locator('[data-stats] > li')).toHaveCount(1)
    await expect(more.locator('[data-stats] > li')).toBeVisible()
    await expect(more.getByRole('heading', { level: 3, name: 'Stack' })).toBeVisible()
    await expect(more.getByRole('list', { name: 'Web' })).toBeVisible()
    await noSideways(page)
    await page.context().close()
  })
})

test.describe('awkward content (test page)', () => {
  test('the seeded words: six stats, four groups, no sideways scroll, no axe problems', async ({
    page,
  }) => {
    await open(page)
    await expect(page.locator('#fx [data-stats] > li')).toHaveCount(6)
    await expect(page.locator('#fx dt')).toHaveText([
      'Languages',
      'Web',
      'Machine learning',
      'Infrastructure',
    ])
    await noSideways(page)
    const axe = await new AxeBuilder({ page }).include('#fx').analyze()
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
      [],
    )
  })

  test('no blurb hides only the blurb', async ({ page }) => {
    await open(page, 'noblurb=1')
    await expect(page.locator('#fx #more')).toHaveCount(1)
    await expect(page.locator('#fx [data-blurb]')).toHaveCount(0)
    await expect(page.locator('#fx [data-stats] > li')).toHaveCount(6)
    await expect(page.locator('#fx dt')).toHaveCount(4)
  })

  test('no stats hides only the stats', async ({ page }) => {
    await open(page, 'stats=0')
    await expect(page.locator('#fx [data-blurb]')).toHaveCount(1)
    await expect(page.locator('#fx [data-stats]')).toHaveCount(0)
    await expect(page.locator('#fx dt')).toHaveCount(4)
  })

  test('no stack hides only the stack', async ({ page }) => {
    await open(page, 'nostack=1')
    await expect(page.locator('#fx [data-blurb]')).toHaveCount(1)
    await expect(page.locator('#fx [data-stats] > li')).toHaveCount(6)
    await expect(page.locator('#fx #more h3')).toHaveCount(0)
    await expect(page.locator('#fx dl')).toHaveCount(0)
  })

  test('nothing at all hides the whole section', async ({ page }) => {
    await open(page, 'noblurb=1&stats=0&nostack=1')
    await expect(page.locator('#fx #more')).toHaveCount(0)
  })

  test('a stack of only empty groups counts as no stack', async ({ page }) => {
    await open(page, 'noblurb=1&stats=0&nostack=1&emptygroup=1')
    await expect(page.locator('#fx #more')).toHaveCount(0)
  })

  test('a stack group with no items is skipped', async ({ page }) => {
    await open(page, 'emptygroup=1')
    await expect(page.locator('#fx dt')).toHaveText([
      'Languages',
      'Web',
      'Machine learning',
      'Infrastructure',
    ])
    await expect(page.locator('#fx dl > div')).toHaveCount(4)
  })

  test('the "Stack" heading is an h3 inside the section, in capitals by CSS only', async ({
    page,
  }) => {
    await open(page)
    const h3 = page.locator('#fx section#more h3')
    await expect(h3).toHaveCount(1)
    expect(await h3.evaluate((e) => e.textContent)).toBe('Stack')
    const s = await h3.evaluate((e) => {
      const c = getComputedStyle(e)
      return { transform: c.textTransform, family: c.fontFamily, size: parseFloat(c.fontSize) }
    })
    expect(s.transform).toBe('uppercase')
    expect(s.family).toContain('League Gothic')
    expect(s.size).toBeGreaterThanOrEqual(54)
  })

  test('stack badges are large slanted blocks, lowercase, grouped by name', async ({ page }) => {
    await open(page)
    const list = page.locator('#fx').getByRole('list', { name: 'Languages' })
    await expect(list.getByRole('listitem')).toHaveText([
      'TypeScript',
      'JavaScript',
      'Python',
      'Java',
      'Lua',
    ])
    const badge = await list
      .getByRole('listitem')
      .first()
      .evaluate((li) => {
        const c = getComputedStyle(li)
        return {
          clip: c.clipPath,
          bg: c.backgroundColor,
          size: parseFloat(c.fontSize),
          transform: c.textTransform,
          bullet: c.listStyleType,
        }
      })
    expect(badge.clip).toContain('polygon')
    expect(badge.bg).toBe('rgb(37, 40, 44)')
    expect(badge.size).toBeGreaterThanOrEqual(18)
    expect(badge.transform).toBe('lowercase')
    expect(badge.bullet).toBe('none')
    // Desktop: the group name sits in a column to the left of its badges; phones: above them.
    const [dt, dd] = await Promise.all([
      page.locator('#fx dt').first().boundingBox(),
      page.locator('#fx dd').first().boundingBox(),
    ])
    if (desktop()) expect(dd!.x).toBeGreaterThanOrEqual(dt!.x + dt!.width - 1)
    else expect(dd!.y).toBeGreaterThanOrEqual(dt!.y + dt!.height - 1)
  })

  test('the stats poster: values bright, words quiet, a red cut between pairs', async ({ page }) => {
    await open(page)
    const look = await page.locator('#fx [data-stats] > li').evaluateAll((list) =>
      list.map((li) => ({
        value: getComputedStyle(li.querySelector('b')!).color,
        label: getComputedStyle(li.querySelector('span')!).color,
        // A pseudo-element without content is not drawn.
        cut: ['none', 'normal'].includes(getComputedStyle(li, '::before').content)
          ? null
          : getComputedStyle(li, '::before').backgroundColor,
        family: getComputedStyle(li).fontFamily,
        transform: getComputedStyle(li).textTransform,
      })),
    )
    for (const l of look) {
      expect(l.value).toBe('rgb(255, 255, 255)')
      expect(l.label).toBe('rgb(133, 139, 149)')
      expect(l.family).toContain('League Gothic')
      expect(l.transform).toBe('uppercase')
    }
    // Desktop: the second stat of each line has the red cut before it; phones: one stat a line, no cut.
    const cuts = look.map((l) => l.cut)
    if (desktop())
      expect(cuts).toEqual([null, 'rgb(200, 16, 46)', null, 'rgb(200, 16, 46)', null, 'rgb(200, 16, 46)'])
    else expect(cuts).toEqual([null, null, null, null, null, null])
  })

  for (const n of [1, 2, 3, 5, 7]) {
    test(`${n} stat(s): each line fills the width (or stops at the cap), odd count leaves the last alone`, async ({
      page,
    }) => {
      await open(page, `stats=${n}`)
      const boxes = await statBoxes(page)
      expect(boxes).toHaveLength(n)
      const box = await contentBox(page)
      const lines = [...new Set(boxes.map((b) => b.top))]
      expect(lines).toHaveLength(desktop() ? Math.ceil(n / 2) : n)
      for (const top of lines) {
        const line = boxes.filter((b) => b.top === top)
        expect(line.length).toBeLessThanOrEqual(desktop() ? 2 : 1)
        // One line box each: nothing wrapped.
        for (const b of line) expect(b.lines).toBe(1)
        // Both stats of a line are the same size.
        expect(new Set(line.map((b) => b.fontSize)).size).toBe(1)
        const left = Math.min(...line.map((b) => b.left))
        const right = Math.max(...line.map((b) => b.right))
        expect(left).toBeGreaterThanOrEqual(box.left - 1)
        expect(right).toBeLessThanOrEqual(box.right + 1)
        // Set to the full width, unless the size cap stopped it (a short lone stat).
        const capped = line[0].fontSize >= (await capPx(page)) - 0.5
        if (!capped) expect(right - left).toBeGreaterThan(box.width * 0.9)
      }
      if (desktop() && n % 2 === 1) {
        const last = boxes[n - 1]
        expect(boxes.filter((b) => b.top === last.top)).toHaveLength(1)
      }
      await noSideways(page)
    })
  }

  for (const len of [12, 20]) {
    test(`a stat value of ${len} characters stays within the screen`, async ({ page }) => {
      await open(page, `stats=3&value=${len}`)
      const [first] = await statBoxes(page)
      const vw = await page.evaluate(() => document.documentElement.clientWidth)
      expect(first.valueLeft).toBeGreaterThanOrEqual(0)
      expect(first.valueRight).toBeLessThanOrEqual(vw)
      expect(first.right).toBeLessThanOrEqual(vw)
      await noSideways(page)
    })
  }

  for (const len of [12, 20]) {
    test(`with the web font blocked (the fallback font), a ${len}-character stat value still fits at 375 px`, async ({
      page,
    }) => {
      // The widths in src/lib/poster.ts are League Gothic's; the fallback (Arial, size-adjusted by next/font)
      // shows until it loads, or for good if it never does.
      await page.route(/\.woff2$/, (route) => route.abort())
      await page.setViewportSize({ width: 375, height: 812 })
      await open(page, `stats=3&value=${len}`)
      await page.evaluate(() => document.fonts.ready)
      const loaded = await page.evaluate(() =>
        [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === 'League Gothic' && f.status === 'loaded')
          .length,
      )
      expect(loaded, 'League Gothic must not have loaded').toBe(0)
      const [first] = await statBoxes(page)
      expect(first.valueLeft).toBeGreaterThanOrEqual(0)
      expect(first.valueRight).toBeLessThanOrEqual(375)
      expect(first.right).toBeLessThanOrEqual(375)
      await noSideways(page)
    })
  }

  test('a very long label wraps inside the section, with no sideways scroll', async ({ page }) => {
    await open(page, 'stats=3&longlabel=1')
    const [first] = await statBoxes(page)
    const box = await contentBox(page)
    // It shrinks to fit its line down to 24px (desktop: about 37px, one line), then wraps (phones).
    if (desktop()) expect(first.fontSize).toBeGreaterThan(24)
    else expect(first.lines).toBeGreaterThan(1)
    expect(first.right).toBeLessThanOrEqual(box.right + 1)
    expect(first.fontSize).toBeGreaterThanOrEqual(24)
    await noSideways(page)
  })

  test('a 300+ character blurb wraps within its 25ch measure, nothing clipped, the section grows', async ({
    page,
  }) => {
    await open(page, 'stats=0&nostack=1')
    const short = await page.locator('#fx #more').evaluate((s) => s.getBoundingClientRect().height)
    await open(page, 'bigblurb=1&stats=0&nostack=1')
    const p = page.locator('#fx [data-blurb]')
    expect((await p.textContent())!.length).toBeGreaterThanOrEqual(300)
    const m = await p.evaluate((el) => {
      const c = getComputedStyle(el)
      const section = el.closest('section')!.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      return {
        // Only the section clips (overflow: clip), so nothing is cut off while the paragraph shows
        // everything and stays inside the section.
        clipped: c.overflow !== 'visible',
        maxWidth: c.maxWidth,
        width: r.width,
        right: r.right,
        bottom: r.bottom,
        sectionRight: section.right,
        sectionBottom: section.bottom,
      }
    })
    expect(m.clipped).toBe(false)
    // 25ch, as the browser gives it back in px.
    expect(m.width).toBeLessThanOrEqual(parseFloat(m.maxWidth) + 0.5)
    // Desktop: the measure is what stops it (phones are narrower than 25ch, so the screen does).
    if (desktop()) expect(m.width).toBeGreaterThan(parseFloat(m.maxWidth) * 0.8)
    expect(m.right).toBeLessThanOrEqual(m.sectionRight)
    expect(m.bottom).toBeLessThan(m.sectionBottom)
    const tall = await page.locator('#fx #more').evaluate((s) => s.getBoundingClientRect().height)
    expect(tall).toBeGreaterThan(short)
    await noSideways(page)
  })

  test('scrolling through the section shifts nothing', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number }
      w.cls = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
          if (!e.hadRecentInput) w.cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await open(page, 'bigblurb=1')
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < height; y += page.viewportSize()!.height / 2) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
      await page.waitForTimeout(40)
    }
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.1)
  })

  test('lists are real lists and the red cut is not read out', async ({ page }) => {
    await open(page)
    await expect(page.locator('#fx').getByRole('list', { name: 'Stats' })).toHaveCount(1)
    await expect(
      page.locator('#fx').getByRole('list', { name: 'Stats' }).getByRole('listitem'),
    ).toHaveCount(6)
    // The cut is drawn by CSS (an empty ::before), so it has no text for a screen reader.
    const text = await page.locator('#fx [data-stats]').evaluate((ul) => ul.textContent)
    expect(text).toBe('100+ red bulls3 hackathons101k osu! rankPlat in Valorant28.6% headshotsFPGA obsessed')
  })
})

/** The poster's size cap in px at this screen (shapes.css .poster: --cap). */
const capPx = (page: Page) =>
  page.locator('#fx [data-stats]').evaluate((ul) => {
    const probe = document.createElement('div')
    probe.style.width = 'var(--cap)'
    probe.style.position = 'absolute'
    ul.appendChild(probe)
    const w = probe.getBoundingClientRect().width
    probe.remove()
    return w
  })
