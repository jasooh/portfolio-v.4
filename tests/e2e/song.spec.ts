import AxeBuilder from '@axe-core/playwright'
import type { Page, Route } from '@playwright/test'
import { expect, pageWithoutJs, shiftTotal, test, watchShifts } from './helpers'

// The Spotify block at the end of More (src/sections/Song.tsx and SongLive.tsx, the mockup's .song).
// The test page /__more renders More with made-up content; its Spotify switches (default: off):
// songs=1 (showSpotify on, the fixture songs), songs=off (switched off, data there), songs=none (on,
// no data), songs=empty (on, no current song), songs=nocover (the current song has no cover),
// songs=long (a 60-character title with no spaces and a very long artist, and long earlier songs),
// &before=0..4 (how many earlier songs), &top=1 (More starts the page, so the block is on the first
// screen; use with noblurb=1&stats=0&nostack=1).
//
// The fixture (tests/fixtures/content.ts `songs`): "Fixture Song One" by "Fixture Band, Guest Singer",
// played 2026-12-24 03:12 UTC, with a small inline picture as its cover; four earlier songs.
//
// The "ago" words are worked out in the browser (the page is cached for hours). WITHOUT JavaScript
// the line reads exactly "Last played on Spotify." (no time); with it, "Last played on Spotify, <ago>.".

const desktop = () => test.info().project.name === 'desktop'
const PLAYED = Date.parse('2026-12-24T03:12:00.000Z')
/** The browser's clock in most tests: 14 minutes after the fixture's song. */
const NOW = new Date(PLAYED + 14 * 60_000)
const NO_JS_WHEN = 'Last played on Spotify.'
const CLIP = 'polygon(19.4% 0px, 100% 0px, 80.6% 100%, 0px 100%)'

const FRESH = {
  current: {
    title: 'Fresh Song With A Longer Name Than The First One Had',
    artist: 'New Artist',
    cover: null,
    url: 'https://open.spotify.com/track/fresh',
    playedAt: new Date(NOW.getTime() - 20_000).toISOString(),
  },
  before: [
    { title: 'Fixture Song One', artist: 'Fixture Band, Guest Singer', cover: null, url: 'https://open.spotify.com/track/fixture1', playedAt: '2026-12-24T03:12:00.000Z' },
    { title: 'Fixture Song Two', artist: 'Fixture Band', cover: null, url: 'https://open.spotify.com/track/fixture2', playedAt: '2026-12-24T02:58:00.000Z' },
    { title: 'Fixture Song Three', artist: 'Another Act', cover: null, url: 'https://open.spotify.com/track/fixture3', playedAt: '2026-12-24T01:40:00.000Z' },
    { title: 'Fixture Song Four', artist: 'Fixture Band', cover: null, url: 'https://open.spotify.com/track/fixture4', playedAt: '2026-12-23T23:05:00.000Z' },
  ],
}

type Stub = { count: () => number }
/** Answers /api/song with `answer` (or fails it) and counts the requests. */
async function stubSong(page: Page, answer: unknown | 'fail' | 'abort', delay = 0): Promise<Stub> {
  let n = 0
  await page.route('**/api/song', async (route: Route) => {
    n++
    if (delay) await new Promise((r) => setTimeout(r, delay))
    if (answer === 'abort') return route.abort()
    if (answer === 'fail') return route.fulfill({ status: 500, body: 'nope' })
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) })
  })
  return { count: () => n }
}

async function open(page: Page, query = 'songs=1') {
  const res = await page.goto(`/__more?${query}`)
  expect(res?.status()).toBe(200)
}

const block = (page: Page) => page.locator('#fx [data-song]')

/** Brings the block on screen (the refresh is asked for on the way). */
async function showBlock(page: Page) {
  await block(page).scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
}

/** Scrolls until the block is just below the screen (inside the screenful above it, where the refresh starts). */
async function approach(page: Page) {
  await page.evaluate(() => {
    const b = document.querySelector('#fx [data-song]')!
    scrollTo(0, b.getBoundingClientRect().top + scrollY - innerHeight - 100)
  })
  await page.waitForTimeout(300)
}

