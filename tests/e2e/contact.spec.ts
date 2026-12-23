import type { Page } from '@playwright/test'
import { expect, pageWithoutJs, SPARSE, test } from './helpers'

// The Contact section (src/sections/Contact.tsx, CopyEmail.tsx, ContactInk.tsx, ContactTattoo.ts).
// The full fixture has an email (test@example.com), GitHub, LinkedIn and a resume, but no webring.
// The test-only page /__contact renders the same section with made-up data (default: every link,
// email hello@example.com): ?email=long|none, &github=0, &linkedin=0, &webring=0, &resume=0.

const phone = () => test.info().project.name === 'phone'
const EMAIL = 'test@example.com'
const FX_EMAIL = 'hello@example.com'
const LONG_EMAIL = `${'averyveryverylonglocalpart'.repeat(3).slice(0, 60)}@example.com`

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})

async function open(page: Page, query = '') {
  const res = await page.goto(`/__contact?${query}`)
  expect(res?.status()).toBe(200)
  return page.locator('#fx #contact')
}

async function noSideways(page: Page) {
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ])
  expect(sw, 'wider than the screen').toBeLessThanOrEqual(cw)
}

const mail = (page: Page, root = 'main') => page.locator(`${root} #contact [data-mail]`)
const label = (page: Page, root = 'main') => page.locator(`${root} #contact [data-label]`)
const status = (page: Page, root = 'main') => page.locator(`${root} #contact [role="status"]`)

/** Scrolls the contact section into view and waits until it is enhanced. */
async function toContact(page: Page) {
  await page.goto('/')
  await page.locator('main #contact').scrollIntoViewIfNeeded()
  await expect(mail(page)).toHaveAttribute('data-enhanced', '')
}

