import { expect, test, pageWithoutJs, SPARSE } from './helpers'

const dialog = (page: import('@playwright/test').Page) => page.getByRole('dialog')

// The work pictures load lazily (the band above puts them below the first screen), and the test's
// stand-in picture is square, so the page grows when they arrive. Waits for that before measuring.
async function settlePictures(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => [...document.querySelectorAll('#work img')].every((i) => (i as HTMLImageElement).complete))
  await page.locator('#open-work-acme').scrollIntoViewIfNeeded()
}

test('opening a job changes the address and keeps the scroll where it was', async ({ page }) => {
  await page.goto('/')
  const link = page.locator('#open-work-acme')
  await page.evaluate(() => window.scrollTo(0, 120))
  await link.scrollIntoViewIfNeeded()
  await settlePictures(page)
  const before = await page.evaluate(() => window.scrollY)
  expect(before).toBeGreaterThan(50)
  await link.click()
  await expect(page).toHaveURL(/\/work\/acme$/)
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('heading', { name: 'Acme Corp' })).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(before)
})

test('Back closes it in one step, even after moving through three neighbours', async ({ page }) => {
  await page.goto('/')
  const link = page.locator('#open-work-acme')
  await page.evaluate(() => window.scrollTo(0, 120))
  await link.scrollIntoViewIfNeeded()
  await settlePictures(page)
  const before = await page.evaluate(() => window.scrollY)
  await link.click()
  await expect(page).toHaveURL(/\/work\/acme$/)
  const expected = ['globex', 'acme', 'globex']
  for (const slug of expected) {
    await dialog(page).getByRole('link', { name: /^Next/ }).click()
    await expect(page).toHaveURL(new RegExp(`/work/${slug}$`))
  }
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(dialog(page)).toHaveCount(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(before)
})

test('a shared link opens the same details; closing goes to that job in the scroll', async ({ page }) => {
  await page.goto('/work/acme')
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('heading', { name: 'Acme Corp' })).toBeVisible()
  await expect(dialog(page).getByText('Details about Acme.')).toBeVisible()
  await dialog(page).getByRole('link', { name: 'Close' }).click()
  await expect(page).toHaveURL(/\/#work-acme$/)
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.locator('#work-acme')).toBeInViewport()
  await expect(page.locator('#open-work-acme')).toBeFocused()

  await page.goto('/projects/second-project')
  await expect(dialog(page).getByRole('heading', { name: 'Second Project' })).toBeVisible()
})

test('arrow keys move between items; Escape closes; focus returns to the link that opened it', async ({ page }) => {
  await page.goto('/')
  await page.locator('#open-work-acme').click()
  await expect(page).toHaveURL(/\/work\/acme$/)
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/work\/globex$/)
  await expect(dialog(page).getByRole('heading', { name: 'Globex' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/\/work\/acme$/)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.locator('#open-work-acme')).toBeFocused()
})

test('with one job there are no neighbours and arrow keys do nothing', async ({ page }) => {
  await page.goto(`${SPARSE}/work/acme`)
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('link', { name: /^(Previous|Next)/ })).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/\/work\/acme$/)
})

test('arrow keys inside a code block or a text selection do not switch items', async ({ page }) => {
  await page.goto('/work/acme')
  await page.locator('pre').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/work\/acme$/)

  // The work panel behind (inert) has its own 'Acme Corp' heading now; this is the dialog's.
  await dialog(page).getByRole('heading', { name: 'Acme Corp' }).focus()
  await page.evaluate(() => {
    const paragraph = document.querySelector('[role="dialog"] p')!
    window.getSelection()!.selectAllChildren(paragraph)
  })
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/work\/acme$/)
})

test('the page behind cannot be reached with Tab while details are open', async ({ page }) => {
  await page.goto('/work/acme')
  await expect(page.locator('#scroll')).toHaveAttribute('inert', '')
  const insideDialog = () =>
    page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    expect(await insideDialog(), `Tab press ${i + 1}`).toBe(true)
  }
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Shift+Tab')
    expect(await insideDialog(), `Shift+Tab press ${i + 1}`).toBe(true)
  }
})

test('panels work as plain links without JavaScript', async ({ browser, baseURL }) => {
  const page = await pageWithoutJs(browser, baseURL)
  await page.goto('/')
  await page.locator('#open-work-acme').click()
  await expect(page).toHaveURL(/\/work\/acme$/)
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Acme Corp' })).toBeVisible()
  await page.getByRole('dialog').getByRole('link', { name: 'Close' }).click()
  await expect(page).toHaveURL(/\/#work-acme$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.context().close()
})

test('an unknown, renamed or unpublished address gives status 404 with a link home', async ({ page }) => {
  for (const path of ['/work/nope', '/work/old-name', '/work/draft-job', '/projects/nope', '/nope', '/a/b/c']) {
    const response = await page.goto(path)
    expect(response?.status(), path).toBe(404)
    const home = page.getByRole('link', { name: 'Back to the home page' })
    await expect(home, path).toBeVisible()
    await expect(home).toHaveAttribute('href', '/')
  }
})
