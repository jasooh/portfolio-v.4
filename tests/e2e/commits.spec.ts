import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { COMMITS_ONLY, expect, pageWithoutJs, shiftTotal, test, watchShifts } from './helpers'

// The commits block inside More (src/sections/Commits.tsx, the mockup's "weeks" chart). The test page
// /__more renders More with made-up content; its commits switches: commits=1 (showCommits on, the
// fixture commits), commits=off (showCommits off, data there), commits=none (showCommits on, no data),
// empty=1 (one shown week, 6 December, has no contributions), github=0 (no GitHub address).
//
// The fixture (tests/fixtures/content.ts `commits`): 30 Sunday weeks from 31 May to 20 December 2026,
// 233 in all, the busiest week 60 starting 18 October. The last 26 start on 28 June (desktop), the
// last 16 on 6 September (phones). Months: May 3, June 11, July 17, August 22, September 21,
// October 97, November 44, December 18, the rest 0.

const desktop = () => test.info().project.name === 'desktop'
const SENTENCE = '233 contributions in the last 12 months, most of them in October and November.'
const RED = 'rgb(200, 16, 46)'

async function open(page: Page, query = 'commits=1') {
  const res = await page.goto(`/__more?${query}`)
  expect(res?.status()).toBe(200)
}

/** Scrolls the chart into view and waits for its bars to finish growing. */
async function showChart(page: Page) {
  const plot = page.locator('#fx [data-plot]')
  await plot.scrollIntoViewIfNeeded()
  await expect(plot).toHaveAttribute('data-in', 'true')
  await plot.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
}

/** The bars that show at this size, with what the tests read from them. */
const shownBars = (page: Page) =>
  page.locator('#fx [data-bar]').evaluateAll((list) =>
    list
      .filter((d) => d.getClientRects().length > 0)
      .map((d) => {
        const i = d.querySelector('i')!
        const r = d.getBoundingClientRect()
        const c = getComputedStyle(i)
        const label = [...d.querySelectorAll('b')].find((b) => b.getClientRects().length > 0)
        return {
          tip: (d as HTMLElement).dataset.tip ?? '',
          left: r.left,
          right: r.right,
          bg: c.backgroundColor,
          transform: c.transform,
          height: parseFloat(c.height),
          top: i.getBoundingClientRect().top,
          label: label?.textContent ?? null,
          labelBottom: label?.getBoundingClientRect().bottom ?? null,
          labelFont: label ? getComputedStyle(label).fontFamily : null,
          labelCase: label ? getComputedStyle(label).textTransform : null,
        }
      }),
  )

async function noSideways(page: Page) {
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw, 'wider than the screen').toBeLessThanOrEqual(cw)
}