test.describe('on the home page', () => {
  test('is the last section, after its band: the heading, the email, then the links in order', async ({
    page,
  }) => {
    await page.goto('/')
    const s = page.locator('main > section#contact')
    await expect(s).toHaveCount(1)
    await expect(s).toHaveAttribute('aria-labelledby', 'contact-heading')
    await expect(s.getByRole('heading', { level: 2 })).toHaveText("Let's build something.")
    const isLast = await s.evaluate((el) => el.parentElement!.lastElementChild === el)
    expect(isLast).toBe(true)
    const before = await s.evaluate((el) => {
      const band = el.previousElementSibling
      return band?.hasAttribute('data-band') ? band.querySelector('.band-main span')?.textContent : null
    })
    expect(before).toBe('Contact')
    await expect(mail(page)).toHaveAttribute('href', `mailto:${EMAIL}`)
    await expect(s.locator('[data-links] a')).toHaveText(['GitHub', 'LinkedIn', 'Resume'])
    await expect(s.getByRole('link', { name: 'Resume' })).toHaveAttribute('href', '/resume.pdf')
    await expect(s.getByRole('link', { name: 'SE Webring' })).toHaveCount(0)
  })

  test('the menu link /#contact lands at the section', async ({ page }) => {
    await page.goto('/#contact')
    await expect
      .poll(() =>
        page.evaluate(() => {
          const r = document.querySelector('main #contact')!.getBoundingClientRect()
          // The section fills the screen and ends the page, so it lands with its top at the top.
          return Math.abs(r.top)
        }),
      )
      .toBeLessThan(4)
  })

  test('ends the page tidily: no gap under it, no sideways scroll', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    const gap = await page.evaluate(() => {
      const r = document.querySelector('main #contact')!.getBoundingClientRect()
      return Math.round(document.documentElement.clientHeight - r.bottom)
    })
    expect(Math.abs(gap)).toBeLessThanOrEqual(1)
    await noSideways(page)
  })

  test('looks like the mockup: a full screen on the grid, the big heading, a black slanted email button', async ({
    page,
  }) => {
    await page.goto('/')
    const s = page.locator('main #contact')
    const look = await s.evaluate((el) => {
      const c = getComputedStyle(el)
      const h = getComputedStyle(el.querySelector('h2')!)
      const a = el.querySelector<HTMLElement>('[data-mail]')!
      const inner = a.querySelector<HTMLElement>('[data-mail-in]')!
      return {
        height: el.getBoundingClientRect().height,
        screen: innerHeight,
        image: c.backgroundImage,
        bg: c.backgroundColor,
        hSize: parseFloat(h.fontSize),
        hMax: parseFloat(h.maxWidth),
        // 8ch: eight widths of "0" in the heading's font.
        eightCh: (() => {
          const z = document.createElement('span')
          z.textContent = '0'
          z.style.cssText = 'position:absolute;visibility:hidden;letter-spacing:0'
          el.querySelector('h2')!.append(z)
          const w = z.getBoundingClientRect().width * 8
          z.remove()
          return w
        })(),
        hTransform: h.textTransform,
        aBg: getComputedStyle(a).backgroundColor,
        aColor: getComputedStyle(a).color,
        aTransform: getComputedStyle(a).transform,
        innerTransform: getComputedStyle(inner).transform,
        underline: getComputedStyle(a).textDecorationLine,
        linkUnderline: [...el.querySelectorAll('[data-links] a')].map((l) => getComputedStyle(l).textDecorationLine),
      }
    })
    expect(look.height).toBeGreaterThanOrEqual(look.screen - 1)
    expect(look.image).toContain('linear-gradient')
    expect(look.bg).toBe('rgb(236, 237, 239)')
    expect(look.hSize).toBeGreaterThanOrEqual(76)
    expect(Math.abs(look.hMax - look.eightCh)).toBeLessThan(1)
    expect(look.hTransform).toBe('uppercase')
    expect(look.aBg).toBe('rgb(0, 0, 0)')
    expect(look.aColor).toBe('rgb(255, 255, 255)')
    // skewX(-11deg) on the button, skewX(11deg) on its words: matrix(1, 0, c, 1, 0, 0) with c = ∓tan 11°.
    const c = (m: string) => Number(m.match(/matrix\(([^)]+)\)/)![1].split(',')[2])
    expect(c(look.aTransform)).toBeCloseTo(-Math.tan((11 * Math.PI) / 180), 3)
    expect(c(look.innerTransform)).toBeCloseTo(Math.tan((11 * Math.PI) / 180), 3)
    expect(look.underline).toBe('none')
    expect(look.linkUnderline.every((u) => u === 'underline')).toBe(true)
  })

  test('the button turns red on hover and on keyboard focus, with the focus ring still showing', async ({
    page,
  }) => {
    await toContact(page)
    const red = () =>
      mail(page).evaluate((a) => {
        const b = getComputedStyle(a, '::before')
        return { bg: b.backgroundColor, opacity: Number(b.opacity) }
      })
    expect((await red()).opacity).toBe(0)
    if (!phone()) {
      await mail(page).hover()
      await expect.poll(async () => (await red()).opacity).toBe(1)
      expect((await red()).bg).toBe('rgb(200, 16, 46)')
      await page.mouse.move(0, 0)
      await expect.poll(async () => (await red()).opacity).toBe(0)
    }
    // Keyboard: Tab from the heading reaches the button.
    await page.locator('main #contact h2').evaluate((h) => {
      h.setAttribute('tabindex', '-1')
      h.focus()
    })
    await page.keyboard.press('Tab')
    await expect(mail(page)).toBeFocused()
    await expect.poll(async () => (await red()).opacity).toBe(1)
    const ring = await mail(page).evaluate((a) => {
      const c = getComputedStyle(a)
      return { style: c.outlineStyle, width: c.outlineWidth, color: c.outlineColor, offset: c.outlineOffset }
    })
    expect(ring).toEqual({ style: 'solid', width: '3px', color: 'rgb(200, 16, 46)', offset: '3px' })
  })

  test('keyboard order: email, GitHub, LinkedIn, Resume', async ({ page }) => {
    await toContact(page)
    await page.locator('main #contact h2').evaluate((h) => {
      h.setAttribute('tabindex', '-1')
      h.focus()
    })
    const order: string[] = []
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab')
      order.push(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.mail !== undefined ? 'email' : document.activeElement!.textContent!.trim()))
    }
    expect(order).toEqual(['email', 'GitHub', 'LinkedIn', 'Resume'])
  })

  test('the email is real, selectable text', async ({ page }) => {
    await page.goto('/')
    const t = await page.locator('main #contact [data-email]').evaluate((b) => ({
      text: b.textContent,
      node: b.firstChild?.nodeType,
      select: getComputedStyle(b).userSelect,
      images: b.closest('[data-mail]')!.querySelectorAll('img, svg, canvas').length,
    }))
    expect(t).toEqual({ text: EMAIL, node: 3, select: expect.not.stringMatching(/none/), images: 0 })
  })

  test('clicking copies the email, says "Copied" politely, then goes back to "Copy email"', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await toContact(page)
    await expect(status(page)).toHaveAttribute('aria-live', 'polite')
    await expect(status(page)).toHaveText('')
    await expect(label(page)).toHaveText('Copy email')
    // The link names its purpose: the address and what it does.
    await expect(page.getByRole('link', { name: `${EMAIL} Copy email` })).toHaveCount(1)
    const box = await mail(page).boundingBox()
    await mail(page).click()
    await expect(status(page)).toHaveText('Copied')
    await expect(label(page)).toHaveText('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL)
    // The page did not try to open the mail app, and the label change moved nothing.
    expect(page.url()).not.toContain('mailto')
    expect(await mail(page).boundingBox()).toEqual(box)
    await expect(label(page)).toHaveText('Copy email', { timeout: 3000 })
    await expect(status(page)).toHaveText('')
  })

  test('a second click restarts the 2 second timer instead of stacking', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await toContact(page)
    await mail(page).click()
    await expect(label(page)).toHaveText('Copied')
    await page.waitForTimeout(1200)
    await mail(page).click()
    // 2.4 s after the first click, 1.2 s after the second: still "Copied".
    await page.waitForTimeout(1200)
    await expect(label(page)).toHaveText('Copied')
    await expect(label(page)).toHaveText('Copy email', { timeout: 2000 })
  })

  test('Enter and Space both copy', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    for (const key of ['Enter', 'Space']) {
      await toContact(page)
      await page.evaluate(() => navigator.clipboard.writeText('nothing'))
      await mail(page).focus()
      const y = await page.evaluate(() => scrollY)
      await page.keyboard.press(key)
      await expect(label(page), key).toHaveText('Copied')
      expect(await page.evaluate(() => navigator.clipboard.readText()), key).toBe(EMAIL)
      // Space on the page would scroll it; on the button it only copies.
      expect(await page.evaluate(() => scrollY), key).toBe(y)
      expect(page.url()).not.toContain('mailto')
    }
  })

  test('without a clipboard it selects the address and says how to copy it', async ({ page }) => {
    await page.addInitScript(() => {
      delete (Navigator.prototype as { clipboard?: unknown }).clipboard
    })
    await toContact(page)
    expect(await page.evaluate(() => 'clipboard' in navigator)).toBe(false)
    await mail(page).click()
    await expect(label(page)).toHaveText('Press Ctrl or Cmd+C')
    await expect(status(page)).toHaveText('Press Ctrl or Cmd+C')
    expect(await page.evaluate(() => getSelection()!.toString())).toBe(EMAIL)
    expect(page.url()).not.toContain('mailto')
    // Keyboard too.
    await page.evaluate(() => getSelection()!.removeAllRanges())
    await mail(page).focus()
    await page.keyboard.press('Space')
    expect(await page.evaluate(() => getSelection()!.toString())).toBe(EMAIL)
    // The hint stays up longer than "Copied" does (2 s): still there after 4 s, gone by 6 s.
    await page.waitForTimeout(4000)
    await expect(label(page)).toHaveText('Press Ctrl or Cmd+C')
    await expect(label(page)).toHaveText('Copy email', { timeout: 2500 })
  })

  test('Shift+Space does not copy (only a plain Space does)', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await toContact(page)
    await page.evaluate(() => navigator.clipboard.writeText('nothing'))
    await mail(page).focus()
    await page.keyboard.press('Shift+Space')
    await page.waitForTimeout(300)
    await expect(label(page)).toHaveText('Copy email')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('nothing')
  })

  test('with reduced motion the red comes at once (no fade)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await toContact(page)
    const fade = await mail(page).evaluate((a) => getComputedStyle(a, '::before').transitionDuration)
    expect(fade).toBe('0s')
  })

  test('when the browser refuses to copy it selects the address too', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'clipboard', {
        configurable: true,
        get: () => ({ writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) }),
      })
    })
    await toContact(page)
    await mail(page).click()
    await expect(status(page)).toHaveText('Press Ctrl or Cmd+C')
    expect(await page.evaluate(() => getSelection()!.toString())).toBe(EMAIL)
  })

  test('without JavaScript the email is a mailto link that says what it does', async ({ browser, baseURL }) => {
    const page = await pageWithoutJs(browser, baseURL)
    await page.setViewportSize(test.info().project.use.viewport!)
    await page.goto('/')
    const a = page.locator('main #contact [data-mail]')
    await expect(a).toHaveAttribute('href', `mailto:${EMAIL}`)
    await expect(a.locator('[data-email]')).toHaveText(EMAIL)
    await expect(a.getByText('Send email', { exact: true })).toBeVisible()
    await expect(a.locator('[data-label]')).toBeHidden()
    await expect(page.locator('main #contact [data-links] a')).toHaveText(['GitHub', 'LinkedIn', 'Resume'])
    await page.context().close()
  })

  test('the sparse site still shows contact (email, GitHub, LinkedIn), without Resume', async ({ page }) => {
    await page.goto(`${SPARSE}/`)
    const s = page.locator('main #contact')
    await expect(s.locator('[data-mail]')).toHaveCount(1)
    await expect(s.locator('[data-links] a')).toHaveText(['GitHub', 'LinkedIn'])
  })
})

