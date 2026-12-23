import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'

test('axe finds no problems on /, a job, a project and the 404 page', async ({ page }) => {
  for (const path of ['/', '/work/acme', '/projects/first-project', '/work/nope', '/nope']) {
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeVisible()
    // axe ignores mix-blend-mode, so it would read the menu's white links as white on paper. On screen
    // they are drawn with difference blending (near-black on paper, white on black; look.spec checks
    // the blend), so the menu gets every rule except colour contrast.
    // The bands are decorative text (aria-hidden); bands.spec runs every rule but contrast on them.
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
