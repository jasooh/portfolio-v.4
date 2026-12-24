import type { APIRequestContext, Page } from '@playwright/test'
import { COMMITS_ONLY, expect, test } from './helpers'

// Link previews, search and structured data (plan 3, Task 8). Each fixture server is built with
// NEXT_PUBLIC_SITE_URL set to its own address (playwright.config.ts), so absolute addresses point at it.
const FULL = 'http://localhost:3100'

const PAGES = [
  { path: '/', title: 'Test Person', description: 'A made-up portfolio for tests.' },
  { path: '/work/acme', title: 'Acme Corp: Developer | Test Person', description: 'Builds things at Acme.' },
  { path: '/projects/first-project', title: 'First Project (2024) | Test Person', description: 'A small tool.' },
]

/** The width and height written in a PNG's header. */
async function pngSize(request: APIRequestContext, url: string) {
  const res = await request.get(url)
  expect(res.status(), url).toBe(200)
  expect(res.headers()['content-type']).toBe('image/png')
  const body = await res.body()
  expect(body.subarray(1, 4).toString('latin1')).toBe('PNG')
  return { width: body.readUInt32BE(16), height: body.readUInt32BE(20), bytes: body.length }
}

// Next writes the home page's absolute address without the trailing slash.
const absolute = (path: string) => (path === '/' ? FULL : FULL + path)

const meta = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.map((e) => e.getAttribute('content') ?? e.getAttribute('href')))

for (const p of PAGES) {
  test(`${p.path} has one title, description and canonical, and a full link preview`, async ({ page, request }) => {
    await page.goto(p.path)
    expect(await page.evaluate(() => document.querySelectorAll('title:not(svg title)').length)).toBe(1)
    await expect(page).toHaveTitle(p.title)
    expect(await meta(page, 'meta[name="description"]')).toEqual([p.description])
    expect(await meta(page, 'link[rel="canonical"]')).toEqual([absolute(p.path)])
    expect(await meta(page, 'meta[property="og:title"]')).toEqual([p.title])
    expect(await meta(page, 'meta[property="og:description"]')).toEqual([p.description])
    expect(await meta(page, 'meta[property="og:url"]')).toEqual([absolute(p.path)])
    expect(await meta(page, 'meta[name="twitter:card"]')).toEqual(['summary_large_image'])
    expect(await meta(page, 'meta[name="twitter:title"]')).toEqual([p.title])
    expect(await meta(page, 'meta[name="twitter:description"]')).toEqual([p.description])
    const images = await meta(page, 'meta[property="og:image"]')
    expect(images).toHaveLength(1)
    expect(images[0]!.startsWith(`${FULL}${p.path === '/' ? '' : p.path}/opengraph-image`)).toBe(true)
    expect(await meta(page, 'meta[property="og:image:width"]')).toEqual(['1200'])
    expect(await meta(page, 'meta[property="og:image:height"]')).toEqual(['630'])
    expect(await page.locator('meta[name="robots"]').count()).toBe(0)
    const size = await pngSize(request, images[0]!)
    expect([size.width, size.height]).toEqual([1200, 630])
  })
}

test('the sitemap lists exactly the home page and every job and project, with their update times', async ({ request }) => {
  const res = await request.get('/sitemap.xml')
  expect(res.status()).toBe(200)
  const xml = await res.text()
  const entries = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [m[1], m[2]])
  expect(entries).toEqual([
    [`${FULL}/`, '2026-12-20T09:30:00.000Z'],
    [`${FULL}/work/acme`, '2026-12-18T15:00:00.000Z'],
    [`${FULL}/work/globex`, '2026-11-02T08:00:00.000Z'],
    [`${FULL}/projects/first-project`, '2026-12-20T09:30:00.000Z'],
    [`${FULL}/projects/second-project`, '2026-10-11T12:45:00.000Z'],
  ])
  for (const bad of ['/__', '/studio', '/api', 'resume.pdf', 'draft-job']) expect(xml).not.toContain(bad)
})

test('robots.txt keeps its disallows and points at the sitemap', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /studio')
  expect(robots).toContain('Disallow: /api')
  expect(robots).toContain(`Sitemap: ${FULL}/sitemap.xml`)
})

test('the home page has one Person in JSON-LD, without the email; other pages have none', async ({ page }) => {
  await page.goto('/')
  const scripts = page.locator('script[type="application/ld+json"]')
  await expect(scripts).toHaveCount(1)
  const text = (await scripts.textContent())!
  expect(text).not.toContain('example.com"')
  expect(text).not.toContain('test@')
  expect(JSON.parse(text)).toEqual({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Test Person',
    jobTitle: 'Developer',
    url: `${FULL}/`,
    sameAs: ['https://github.com/example', 'https://linkedin.com/in/example'],
  })
  await page.goto('/work/acme')
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0)
})

test('a role containing </script> stays inside the JSON-LD and runs nothing', async ({ page, request }) => {
  // The commits-only fixture gives the newest job this role (tests/fixtures/content.ts).
  const role = 'Developer </script><script>window.__ldEscaped = true</script>'
  const html = await (await request.get(`${COMMITS_ONLY}/`)).text()
  expect(html).toContain('Developer \\u003c/script>\\u003cscript>')
  await page.goto(`${COMMITS_ONLY}/`)
  const scripts = page.locator('script[type="application/ld+json"]')
  await expect(scripts).toHaveCount(1)
  expect(JSON.parse((await scripts.textContent())!).jobTitle).toBe(role)
  expect(await page.evaluate(() => (window as { __ldEscaped?: boolean }).__ldEscaped)).toBeUndefined()
})

for (const path of ['/work/nope', '/projects/nope']) {
  test(`${path} is a 404 page that search engines skip`, async ({ page }) => {
    const res = await page.goto(path)
    expect(res?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    const robots = await meta(page, 'meta[name="robots"]')
    expect(robots.some((r) => /noindex/.test(r ?? ''))).toBe(true)
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  })
}

for (const [known, unknown] of [['/work/acme', '/work/nope'], ['/projects/first-project', '/projects/nope']]) {
  test(`${unknown}'s preview picture is a 404, not a picture`, async ({ page, request }) => {
    await page.goto(known)
    const image = (await meta(page, 'meta[property="og:image"]'))[0]!
    const res = await request.get(image.replace(known, unknown))
    expect(res.status()).toBe(404)
    expect(res.headers()['content-type'] ?? '').not.toContain('image/png')
  })
}

test('a job with no picture, a very long name and a 120-character summary still gets a valid preview', async ({ page, request }) => {
  // The commits-only fixture's Globex (tests/fixtures/content.ts). Its summary has an arrow, an emoji
  // and Chinese letters, which the preview fonts lack; the build drew the picture with the network
  // blocked (tests/e2e/block-network.mjs), so it only exists if nothing was fetched.
  await page.goto(`${COMMITS_ONLY}/work/globex`)
  const description = (await meta(page, 'meta[name="description"]'))[0]!
  expect(description).toHaveLength(120)
  const title = await page.title()
  expect(title.length).toBeLessThanOrEqual(70)
  expect(title.endsWith(' | Test Person')).toBe(true)
  const image = (await meta(page, 'meta[property="og:image"]'))[0]!
  expect(image.startsWith(`${COMMITS_ONLY}/work/globex/opengraph-image`)).toBe(true)
  const size = await pngSize(request, image)
  expect([size.width, size.height]).toEqual([1200, 630])
  expect(size.bytes).toBeGreaterThan(5000)
})