test.describe('the background drawing', () => {
  test('draws only on desktop, only while the section is on screen, and stops behind details', async ({
    page,
  }) => {
    await page.goto('/')
    const ink = page.locator('main #contact [data-ink]')
    await expect(ink).toHaveAttribute('aria-hidden', 'true')
    expect(await ink.evaluate((c) => getComputedStyle(c).pointerEvents)).toBe('none')
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    if (phone()) {
      await page.waitForTimeout(1500)
      expect(await ink.getAttribute('data-live')).not.toBe('1')
      return
    }
    await expect(ink).toHaveAttribute('data-live', '1', { timeout: 10_000 })
    const drawn = () =>
      ink.evaluate((c: HTMLCanvasElement) => {
        const all = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let lit = 0
        for (let k = 3; k < all.length; k += 4) if (all[k]) lit++
        return { lit, dpr: c.width / c.getBoundingClientRect().width }
      })
    // The first frame comes one animation frame after the loop starts.
    await expect.poll(async () => (await drawn()).lit).toBeGreaterThan(300)
    expect((await drawn()).dpr).toBeLessThanOrEqual(2)
    // Off screen: stops.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect(ink).toHaveAttribute('data-live', '0')
    // Behind details (the page is inert): stops, and starts again when they close.
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    await expect(ink).toHaveAttribute('data-live', '1')
    await page.evaluate(() => document.getElementById('scroll')!.setAttribute('inert', ''))
    await expect(ink).toHaveAttribute('data-live', '0')
    await page.evaluate(() => document.getElementById('scroll')!.removeAttribute('inert'))
    await expect(ink).toHaveAttribute('data-live', '1')
  })

  test('its code is not part of the first JavaScript', async ({ page }) => {
    test.skip(phone(), 'the drawing never loads on phones')
    // The first scripts are the ones the server's page links (read from the HTML, so no race with late chunks).
    const html = await (await page.request.get('/')).text()
    const first = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1])
    expect(first.length).toBeGreaterThan(0)
    const body = async (u: string) => (await page.request.get(u)).text()
    // The drawing's heaviest colour is only in its own chunk.
    for (const u of first) expect(await body(u), u).not.toContain('#747a83')
    await page.goto('/')
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    await expect(page.locator('main #contact [data-ink]')).toHaveAttribute('data-live', '1', { timeout: 10_000 })
    const all = await page.evaluate(() =>
      performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.endsWith('.js')),
    )
    const later = all.filter((u) => !first.some((f) => u.endsWith(f)))
    const bodies = await Promise.all(later.map(body))
    expect(bodies.some((b) => b.includes('#747a83'))).toBe(true)
  })

  test('adds no scroll listener and no observer of its own', async ({ page }) => {
    test.skip(phone(), 'the drawing never loads on phones')
    await page.addInitScript(`
      window.__scroll = 0; window.__watchers = 0;
      const IO = window.IntersectionObserver;
      window.IntersectionObserver = class extends IO {
        observe(el) {
          if (el.matches && el.matches('#contact')) window.__watchers++;
          return super.observe(el)
        }
      };
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...r) {
        if (type === 'scroll' && this === window) window.__scroll++;
        return add.call(this, type, ...r);
      };
    `)
    await page.goto('/')
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    await expect(page.locator('main #contact [data-ink]')).toHaveAttribute('data-live', '1', { timeout: 10_000 })
    const r = await page.evaluate(() => {
      const w = window as unknown as { __scroll: number; __watchers: number }
      return { scroll: w.__scroll, watchers: w.__watchers }
    })
    // One scroll listener on the page (Triggers), and the section is watched once (by Triggers).
    expect(r).toEqual({ scroll: 1, watchers: 1 })
  })

  test('with reduced motion there is no drawing', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.locator('main #contact').scrollIntoViewIfNeeded()
    await page.waitForTimeout(2500)
    expect(await page.locator('main #contact [data-ink]').getAttribute('data-live')).not.toBe('1')
  })
})