async function noSideways(page: Page) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
  expect(sw, 'wider than the screen').toBeLessThanOrEqual(cw)
}

test.describe('the block (test page)', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW)
  })

  test('shows the last song from the fixture: when, title, artist, link and the slanted cover', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page)
    const b = block(page)
    await expect(b).toHaveCount(1)
    await expect(b.locator('[data-when]')).toHaveText('Last played on Spotify, 14 minutes ago.')
    await expect(b.locator('[data-when] time')).toHaveAttribute('datetime', '2026-12-24T03:12:00.000Z')
    const h3 = b.getByRole('heading', { level: 3, name: 'Fixture Song One' })
    await expect(h3).toHaveCount(1)
    const font = await h3.evaluate((e) => ({ f: getComputedStyle(e).fontFamily, t: getComputedStyle(e).textTransform }))
    expect(font.f).toContain('Syncopate')
    expect(font.t).toBe('uppercase')
    await expect(b.locator('[data-artist]')).toHaveText('Fixture Band, Guest Singer.')
    const open_ = b.getByRole('link', { name: 'Open in Spotify' })
    await expect(open_).toHaveAttribute('href', 'https://open.spotify.com/track/fixture1')
    await expect(open_).toHaveAttribute('rel', 'noopener noreferrer')
    // The cover links to the song (Spotify's rules), and is a real picture cut by the slant.
    const cover = b.locator('a[data-cover]')
    await expect(cover).toHaveAttribute('href', 'https://open.spotify.com/track/fixture1')
    await expect(cover).toHaveAttribute('rel', 'noopener noreferrer')
    const img = cover.locator('img')
    await expect(img).toHaveAttribute('src', /^data:image\/svg\+xml/)
    await expect(img).toHaveAttribute('alt', 'Fixture Song One on Spotify')
    await img.scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true)
    const look = await img.evaluate((i) => {
      const r = i.getBoundingClientRect()
      return { clip: getComputedStyle(i).clipPath, w: r.width, h: r.height }
    })
    expect(look.clip).toBe(CLIP)
    expect(Math.abs(look.w - look.h)).toBeLessThan(1)
    // Spotify is named beside the cover: to its right on a computer, under it on a phone.
    const [c, when] = await Promise.all([img.boundingBox(), b.locator('[data-when]').boundingBox()])
    if (desktop()) {
      expect(when!.x).toBeGreaterThan(c!.x + c!.width)
      expect(Math.abs(c!.width - 1440 * 0.25)).toBeLessThan(2)
    } else {
      expect(when!.y).toBeGreaterThan(c!.y + c!.height)
      expect(Math.abs(c!.width - 375 * 0.72)).toBeLessThan(2)
    }
    await noSideways(page)
  })

  test('"Before that" lists the four earlier songs as title and artist', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page)
    const before = block(page).locator('[data-before]')
    await expect(before.getByRole('heading', { level: 4, name: 'Before that' })).toHaveCount(1)
    const items = before.locator('ol > li')
    await expect(items).toHaveCount(4)
    await expect(items.nth(0)).toHaveText('Fixture Song Two Fixture Band')
    await expect(items.nth(0).locator('b')).toHaveText('Fixture Song Two')
    await expect(items.nth(3)).toHaveText('Fixture Song Five Quiet Duo')
    // The title on its own line above the artist (the mockup's b{display:block}).
    const [t, li] = await Promise.all([items.nth(0).locator('b').boundingBox(), items.nth(0).boundingBox()])
    expect(t!.height).toBeLessThan(li!.height - 10)
  })

  test('computers set it in three columns; phones stack cover, song and the earlier ones', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page)
    await showBlock(page)
    const b = block(page)
    const [cover, now, before] = await Promise.all([
      b.locator('a[data-cover]').boundingBox(),
      b.locator('[data-now]').boundingBox(),
      b.locator('[data-before]').boundingBox(),
    ])
    if (desktop()) {
      expect(now!.x).toBeGreaterThan(cover!.x + cover!.width)
      expect(before!.x).toBeGreaterThan(now!.x + now!.width)
      // Centred on one row.
      const mid = (r: { y: number; height: number }) => r.y + r.height / 2
      expect(Math.abs(mid(cover!) - mid(now!))).toBeLessThan(2)
    } else {
      expect(now!.y).toBeGreaterThanOrEqual(cover!.y + cover!.height)
      expect(before!.y).toBeGreaterThanOrEqual(now!.y + now!.height)
      expect(Math.abs(now!.x - cover!.x)).toBeLessThan(1)
    }
  })

  test('a 60-character title with no spaces and a long artist wrap inside their column', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page, 'songs=long')
    await showBlock(page)
    const fits = await block(page).evaluate((root) => {
      const check = (sel: string) =>
        [...root.querySelectorAll<HTMLElement>(sel)].map((e) => {
          const col = e.closest<HTMLElement>('[data-now],[data-before]')!.getBoundingClientRect()
          const range = document.createRange()
          range.selectNodeContents(e)
          const ink = range.getBoundingClientRect()
          return { sel, text: e.textContent!.slice(0, 20), over: e.scrollWidth - e.clientWidth, left: ink.left - col.left, right: col.right - ink.right, lines: Math.round(ink.height) }
        })
      return [...check('h3'), ...check('[data-artist]'), ...check('[data-before] li')]
    })
    expect(fits.length).toBeGreaterThan(3)
    for (const f of fits) {
      expect(f.over, JSON.stringify(f)).toBeLessThanOrEqual(0)
      expect(f.left, JSON.stringify(f)).toBeGreaterThanOrEqual(-0.5)
      expect(f.right, JSON.stringify(f)).toBeGreaterThanOrEqual(-0.5)
    }
    const h3 = await block(page).locator('h3').evaluate((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))
    expect(h3, 'the title wraps onto several lines').toBeGreaterThan(1.5)
    await noSideways(page)
  })

  test('no cover: no picture and no empty frame; the song takes the first column', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page, 'songs=nocover')
    await showBlock(page)
    const b = block(page)
    await expect(b.locator('img')).toHaveCount(0)
    await expect(b.locator('a[data-cover]')).toHaveCount(0)
    await expect(b.getByRole('heading', { level: 3, name: 'Fixture Song One' })).toHaveCount(1)
    const [root, now, before] = await Promise.all([b.boundingBox(), b.locator('[data-now]').boundingBox(), b.locator('[data-before]').boundingBox()])
    expect(Math.abs(now!.x - root!.x)).toBeLessThan(1)
    if (desktop()) expect(before!.x).toBeGreaterThan(now!.x + now!.width)
    else expect(before!.y).toBeGreaterThanOrEqual(now!.y + now!.height)
    await noSideways(page)
  })

  for (const [name, query] of [
    ['showSpotify off', 'songs=off'],
    ['no songs', 'songs=none'],
    ['no current song', 'songs=empty'],
  ] as const) {
    test(`${name}: no block and no gap, the rest of the section stays`, async ({ page }) => {
      await open(page, query)
      await expect(page.locator('#fx #more')).toHaveCount(1)
      await expect(page.locator('#fx [data-song]')).toHaveCount(0)
      await expect(page.locator('#fx').getByRole('heading', { name: 'Before that' })).toHaveCount(0)
      await expect(page.locator('#fx dt')).toHaveCount(4)
      // The same section as with Spotify never mentioned: same height, the stack last.
      const h = await page.locator('#fx #more').evaluate((s) => [s.getBoundingClientRect().height, s.lastElementChild!.querySelector('dl') !== null])
      await open(page, '')
      const plain = await page.locator('#fx #more').evaluate((s) => s.getBoundingClientRect().height)
      expect(h[1]).toBe(true)
      expect(Math.abs((h[0] as number) - plain)).toBeLessThan(1)
    })
  }

  test('a song alone still makes the section; no song and nothing else hide it', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page, 'songs=1&noblurb=1&stats=0&nostack=1')
    await expect(page.locator('#fx #more')).toHaveCount(1)
    await expect(page.locator('#fx [data-song]')).toHaveCount(1)
    for (const q of ['songs=none', 'songs=off', 'songs=empty']) {
      await open(page, `${q}&noblurb=1&stats=0&nostack=1`)
      await expect(page.locator('#fx #more')).toHaveCount(0)
    }
  })

  test('fewer earlier songs list only those; none drop "Before that"', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page, 'songs=1&before=2')
    await expect(block(page).locator('[data-before] li')).toHaveCount(2)
    await open(page, 'songs=1&before=0')
    await expect(block(page)).toHaveCount(1)
    await expect(block(page).locator('[data-before]')).toHaveCount(0)
    await noSideways(page)
  })

  test('sits after the stack, at the end of the section', async ({ page }) => {
    await stubSong(page, 'fail')
    await open(page, 'songs=1&commits=1')
    const order = await page.locator('#fx #more > *').evaluateAll((list) =>
      list.map((e) => (e.hasAttribute('data-song') ? 'song' : e.hasAttribute('data-commits') ? 'commits' : e.querySelector('dl') ? 'stack' : e.tagName.toLowerCase())),
    )
    expect(order.at(-1)).toBe('song')
    expect(order.at(-2)).toBe('stack')
  })

  test('asks /api/song once, when the block nears the screen, and shows a newer song', async ({ page }) => {
    const stub = await stubSong(page, FRESH)
    await open(page)
    // Far below the screen: nothing asked yet.
    await page.waitForTimeout(1200)
    expect(stub.count()).toBe(0)
    // Just below the screen: asked now, and answered before the block shows.
    await approach(page)
    await expect.poll(stub.count).toBe(1)
    expect(await block(page).evaluate((e) => e.getBoundingClientRect().top >= innerHeight)).toBe(true)
    await page.waitForTimeout(300)
    await showBlock(page)
    const b = block(page)
    await expect(b.locator('h3')).toHaveText(FRESH.current.title)
    await expect(b.locator('[data-artist]')).toHaveText('New Artist.')
    await expect(b.locator('[data-when]')).toHaveText('Last played on Spotify, just now.')
    await expect(b.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute('href', FRESH.current.url)
    await expect(b.locator('[data-before] li').first()).toHaveText('Fixture Song One Fixture Band, Guest Singer')
    // The new song has no cover: the picture goes too.
    await expect(b.locator('img')).toHaveCount(0)
    // Away and back again: still one request.
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(400)
    await showBlock(page)
    await page.waitForTimeout(600)
    expect(stub.count()).toBe(1)
  })

  for (const [name, answer] of [
    ['a failing', 'fail'],
    ['an unreachable', 'abort'],
    ['an empty', { current: null, before: [] }],
    ['a malformed', { current: { title: 1 }, before: 'x' }],
    ['an older', { current: { ...FRESH.current, playedAt: '2026-12-23T00:00:00.000Z' }, before: [] }],
  ] as const) {
    test(`${name} /api/song keeps the saved song on screen`, async ({ page }) => {
      const stub = await stubSong(page, answer)
      await open(page)
      await showBlock(page)
      await expect.poll(stub.count).toBe(1)
      await page.waitForTimeout(500)
      const b = block(page)
      await expect(b.locator('h3')).toHaveText('Fixture Song One')
      await expect(b.locator('[data-when]')).toHaveText('Last played on Spotify, 14 minutes ago.')
      await expect(b.locator('[data-before] li')).toHaveCount(4)
      await expect(b.locator('img')).toHaveCount(1)
    })
  }

  test('with reduced motion it is all there at once, and still refreshes once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const stub = await stubSong(page, FRESH)
    await open(page)
    const opacities = await block(page).evaluate((root) => [root, ...root.querySelectorAll('*')].map((e) => getComputedStyle(e).opacity))
    expect(new Set(opacities)).toEqual(new Set(['1']))
    expect(await block(page).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
    await approach(page)
    await expect.poll(stub.count).toBe(1)
    await page.waitForTimeout(300)
    await showBlock(page)
    await expect(block(page).locator('h3')).toHaveText(FRESH.current.title)
  })

  test(`without JavaScript the block is all there and says "${NO_JS_WHEN}"`, async ({ browser, baseURL }) => {
    const page = await pageWithoutJs(browser, baseURL)
    await page.setViewportSize(test.info().project.use.viewport!)
    await page.goto('/__more?songs=1')
    const b = block(page)
    await expect(b.locator('[data-when]')).toHaveText(NO_JS_WHEN)
    await expect(b.locator('h3')).toHaveText('Fixture Song One')
    await expect(b.locator('[data-artist]')).toHaveText('Fixture Band, Guest Singer.')
    await expect(b.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute('href', 'https://open.spotify.com/track/fixture1')
    await expect(b.locator('[data-before] li')).toHaveCount(4)
    await expect(b.locator('a[data-cover] img')).toHaveCount(1)
    await noSideways(page)
    await page.context().close()
  })

  test('no axe problems, with and without a cover', async ({ page }) => {
    await stubSong(page, 'fail')
    for (const q of ['songs=1', 'songs=nocover', 'songs=long']) {
      await open(page, q)
      await showBlock(page)
      const axe = await new AxeBuilder({ page }).include('#fx [data-song]').analyze()
      expect(axe.violations.map((v) => `${q} ${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
    }
  })

  test('the "ago" words appear without moving anything, on the first screen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await stubSong(page, 'fail')
    await watchShifts(page)
    await open(page, 'songs=1&top=1&noblurb=1&stats=0&nostack=1')
    await expect(block(page).locator('[data-when]')).toHaveText('Last played on Spotify, 14 minutes ago.')
    const inView = await block(page).evaluate((e) => e.getBoundingClientRect().top < innerHeight)
    expect(inView).toBe(true)
    await page.waitForTimeout(800)
    const t = await shiftTotal(page)
    expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(0.01)
  })

  test('the refreshed song replaces the first without layout shift, while wheel scrolling', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const stub = await stubSong(page, FRESH)
    await watchShifts(page)
    await open(page, 'songs=1&commits=1')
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
    await page.waitForTimeout(1000)
    expect(stub.count()).toBe(1)
    await expect(block(page).locator('h3')).toHaveText(FRESH.current.title)
    const t = await shiftTotal(page)
    expect(t.cls, JSON.stringify(t.sources)).toBeLessThan(0.1)
  })

  test('a refresh that lands while the block is on screen waits until it has left, so nothing moves', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const stub = await stubSong(page, FRESH, 1200)
    await watchShifts(page)
    await open(page)
    // The test page's stats poster shifts a little at the screen's foot while loading (with Spotify off too): counted from here.
    await page.waitForTimeout(500)
    const base = (await shiftTotal(page)).cls
    await showBlock(page)
    await expect.poll(stub.count).toBe(1)
    await page.waitForTimeout(1800)
    // Answered by now, but the block still shows what it showed.
    await expect(block(page).locator('h3')).toHaveText('Fixture Song One')
    const t = await shiftTotal(page)
    expect(t.cls - base, JSON.stringify(t.sources)).toBeLessThan(0.001)
    // Away, then back: the newer song is there.
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(800)
    await showBlock(page)
    await expect(block(page).locator('h3')).toHaveText(FRESH.current.title)
    expect(stub.count()).toBe(1)
  })

  test('a jump straight to the block (past the screen above it) still asks once', async ({ page }) => {
    const stub = await stubSong(page, 'fail')
    await open(page)
    await page.evaluate(() => {
      const b = document.querySelector('#fx [data-song]')!
      scrollTo(0, b.getBoundingClientRect().bottom + scrollY - innerHeight / 2)
    })
    await expect.poll(stub.count).toBe(1)
  })
})

test.describe('on the home page', () => {
  test('More ends with the Spotify block from the fixture', async ({ page }) => {
    await page.clock.setFixedTime(NOW)
    await stubSong(page, 'fail')
    await page.goto('/')
    const b = page.locator('main > section#more [data-song]')
    await expect(b).toHaveCount(1)
    await expect(b.locator('h3')).toHaveText('Fixture Song One')
    await expect(page.locator('main > section#more > *').last()).toHaveAttribute('data-song')
    await noSideways(page)
  })
})
