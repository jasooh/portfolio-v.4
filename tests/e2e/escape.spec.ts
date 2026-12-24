import { expect, test } from './helpers'

// Escape must close the details from any point after they appear, even on a slow machine (the CPU
// slowed 6 times): during the opening, right after a neighbour move, and with a move still on its way.
// A second Escape while closing does nothing (no second step back). Before the fix the keys were heard
// only after paint, and an Escape during a pending move was lost with the sheet it reached (CI flake of
// details.spec 'arrow keys move between items'; 33 of 40 runs failed here at 6x).
test.describe('Escape always closes the details', () => {
  test.beforeEach(async ({ page }) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  })

  test('right after a neighbour move (the plan-1 sequence, slowed down)', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(/\/work\/globex$/)
    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(/\/work\/acme$/)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('arrow, arrow, Escape without waiting', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  // Not tested here: Escape after a move that never arrives (its data request hangs). That Escape is
  // lost today (Details.tsx keeps it for the sheet that would arrive; nothing arrives), so a second
  // Escape is needed after 3 s. Found in plan 3 Task 9; left for Justin to decide (see docs/HANDOFF.md).

  // An arrow pressed after Escape, while the move is still on its way, does not undo the close.
  test('Escape, then an arrow the other way before the move arrives', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(1000)
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('Escape, then the same arrow again before the move arrives', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page).toHaveURL(/\/work\/acme$/)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(1000)
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('during the opening; a second Escape while closing does nothing more', async ({ page }) => {
    await page.goto('/')
    await page.locator('#open-work-acme').click()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/, { timeout: 10_000 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(1000)
    await expect(page).toHaveURL(/\/$/)
  })
})
