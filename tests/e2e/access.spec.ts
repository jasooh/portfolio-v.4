import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'

test('axe finds no problems on /, a job, a project and the 404 page (contrast included)', async ({ page }) => {
  for (const path of ['/', '/work/acme', '/projects/first-project', '/work/nope', '/nope']) {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    // axe ignores mix-blend-mode, so it would read the menu's white links as white on paper. On screen
    // they are drawn with difference blending (near-black on paper, white on black; look.spec checks
    // the blend), so the menu gets every rule except colour contrast.
    // The bands are decorative text (aria-hidden; WCAG 1.4.3 exempts decoration), and axe cannot read
    // them: it takes the paper behind the pinned stage for their backdrop (a false 1.17:1 for white
    // letters that are drawn on black). bands.spec runs every other rule on them.
    const page1 = await new AxeBuilder({ page }).exclude('body header').exclude('[data-band]').analyze()
    // Some pages (the 404) have no menu.
    const menu = (await page.locator('body header').count())
      ? (
          await new AxeBuilder({ page })
            .include('body header')
            .disableRules(['color-contrast'])
            .analyze()
        ).violations
      : []
    expect(
      [...page1.violations, ...menu].map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      ),
      path,
    ).toEqual([])
  }
})

test('colour contrast where axe cannot read the backdrop by itself', async ({ page }) => {
  // axe leaves text "incomplete" when the backdrop is a pseudo-element or a gradient: the details' paper
  // band under the menu (::after, the same paper colour) and the grid lines (a gradient of #cdd0d5 lines
  // on paper; text over a line has more contrast than over paper). Without those two, axe can measure
  // every word against the paper; any failure here is real.
  for (const path of ['/work/acme', '/work/globex', '/projects/first-project', '/projects/second-project', '/nope']) {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    await page.addStyleTag({
      content: '.sheet-paper::after { display: none !important } body, body * { background-image: none !important }',
    })
    const r = await new AxeBuilder({ page }).withRules(['color-contrast']).exclude('body header').analyze()
    expect(
      r.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${n.any[0]?.message}`)),
      path,
    ).toEqual([])
  }
})

/**
 * Keyboard focus is visible on every stop: Tab through the page, and for each focused element compare a
 * picture of it (and 8 px around) focused and not focused. The pixels that changed are the focus ring
 * (or the focus look); their middle contrast against what was there before must be at least 3:1
 * (WCAG 1.4.11). Reduced motion keeps the page still between the two pictures.
 */
async function focusRings(page: import('@playwright/test').Page, stops = 60) {
  const out: { name: string; changed: number; contrast: number }[] = []
  let first = ''
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press('Tab')
    const el = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null
      if (!a || a === document.body) return null
      if (!a.dataset.ring) a.dataset.ring = String(Math.random()).slice(2)
      const rects = [...a.getClientRects()]
      const b = rects.length
        ? rects.reduce(
            (u, r) => ({
              l: Math.min(u.l, r.left),
              t: Math.min(u.t, r.top),
              r: Math.max(u.r, r.right),
              b: Math.max(u.b, r.bottom),
            }),
            { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity },
          )
        : null
      return {
        id: a.dataset.ring,
        name: `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30)}"`,
        box: b && { x: Math.max(0, b.l - 8), y: Math.max(0, b.t - 8), r: Math.min(innerWidth, b.r + 8), b: Math.min(innerHeight, b.b + 8) },
      }
    })
    if (!el) continue
    if (el.id === first) break
    first ||= el.id
    if (!el.box || el.box.r - el.box.x < 2 || el.box.b - el.box.y < 2) {
      out.push({ name: `${el.name} (no box on screen)`, changed: 0, contrast: 0 })
      continue
    }
    const clip = { x: el.box.x, y: el.box.y, width: el.box.r - el.box.x, height: el.box.b - el.box.y }
    const still = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await still()
    const on = (await page.screenshot({ clip, animations: 'disabled' })).toString('base64')
    // Blur keeps Chrome's place in the Tab order, so the next Tab goes on from here.
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await still()
    const off = (await page.screenshot({ clip, animations: 'disabled' })).toString('base64')
    const m = await page.evaluate(
      async ({ on, off }) => {
        const read = async (b64: string) => {
          const img = new Image()
          img.src = `data:image/png;base64,${b64}`
          await img.decode()
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const x = c.getContext('2d')!
          x.drawImage(img, 0, 0)
          return x.getImageData(0, 0, c.width, c.height).data
        }
        const [A, B] = await Promise.all([read(on), read(off)])
        const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        const lum = (d: Uint8ClampedArray, k: number) => 0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2])
        const ratios: number[] = []
        for (let k = 0; k < A.length; k += 4) {
          if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) < 60) continue
          const l1 = lum(A, k),
            l2 = lum(B, k)
          ratios.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05))
        }
        ratios.sort((a, b) => a - b)
        return { changed: ratios.length, contrast: Math.round((ratios[ratios.length >> 1] ?? 0) * 100) / 100 }
      },
      { on, off },
    )
    out.push({ name: el.name, ...m })
  }
  return out
}

for (const path of ['/', '/work/acme', '/projects/first-project']) {
  test(`${path}: every keyboard stop shows a focus ring of at least 3:1`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    await page.waitForTimeout(500)
    const rings = await focusRings(page)
    console.log(`${test.info().project.name} ${path} rings: ${rings.map((r) => `${r.name} ${r.contrast}`).join(', ')}`)
    expect(rings.length).toBeGreaterThan(path === '/' ? 10 : 3)
    expect(rings.filter((r) => r.changed < 20 || r.contrast < 3)).toEqual([])
  })
}

test('/studio and /api are blocked in robots.txt, and /studio sends noindex', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /studio')
  expect(robots).toContain('Disallow: /api')
  const studio = await request.get('/studio')
  expect(studio.headers()['x-robots-tag']).toContain('noindex')
})

test('/resume.pdf redirects to the newest file, and gives 404 when there is none', async ({ request }) => {
  const found = await request.get('/resume.pdf', { maxRedirects: 0 })
  expect(found.status()).toBe(307)
  expect(found.headers()['location']).toBe('https://cdn.sanity.io/files/fixture/development/resume.pdf')
  expect(found.headers()['cache-control']).toContain('no-store')

  // The sparse site has no resume.
  const missing = await request.get('http://localhost:3101/resume.pdf', { maxRedirects: 0 })
  expect(missing.status()).toBe(404)
})
