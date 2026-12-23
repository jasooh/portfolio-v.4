import { expect, test, SPARSE } from './helpers'

test('shows name, work, projects, more, contact in that order', async ({ page }) => {
  await page.goto('/')
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('main > section')].map((s) => s.id),
  )
  expect(ids).toEqual(['top', 'work', 'projects', 'more', 'contact'])
  await expect(page.getByRole('heading', { level: 1, name: 'Test Person' })).toBeVisible()
  const menu = page.getByRole('navigation', { name: 'Main' })
  await expect(menu.locator('a')).toHaveText(['Work', 'Projects', 'Contact', 'Resume'])
})

test('resume is one click away from the top and the bottom of the page', async ({ page }) => {
  await page.goto('/')
  const top = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Resume' })
  await expect(top).toBeInViewport()
  await expect(top).toHaveAttribute('href', '/resume.pdf')

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const bottom = page.locator('#contact').getByRole('link', { name: 'Resume' })
  await expect(bottom).toBeInViewport()
  await expect(bottom).toHaveAttribute('href', '/resume.pdf')
})

test('hides a section and its menu link when it has no content', async ({ page }) => {
  // The sparse site has one job, no projects, nothing under "more" and no resume.
  await page.goto(`${SPARSE}/`)
  await expect(page.locator('#work')).toHaveCount(1)
  await expect(page.locator('#projects')).toHaveCount(0)
  await expect(page.locator('#more')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Projects' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Resume' })).toHaveCount(0)
  const menu = page.getByRole('navigation', { name: 'Main' })
  await expect(menu.locator('a')).toHaveText(['Work', 'Contact'])
})

test('copy email puts the address on the clipboard and says so', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  // The email is a link (mailto without JavaScript) that copies once scripts run.
  const mail = page.getByRole('link', { name: 'test@example.com Copy email' })
  await expect(mail).toHaveAttribute('data-enhanced', '')
  await mail.click()
  await expect(page.locator('main #contact [role="status"]')).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('test@example.com')
})

test('never scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/work/acme', '/projects/first-project', '/work/nope']) {
    await page.goto(path)
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(scrollWidth, `${path} is wider than the screen`).toBeLessThanOrEqual(clientWidth)
  }
})
