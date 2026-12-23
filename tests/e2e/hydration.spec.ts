import { expect, test } from './helpers'

// Runs only in the dev-hydration project (playwright.config.ts): `next dev`, where React reports
// hydration mismatches in words. A production build only logs a minified error number.
test('a first visit hydrates with no mismatch and no React errors', async ({ page }) => {
  const bad: string[] = []
  page.on('console', (m) => {
    const text = m.text()
    if (/hydrat|didn'?t match|did not match/i.test(text) || m.type() === 'error') bad.push(text)
  })
  page.on('pageerror', (e) => bad.push(e.message))
  // A fresh context: the head script adds both .js and .intro to <html> before React hydrates.
  await page.goto('/', { timeout: 120_000 })
  await expect(page.locator('html')).toHaveClass(/\bjs\b/)
  await expect(page.locator('#top h1')).toBeVisible()
  // Give React time to hydrate and report.
  await page.waitForTimeout(3000)
  expect(bad).toEqual([])
})