test.describe('with made-up data (/__contact)', () => {
  test('each missing link hides only itself', async ({ page }) => {
    const all = ['GitHub', 'LinkedIn', 'Resume', 'SE Webring']
    let s = await open(page)
    await expect(s.locator('[data-links] a')).toHaveText(all)
    await expect(s.getByRole('link', { name: 'SE Webring' })).toHaveAttribute('href', 'https://se-webring.example/')
    for (const [q, name] of [
      ['github=0', 'GitHub'],
      ['linkedin=0', 'LinkedIn'],
      ['resume=0', 'Resume'],
      ['webring=0', 'SE Webring'],
    ]) {
      s = await open(page, q)
      await expect(s.locator('[data-links] a'), q).toHaveText(all.filter((n) => n !== name))
      await expect(s.locator('[data-mail]'), q).toHaveCount(1)
    }
  })

  test('with no email there is no button and no empty box; a lone link still looks placed', async ({ page }) => {
    const s = await open(page, 'email=none&github=0&linkedin=0&resume=0')
    await expect(s.locator('[data-mail]')).toHaveCount(0)
    await expect(s.locator('[data-mail-box]')).toHaveCount(0)
    await expect(s.locator('[role="status"]')).toHaveCount(0)
    await expect(s.locator('[data-links] a')).toHaveText(['SE Webring'])
    // The link sits just under the heading, as in the full layout.
    const gap = await s.evaluate((el) => {
      const h = el.querySelector('h2')!.getBoundingClientRect()
      const l = el.querySelector('[data-links]')!.getBoundingClientRect()
      return l.top - h.bottom
    })
    expect(gap).toBeGreaterThan(10)
    expect(gap).toBeLessThan(80)
  })

  test('a lone email has no empty link list', async ({ page }) => {
    const s = await open(page, 'github=0&linkedin=0&resume=0&webring=0')
    await expect(s.locator('[data-mail]')).toHaveCount(1)
    await expect(s.locator('[data-links]')).toHaveCount(0)
  })

  test('a very long email wraps inside the button without sideways scroll', async ({ page }) => {
    const s = await open(page, 'email=long')
    await expect(s.locator('[data-email]')).toHaveText(LONG_EMAIL)
    const fit = await s.evaluate((el) => {
      const a = el.querySelector('[data-mail]')!.getBoundingClientRect()
      const b = el.querySelector('[data-email]')!.getBoundingClientRect()
      return { aLeft: a.left, aRight: a.right, bLeft: b.left, bRight: b.right, screen: document.documentElement.clientWidth }
    })
    expect(fit.aLeft).toBeGreaterThanOrEqual(0)
    expect(fit.aRight).toBeLessThanOrEqual(fit.screen)
    expect(fit.bLeft).toBeGreaterThanOrEqual(fit.aLeft)
    expect(fit.bRight).toBeLessThanOrEqual(fit.aRight)
    await noSideways(page)
  })

  test('the fixture page copies its own address', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await open(page)
    await mail(page, '#fx').click()
    await expect(label(page, '#fx')).toHaveText('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(FX_EMAIL)
  })
})