test.describe('the chart (test page)', () => {
  test('26 weeks on a computer and 16 on a phone, month names under the first full week of each month', async ({
    page,
  }) => {
    await open(page)
    await showChart(page)
    const bars = await shownBars(page)
    expect(bars).toHaveLength(desktop() ? 26 : 16)
    expect(bars[0].tip).toBe(desktop() ? 'Week of Jun 28: 4 contributions' : 'Week of Sep 6: 9 contributions')
    expect(bars.at(-1)!.tip).toBe('Week of Dec 20: 6 contributions')
    // The shown weeks fill the chart's width (up to the room kept on the right for the label).
    const room = await page.locator('#fx [data-bars]').evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, right: r.right - parseFloat(getComputedStyle(el).paddingRight) }
    })
    expect(Math.abs(bars[0].left - room.left)).toBeLessThan(1)
    expect(Math.abs(bars.at(-1)!.right - room.right)).toBeLessThan(1)
    const labels = await page.locator('#fx [data-axis] span').evaluateAll((list) =>
      list
        .filter((s) => s.getClientRects().length > 0)
        .map((s) => ({ text: s.textContent, left: s.getBoundingClientRect().left })),
    )
    expect(labels.map((l) => l.text)).toEqual(
      desktop() ? ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['Sep', 'Oct', 'Nov', 'Dec'],
    )
    // Each name stands under its week: the first week starting in the month (5 Jul, 2 Aug, 6 Sep, 4 Oct, 1 Nov, 6 Dec).
    for (const l of labels) {
      const week = bars.find((b) => b.tip.startsWith(`Week of ${l.text} `) && Number(b.tip.split(' ')[3].slice(0, -1)) <= 7)!
      expect(week, l.text!).toBeTruthy()
      expect(Math.abs(l.left - week.left)).toBeLessThan(2)
    }
    await noSideways(page)
  })

  test('exactly one red bar, the busiest week, with "60 in one week" above it in the tall font', async ({
    page,
  }) => {
    await open(page)
    await showChart(page)
    const bars = await shownBars(page)
    const red = bars.filter((b) => b.bg === RED)
    expect(red).toHaveLength(1)
    expect(red[0].tip).toBe('Week of Oct 18: 60 contributions')
    const labelled = bars.filter((b) => b.label !== null)
    expect(labelled).toHaveLength(1)
    expect(labelled[0].tip).toBe(red[0].tip)
    expect(labelled[0].label).toBe('60 in one week')
    expect(labelled[0].labelFont).toContain('League Gothic')
    expect(labelled[0].labelCase).toBe('uppercase')
    // The label sits on the top of its bar.
    expect(Math.abs(labelled[0].labelBottom! - red[0].top)).toBeLessThan(4)
    // The other bars are grey, and the red one is the tallest; heights follow the counts.
    for (const b of bars.filter((x) => x !== red[0])) expect(b.bg).toBe('rgb(216, 219, 223)')
    const max = Math.max(...bars.map((b) => b.height))
    expect(red[0].height).toBe(max)
    const oct11 = bars.find((b) => b.tip.startsWith('Week of Oct 11:'))!
    expect(oct11.height / max).toBeCloseTo(14 / 60, 1)
    // Every bar leans back 11 degrees from its foot.
    for (const b of bars) {
      const [a, , c] = b.transform.replace(/^matrix\(|\)$/g, '').split(',').map(Number)
      expect(a).toBeCloseTo(1, 3)
      expect(c).toBeCloseTo(-Math.tan((11 * Math.PI) / 180), 3)
    }
  })

  test('the busiest week among the ones phones leave out: each size has one red bar with its own label', async ({
    page,
  }) => {
    await open(page, 'commits=1&early=1')
    await showChart(page)
    const bars = await shownBars(page)
    const red = bars.filter((b) => b.bg === RED)
    const labelled = bars.filter((b) => b.label !== null)
    expect(red).toHaveLength(1)
    expect(labelled).toHaveLength(1)
    expect(labelled[0].tip).toBe(red[0].tip)
    if (desktop()) {
      expect(red[0].tip).toBe('Week of Jul 5: 80 contributions')
      expect(labelled[0].label).toBe('80 in one week')
    } else {
      expect(red[0].tip).toBe('Week of Oct 18: 60 contributions')
      expect(labelled[0].label).toBe('60 in one week')
    }
    expect(Math.abs(labelled[0].labelBottom! - red[0].top)).toBeLessThan(4)
  })

  for (const [name, query, label] of [
    ['the last week', 'peak=last', '61 in one week'],
    ['the second-to-last week', 'peak=second', '61 in one week'],
    ['the last week, with a 3-digit count', 'peak=last&big=1', '246 in one week'],
    ['the second-to-last week, with a 3-digit count', 'peak=second&big=1', '246 in one week'],
  ] as const) {
    test(`the label stays inside the section when the busiest week is ${name}`, async ({ page }) => {
      await open(page, `commits=1&${query}`)
      await showChart(page)
      const m = await page.locator('#fx #more').evaluate((section) => {
        const label = [...section.querySelectorAll('[data-bar] b')].find((b) => b.getClientRects().length > 0)!
        const r = label.getBoundingClientRect()
        const s = section.getBoundingClientRect()
        const c = getComputedStyle(section)
        // The label's ink: its text's own width, not its stretched box.
        const range = document.createRange()
        range.selectNodeContents(label)
        const ink = range.getBoundingClientRect()
        return {
          text: label.textContent,
          left: ink.left,
          right: ink.right,
          top: r.top,
          contentLeft: s.left + parseFloat(c.paddingLeft),
          contentRight: s.right - parseFloat(c.paddingRight),
          vw: document.documentElement.clientWidth,
        }
      })
      expect(m.text).toBe(label)
      expect(m.left).toBeGreaterThanOrEqual(m.contentLeft - 0.5)
      expect(m.right).toBeLessThanOrEqual(m.contentRight + 0.5)
      expect(m.right).toBeLessThanOrEqual(m.vw)
      await noSideways(page)
    })
  }

  test('an empty week is dim and 3 px high', async ({ page }) => {
    await open(page, 'commits=1&empty=1')
    await showChart(page)
    const bars = await shownBars(page)
    const empty = bars.find((b) => b.tip.startsWith('Week of Dec 6:'))!
    expect(empty.tip).toBe('Week of Dec 6: 0 contributions')
    expect(empty.bg).toBe('rgb(74, 78, 86)')
    expect(empty.height).toBeCloseTo(3, 0)
  })

  test('the monthly totals are a table a screen reader can read; the bars are decoration', async ({
    page,
  }) => {
    await open(page)
    const table = page.locator('#fx').getByRole('table', { name: 'GitHub contributions by month' })
    await expect(table).toHaveCount(1)
    const rows = table.getByRole('row')
    await expect(rows).toHaveCount(12)
    await expect(rows.first()).toHaveText('January 20260')
    await expect(table.getByRole('row', { name: /October 2026/ })).toHaveText('October 202697')
    // Visually hidden, not display:none (which would hide it from screen readers too).
    const look = await table.evaluate((t) => {
      const c = getComputedStyle(t)
      // The box that clips it to a pixel: itself or an ancestor, 1 px or less with its overflow hidden.
      let clip: Element | null = t
      while (clip) {
        const r = clip.getBoundingClientRect()
        const o = getComputedStyle(clip)
        if (r.width <= 1 && r.height <= 1 && o.overflow === 'hidden') break
        clip = clip.parentElement
      }
      const none = (e: Element | null): boolean => !!e && (getComputedStyle(e).display === 'none' || none(e.parentElement))
      return { display: c.display, visibility: c.visibility, clipped: !!clip, none: none(t), hidden: !!t.closest('[aria-hidden="true"]') }
    })
    expect(look.display).toBe('table')
    expect(look.none).toBe(false)
    expect(look.visibility).toBe('visible')
    expect(look.hidden).toBe(false)
    expect(look.clipped).toBe(true)
    await expect(page.locator('#fx [data-bars]')).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator('#fx [data-axis]')).toHaveAttribute('aria-hidden', 'true')
    const snap = await page.locator('#fx [data-commits]').ariaSnapshot()
    expect(snap).not.toContain('in one week')
  })

  test('the heading, the sentence and the GitHub link', async ({ page }) => {
    await open(page)
    const block = page.locator('#fx [data-commits]')
    const h3 = block.getByRole('heading', { level: 3, name: 'Commits' })
    await expect(h3).toHaveCount(1)
    const s = await h3.evaluate((e) => ({ t: getComputedStyle(e).textTransform, f: getComputedStyle(e).fontFamily }))
    expect(s.t).toBe('uppercase')
    expect(s.f).toContain('League Gothic')
    await expect(block.locator('p').first()).toHaveText(SENTENCE)
    const link = block.getByRole('link', { name: 'See my GitHub' })
    await expect(link).toHaveAttribute('href', 'https://github.com/example')
    await open(page, 'commits=1&github=0')
    await expect(page.locator('#fx [data-commits]')).toHaveCount(1)
    await expect(page.locator('#fx [data-commits] a')).toHaveCount(0)
  })

  test('sits between the stats and the stack', async ({ page }) => {
    await open(page)
    const order = await page.locator('#fx #more > *').evaluateAll((list) =>
      list.map((e) => (e.hasAttribute('data-stats') ? 'stats' : e.hasAttribute('data-commits') ? 'commits' : e.querySelector('dl') ? 'stack' : e.tagName.toLowerCase())),
    )
    expect(order.indexOf('commits')).toBe(order.indexOf('stats') + 1)
    expect(order.indexOf('stack')).toBe(order.indexOf('commits') + 1)
  })

  for (const [name, query] of [
    ['showCommits off', 'commits=off'],
    ['no commits data', 'commits=none'],
  ] as const) {
    test(`${name}: no block and no heading, the rest of the section stays`, async ({ page }) => {
      await open(page, query)
      await expect(page.locator('#fx #more')).toHaveCount(1)
      await expect(page.locator('#fx [data-commits]')).toHaveCount(0)
      await expect(page.locator('#fx').getByRole('heading', { name: 'Commits' })).toHaveCount(0)
      await expect(page.locator('#fx [data-blurb]')).toHaveCount(1)
      await expect(page.locator('#fx [data-stats] > li')).toHaveCount(6)
      await expect(page.locator('#fx dt')).toHaveCount(4)
      // Nothing else is left on its own: no table, no chart.
      await expect(page.locator('#fx table')).toHaveCount(0)
    })
  }

  test('commits alone still make the section; no commits and nothing else hide it', async ({ page }) => {
    await open(page, 'commits=1&noblurb=1&stats=0&nostack=1')
    await expect(page.locator('#fx #more')).toHaveCount(1)
    await expect(page.locator('#fx [data-commits]')).toHaveCount(1)
    await open(page, 'commits=none&noblurb=1&stats=0&nostack=1')
    await expect(page.locator('#fx #more')).toHaveCount(0)
    await open(page, 'commits=off&noblurb=1&stats=0&nostack=1')
    await expect(page.locator('#fx #more')).toHaveCount(0)
  })

  test('hovering a week shows its tip, with the right week and the singular for 1', async ({ page }) => {
    await open(page)
    await showChart(page)
    const tip = page.locator('#fx [data-tip-box]')
    await expect(tip).toHaveAttribute('aria-hidden', 'true')
    const busiest = page.locator('#fx [data-bar][data-tip^="Week of Oct 18:"]')
    await busiest.hover()
    await expect(tip).toHaveText('Week of Oct 18: 60 contributions')
    await expect.poll(() => tip.evaluate((t) => getComputedStyle(t).opacity)).toBe('1')
    // Above the bar (and its label), inside the chart.
    const [t, bar, plot] = await Promise.all([
      tip.boundingBox(),
      busiest.locator('i').boundingBox(),
      page.locator('#fx [data-plot]').boundingBox(),
    ])
    expect(t!.y + t!.height).toBeLessThanOrEqual(bar!.y)
    expect(t!.x).toBeGreaterThanOrEqual(plot!.x - 1)
    expect(t!.x + t!.width).toBeLessThanOrEqual(plot!.x + plot!.width + 1)
    if (desktop()) {
      await page.locator('#fx [data-bar][data-tip^="Week of Jul 12:"]').hover()
      await expect(tip).toHaveText('Week of Jul 12: 1 contribution')
    }
    await page.mouse.move(2, 2)
    await expect.poll(() => tip.evaluate((t) => getComputedStyle(t).opacity)).toBe('0')
  })

  test('the tip’s code loads only when the pointer first reaches the chart', async ({ page }) => {
    const scripts: string[] = []
    page.on('response', (r) => {
      if (r.request().resourceType() === 'script') scripts.push(r.url())
    })
    await open(page)
    await showChart(page)
    await page.waitForTimeout(1500)
    const before = scripts.length
    await page.locator('#fx [data-bar][data-tip^="Week of Oct 18:"]').hover()
    await expect(page.locator('#fx [data-tip-box]')).toHaveText('Week of Oct 18: 60 contributions')
    expect(scripts.length, 'a chunk was fetched on the first hover').toBeGreaterThan(before)
  })

  test('no sideways scroll and no axe problems', async ({ page }) => {
    await open(page)
    await showChart(page)
    await noSideways(page)
    const axe = await new AxeBuilder({ page }).include('#fx').analyze()
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  })

  test('the bars wait below the screen and grow once when the chart comes into view', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await open(page)
    const plot = page.locator('#fx [data-plot]')
    await expect(plot).toHaveAttribute('data-in', 'false')
    // Waiting: the bars are flat on the baseline (transform only; their boxes keep their size). They start
    // full in the server's markup and fold away at once (no shrinking animation, which would show if the
    // chart were on screen below its threshold), so nothing is running.
    expect(await plot.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
    const flat = await page.locator('#fx [data-bar]:not([data-early]) i').evaluateAll((list) =>
      list.map((i) => Number(getComputedStyle(i).transform.replace(/^matrix\(|\)$/g, '').split(',')[3])),
    )
    expect(flat.length).toBeGreaterThan(0)
    for (const d of flat) expect(d).toBeCloseTo(0, 2)
    const box = await page.locator('#fx [data-bar]:not([data-early]) i').first().evaluate((i) => (i as HTMLElement).offsetHeight)
    expect(box).toBeGreaterThan(3)
    await showChart(page)
    const bars = await shownBars(page)
    for (const b of bars) expect(Number(b.transform.replace(/^matrix\(|\)$/g, '').split(',')[3])).toBeCloseTo(1, 3)
  })

  test('with reduced motion the bars are at full height at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    const read = () =>
      page.locator('#fx [data-bar] i').evaluateAll((list) =>
        list
          .filter((i) => i.getClientRects().length > 0)
          .map((i) => Number(getComputedStyle(i).transform.replace(/^matrix\(|\)$/g, '').split(',')[3])),
      )
    // Below the screen, and right after scrolling to it: never anything but the final bars.
    for (const d of await read()) expect(d).toBeCloseTo(1, 3)
    await page.locator('#fx [data-plot]').scrollIntoViewIfNeeded()
    for (const d of await read()) expect(d).toBeCloseTo(1, 3)
    const anims = await page.locator('#fx [data-plot]').evaluate((el) => el.getAnimations({ subtree: true }).length)
    expect(anims).toBe(0)
  })

  test('without JavaScript the chart is all there, at full height, with no tip', async ({ browser, baseURL }) => {
    const page = await pageWithoutJs(browser, baseURL)
    await page.setViewportSize(test.info().project.use.viewport!)
    await page.goto('/__more?commits=1')
    const bars = await shownBars(page)
    expect(bars).toHaveLength(desktop() ? 26 : 16)
    for (const b of bars) expect(Number(b.transform.replace(/^matrix\(|\)$/g, '').split(',')[3])).toBeCloseTo(1, 3)
    expect(bars.filter((b) => b.label !== null).map((b) => b.label)).toEqual(['60 in one week'])
    await expect(page.locator('#fx').getByRole('table', { name: 'GitHub contributions by month' })).toHaveCount(1)
    await page.locator('#fx [data-bar][data-tip^="Week of Oct 18:"]').hover()
    await page.waitForTimeout(300)
    expect(await page.locator('#fx [data-tip-box]').evaluate((t) => getComputedStyle(t).opacity)).toBe('0')
    await noSideways(page)
    await page.context().close()
  })

  test('wheel scrolling through More with the chart shifts nothing', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await watchShifts(page)
    await open(page)
    // Only the scrolling is measured here: the web fonts' swap is its own case (fonts.spec.ts, with and
    // without a local Arial), so start counting once they are in and two frames have been drawn.
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const w = window as unknown as { cls: number; shifts: string[] }
      w.cls = 0
      w.shifts = []
    })
    const { width, height } = page.viewportSize()!
    await page.mouse.move(width / 2, height / 2)
    let last = -1
    for (let i = 0; i < 600; i++) {
      await page.mouse.wheel(0, 60)
      await page.waitForTimeout(16)
      if (i % 20 === 19) {
        const y = await page.evaluate(() => scrollY)
        if (y === last) break
        last = y
      }
    }
    await page.waitForTimeout(1500)
    const t = await shiftTotal(page)
    expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(0.1)
  })
})

test.describe('on the home page', () => {
  test('a site whose More has only commits still shows More and its band', async ({ page }) => {
    await page.goto(`${COMMITS_ONLY}/`)
    const more = page.locator('main > section#more')
    await expect(more).toHaveCount(1)
    await expect(more.locator('[data-commits]')).toHaveCount(1)
    await expect(more.locator('[data-blurb], [data-stats], dl')).toHaveCount(0)
    const band = await more.evaluate((s) => {
      const b = s.previousElementSibling
      return b?.hasAttribute('data-band') ? b.querySelector('.band-main span')?.textContent : null
    })
    expect(band).toBe('More')
  })

  test('More shows the commits block from the fixture, with the site’s GitHub link', async ({ page }) => {
    await page.goto('/')
    const block = page.locator('main > section#more [data-commits]')
    await expect(block).toHaveCount(1)
    await expect(block.locator('p').first()).toHaveText(SENTENCE)
    await expect(block.getByRole('link', { name: 'See my GitHub' })).toHaveAttribute('href', 'https://github.com/example')
    await noSideways(page)
  })
})
