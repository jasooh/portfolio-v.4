import { expect, test } from './helpers'

// "Content on a mid-range phone in under 2.5 s" (the architecture plan's speed target), measured as
// Largest Contentful Paint on a first visit (fresh context: no sessionStorage, so the name's entrance
// plays and .intro hides the name until NameEnhancer has run or the 1.5 s hold in shapes.css ends).
//
// A mid-range phone, emulated over CDP: the CPU 4 times slower and slow 4G (1.6 Mbit/s down,
// 750 kbit/s up, 150 ms latency). The server is the production fixture build on this computer, so the
// latency and bandwidth emulation is what makes the number mean something.
//
// Measured on 23 December 2026 (Apple silicon laptop, phone project, 5 runs each, two sets of 5):
// LCP min 1604 ms, median 1614 ms, max 1628 ms; the LCP element is the name's second line, which
// became visible 4 to 10 ms before LCP, as NameEnhancer removed .intro (about 1.6 s: hydration on the
// throttled CPU), just after the 1.5 s CSS hold would have ended anyway. The spread is small (about
// 25 ms) because the hold and hydration bound it; without the emulation LCP is about 76 ms. A slower
// machine (CI) adds to the CPU part, hence the 2.5 s limit rather than one near the measurement.
const LCP_LIMIT = 2500

test('the home page shows its largest content within 2.5 s on an emulated mid-range phone (first visit)', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'phone', 'a phone measurement')
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  })
  await page.addInitScript(() => {
    const w = window as unknown as { lcp: { t: number; el: string }[]; nameShown: number; introGone: number }
    w.lcp = []
    w.nameShown = -1
    w.introGone = -1
    // When NameEnhancer (after hydration) removes .intro from <html>.
    let hadIntro = false
    new MutationObserver((_, o) => {
      const on = document.documentElement?.classList.contains('intro')
      if (on) hadIntro = true
      if (on || !hadIntro) return
      w.introGone = performance.now()
      o.disconnect()
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ['class'] })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { startTime: number; element: Element | null }[]) {
        const el = e.element
        w.lcp.push({ t: e.startTime, el: el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${el.className}` : '?' })
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    // When the name's first line is first visible (the .intro hold over, or NameEnhancer has run).
    const look = () => {
      const span = document.querySelector('#top h1 > span')
      if (span && getComputedStyle(span).visibility === 'visible') w.nameShown = performance.now()
      else requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await page.goto('/', { waitUntil: 'load' })
  // LCP can still change until the page settles; nothing on it grows after the entrance.
  await page.waitForTimeout(4000)
  const { lcp, nameShown, introGone, firstVisit } = await page.evaluate(() => {
    const w = window as unknown as { lcp: { t: number; el: string }[]; nameShown: number; introGone: number }
    return { lcp: w.lcp, nameShown: w.nameShown, introGone: w.introGone, firstVisit: sessionStorage.getItem('hero-seen') === '1' }
  })
  const last = lcp.at(-1)
  console.log(
    `LCP ${last ? Math.round(last.t) : '?'} ms on ${last?.el}; name visible at ${Math.round(nameShown)} ms; .intro removed at ${Math.round(introGone)} ms; entries ${lcp.map((e) => `${Math.round(e.t)} ${e.el}`).join(', ')}`,
  )
  expect(firstVisit, 'the entrance played (it marks the visit as seen when it ends)').toBe(true)
  expect(last, 'an LCP entry was recorded').toBeTruthy()
  expect(nameShown).toBeGreaterThan(0)
  expect(last!.t).toBeLessThan(LCP_LIMIT)
})
