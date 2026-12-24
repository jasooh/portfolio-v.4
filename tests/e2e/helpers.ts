import { test as base, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { weighScript, type ScriptWeight } from './weigh'

export type { ScriptWeight }

export const SPARSE = 'http://localhost:3101'
// A fixture whose More has only the commits chart (FIXTURE_VARIANT=commits-only).
export const COMMITS_ONLY = 'http://localhost:3103'

const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//
// A 1x1 transparent picture, standing in for anything the made-up content points at.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

/** Keeps the browser on this computer: pictures become a pixel, anything else is refused. */
export async function keepLocal(context: BrowserContext): Promise<string[]> {
  const outside: string[] = []
  await context.route(
    (url) => !LOCAL.test(url.href) && !url.href.startsWith('data:'),
    (route) => {
      const url = route.request().url()
      if (route.request().resourceType() === 'image' && url.startsWith('https://cdn.sanity.io/')) {
        return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL })
      }
      outside.push(url)
      return route.abort()
    },
  )
  return outside
}

export const test = base.extend<{ outside: string[] }>({
  outside: [
    async ({ context }, use) => {
      const outside = await keepLocal(context)
      await use(outside)
      // Nothing but the stand-in pictures may leave this computer.
      expect(outside, 'requests that tried to leave this computer').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** A fresh page with JavaScript switched off. */
export async function pageWithoutJs(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
  await keepLocal(context)
  return context.newPage()
}

export type LinkContrast = {
  label: string
  /** Fully covered text pixels whose backdrop is the paper or a grid line, and their worst and middle contrast. */
  paperPixels: number
  paperMin: number
  paperMedian: number
  /** The same for text pixels over the drawing (or anything else that is not paper). */
  otherPixels: number
  otherMin: number
  otherMedian: number
}

/**
 * Measures the menu links' contrast as actually rendered (axe cannot see mix-blend-mode).
 * Three screenshots of the same still page: as is, without the menu (the backdrop), and the menu
 * in plain black on white (which pixels the letters fully cover). For every covered pixel the
 * contrast is rendered colour against backdrop colour, by the WCAG luminance formula.
 * The page must be still (use reduced motion) so the three renders line up.
 */
export async function menuContrast(page: Page): Promise<LinkContrast[]> {
  const shot = async (css: string) => {
    const tag = css ? await page.addStyleTag({ content: css }) : null
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    )
    const png = (await page.screenshot({ scale: 'css', animations: 'disabled' })).toString('base64')
    await tag?.evaluate((el) => (el as Element).remove())
    return png
  }
  const real = await shot('')
  const backdrop = await shot('body header { visibility: hidden !important }')
  const mask = await shot(
    'body * { visibility: hidden !important } body { background: #fff !important } body header, body header * { visibility: visible !important; color: #000 !important; mix-blend-mode: normal !important }',
  )
  return page.evaluate(
    async ({ real, backdrop, mask }) => {
      const read = async (b64: string) => {
        const img = new Image()
        img.src = `data:image/png;base64,${b64}`
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const x = c.getContext('2d')!
        x.drawImage(img, 0, 0)
        return { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width }
      }
      const [R, B, M] = await Promise.all([read(real), read(backdrop), read(mask)])
      const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const lum = (d: Uint8ClampedArray, k: number) =>
        0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2])
      const near = (d: Uint8ClampedArray, k: number, [r, g, b]: number[]) =>
        Math.abs(d[k] - r) < 14 && Math.abs(d[k + 1] - g) < 14 && Math.abs(d[k + 2] - b) < 14
      const stats = (xs: number[]) => {
        const s = [...xs].sort((a, b) => a - b)
        return { n: s.length, min: s[0] ?? 0, median: s[s.length >> 1] ?? 0 }
      }
      const round = (v: number) => Math.round(v * 100) / 100
      // Links hidden at this size (Contact on phones) have no boxes.
      const links = [...document.querySelectorAll<HTMLElement>('body header a')]
      return links
        .filter((a) => a.getClientRects().length > 0)
        .map((a) => {
          const box = a.getBoundingClientRect()
          const paper: number[] = [],
            other: number[] = []
          for (let y = Math.max(0, Math.floor(box.top)); y < Math.ceil(box.bottom); y++)
            for (let x = Math.max(0, Math.floor(box.left)); x < Math.ceil(box.right); x++) {
              const k = (y * R.w + x) * 4
              // Only pixels the letters cover fully (no anti-aliased edges).
              if (lum(M.data, k) > 0.02) continue
              const l1 = lum(R.data, k),
                l2 = lum(B.data, k)
              const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
              const isPaper = near(B.data, k, [236, 237, 239]) || near(B.data, k, [205, 208, 213])
              ;(isPaper ? paper : other).push(ratio)
            }
          const p = stats(paper),
            o = stats(other)
          return {
            label: a.textContent ?? '',
            paperPixels: p.n,
            paperMin: round(p.min),
            paperMedian: round(p.median),
            otherPixels: o.n,
            otherMin: round(o.min),
            otherMedian: round(o.median),
          }
        })
    },
    { real, backdrop, mask },
  )
}

/**
 * The JavaScript a page really downloads, as the budget counts it: every response of type "script"
 * while `path` loads and for `ms` after (lazy chunks asked for on idle within that time count too),
 * each body compressed here with gzip level 9 (and brotli, for information: Vercel serves brotli,
 * which is smaller). Scripts the browser never fetches are not counted: Next's `noModule` polyfills
 * (about 39 KB gzip) are skipped by every browser that runs modules. Chunks that wait for a click,
 * a scroll or a mouse (the lens, the tattoo) are not asked for in this time, so they are left out.
 * A script whose body cannot be read counts at its transferred size; if that is unknown too, this
 * throws with the script's address (weighScript), so the total is never quietly too low.
 */
export async function firstLoadScripts(page: Page, path: string, ms = 5000): Promise<ScriptWeight[]> {
  const pending: Promise<ScriptWeight>[] = []
  page.on('response', (r) => {
    if (r.request().resourceType() !== 'script') return
    pending.push(
      (async () => {
        const body = await r.body().catch(() => null)
        const transferred = body ? null : await r.request().sizes().then((x) => x.responseBodySize).catch(() => null)
        return weighScript(r.url(), body, transferred)
      })(),
    )
  })
  await page.goto(path)
  await page.waitForTimeout(ms)
  return Promise.all(pending)
}

/** Starts counting layout shift before the page's first script (call before goto). Shifts right after a click or key are left out, as in the field. */
export async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    type Shift = { value: number; hadRecentInput: boolean; sources: { node?: Node | null }[] }
    const w = window as unknown as { cls: number; shifts: string[] }
    w.cls = 0
    w.shifts = []
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as Shift[]) {
        if (e.hadRecentInput) continue
        w.cls += e.value
        for (const s of e.sources) {
          const n = s.node
          const el = n && (n.nodeType === 3 ? n.parentElement : (n as Element))
          w.shifts.push(el ? `${el.tagName.toLowerCase()}.${el.className}` : String(n))
        }
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
}

/** The layout shift counted since watchShifts, and the first few elements that moved. */
export const shiftTotal = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { cls: number; shifts: string[] }
    return { cls: w.cls, sources: [...new Set(w.shifts)].slice(0, 6) }
  })
