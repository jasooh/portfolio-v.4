import { test as base, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

export const SPARSE = 'http://localhost:3101'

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
