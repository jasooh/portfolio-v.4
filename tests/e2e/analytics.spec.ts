import { expect, test } from './helpers'

// Visitor counts (plan 3, Task 7; src/sections/Analytics.tsx). The Vercel Web Analytics script runs
// only on the production deployment (VERCEL_ENV=production), never in a fixture build like this one,
// never on the Studio and never on the test-only /__* pages (they answer 404 outside fixture builds,
// and the script's beforeSend drops their page views too; tests/unit/analytics.test.ts checks both).
// Here: none of it reaches the browser of a fixture build, and no page sets a cookie.

const INSIGHTS = '/_vercel/insights'
const PAGES = [
  '/',
  '/work/acme',
  '/projects/first-project',
  '/__panels',
  '/__triggers',
  '/__projects',
  '/__details',
  '/__more',
  '/__contact',
  '/no-such-page',
]

for (const path of PAGES) {
  test(`${path}: no visitor-count script and no cookie after load`, async ({ page, context }) => {
    const asked: string[] = []
    page.on('request', (r) => {
      if (r.url().includes(INSIGHTS)) asked.push(r.url())
    })
    const res = await page.goto(path)
    expect(res!.status()).toBe(path === '/no-such-page' ? 404 : 200)
    await page.waitForLoadState('load')
    // afterInteractive scripts are added just after hydration; give them time to show up.
    await page.waitForTimeout(1500)
    const html = await page.content()
    expect(html).not.toContain(INSIGHTS)
    expect(html).not.toContain('window.vaq')
    expect(await page.evaluate(() => 'va' in window || 'vaq' in window)).toBe(false)
    expect(asked).toEqual([])
    expect(await context.cookies()).toEqual([])
  })
}

test('/studio: no visitor-count script in its page', async ({ request }) => {
  const studio = await request.get('/studio')
  expect(studio.status()).toBe(200)
  const html = await studio.text()
  expect(html).not.toContain(INSIGHTS)
  expect(html).not.toContain('window.vaq')
  expect(studio.headers()['set-cookie']).toBeUndefined()
})
