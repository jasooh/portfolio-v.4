import type { Page } from '@playwright/test'
import { expect, test } from './helpers'

// A short name can be 14 characters ("Black Magic II", Justin's decision, 27 Dec 2026). The short name
// is drawn in two places only: the side words of the closed work panels (Work.tsx) and the previous and
// next controls of the details sheet (Details.tsx, for jobs and projects). The project slides, the
// menu and the tattoo drawings never use it. Both are measured here with 14 characters, at both sizes.

const NAME = 'Black Magic II'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('work panels: the 14-character short name is whole, uncut and inside its panel', async ({ page }) => {
  for (const n of [5, 11]) {
    await page.goto(`/__panels?n=${n}&bm=1`)
    await expect(page.locator('#fx [data-work]')).toHaveAttribute('data-enhanced', '')
    await page.evaluate(() => {
      const s = document.querySelector('#fx [data-work]')!.getBoundingClientRect()
      window.scrollTo({ top: s.top + scrollY, behavior: 'instant' })
    })
    await page.waitForTimeout(250)
    const words = await page.locator('#fx [data-job]').evaluateAll((items) =>
      items.map((li) => {
        const side = li.querySelector<HTMLElement>('.work-side')!
        const box = li.querySelector('[data-hit]')!.getBoundingClientRect()
        const r = side.getBoundingClientRect()
        const cs = getComputedStyle(side)
        return {
          id: li.id,
          text: side.textContent,
          shown: cs.visibility === 'visible' && !li.hasAttribute('data-on') && r.width > 2,
          cut: side.scrollWidth > side.clientWidth + 1 || side.scrollHeight > side.clientHeight + 1,
          inside: r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1,
        }
      }),
    )
    const shown = words.filter((w) => w.shown)
    expect(shown.length, `n=${n}`).toBeGreaterThan(0)
    for (const w of shown) {
      expect(w.text, w.id).toBe(NAME)
      expect(w.cut, `${w.id} is cut (n=${n})`).toBe(false)
      expect(w.inside, `${w.id} leaves its panel (n=${n})`).toBe(true)
    }
    expect(await sideways(page), `n=${n} scrolls sideways`).toBeLessThanOrEqual(0)
  }
})

for (const kind of ['work', 'project']) {
  test(`details bar (${kind}): both neighbours show "${NAME}" whole, inside their control`, async ({ page }) => {
    await page.goto(`/__details?kind=${kind}&neighbours=3&bm=1`)
    const d = page.getByRole('dialog')
    for (const rel of ['Previous', 'Next']) {
      const link = d.getByRole('link', { name: new RegExp(`^${rel}`) })
      await expect(link).toHaveAccessibleName(`${rel}: ${NAME}`)
      const fit = await link.locator('b').evaluate((b) => {
        const r = b.getBoundingClientRect()
        const p = b.closest('a')!.getBoundingClientRect()
        return {
          inside: r.left >= p.left - 1 && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1,
          cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1,
          onScreen: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
        }
      })
      expect(fit.inside, `${rel} text leaves its control`).toBe(true)
      expect(fit.cut, `${rel} text is cut`).toBe(false)
      expect(fit.onScreen, `${rel} text is off screen`).toBe(true)
    }
    expect(await sideways(page), 'page scrolls sideways').toBeLessThanOrEqual(0)
    expect(
      await page.evaluate(() => {
        const b = document.querySelector<HTMLElement>('[data-sheet-page]')!
        return b.scrollWidth - b.clientWidth
      }),
      'sheet scrolls sideways',
    ).toBeLessThanOrEqual(0)
  })
}
