import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Analytics, ANALYTICS_SRC, VA_STUB } from '@/sections/Analytics'

type ScriptProps = { id?: string; src?: string; dangerouslySetInnerHTML?: { __html: string } }

/** The <script> elements Analytics returns (it renders either one or nothing). */
function scripts(): ReactElement<ScriptProps>[] {
  const out = Analytics() as ReactElement<ScriptProps> | null
  if (!out) return []
  return [out].filter((el) => el.type === 'script')
}

type Appended = { src?: string; defer?: boolean }

/** Runs the inline code against a stand-in window and document. */
function run(code: string, readyState: 'loading' | 'complete') {
  const queue: unknown[][] = []
  const appended: Appended[] = []
  const listeners: Record<string, () => void> = {}
  const win = {
    vaq: queue,
    addEventListener: (type: string, fn: () => void) => (listeners[type] = fn),
  }
  const doc = {
    readyState,
    createElement: () => ({}),
    head: { appendChild: (el: Appended) => appended.push(el) },
  }
  new Function('window', 'document', code)(win, doc)
  return { queue, appended, listeners }
}

const count = (text: string, part: string) => text.split(part).length - 1

describe('Analytics (Vercel Web Analytics, plain script)', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('renders the script exactly once, with the queue stub, on the production deployment', () => {
    vi.stubEnv('CONTENT_SOURCE', '')
    vi.stubEnv('VERCEL_ENV', 'production')
    const found = scripts()
    expect(found).toHaveLength(1)
    expect(Analytics()).toEqual(found[0])
    const { src, dangerouslySetInnerHTML } = found[0].props
    // No src on the element: the inline code adds Vercel's script once the page has loaded.
    expect(src).toBeUndefined()
    const code = dangerouslySetInnerHTML!.__html
    expect(code.startsWith(VA_STUB)).toBe(true)
    expect(VA_STUB).toBe(
      'window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };',
    )
    expect(ANALYTICS_SRC).toBe('/_vercel/insights/script.js')
    expect(count(code, ANALYTICS_SRC)).toBe(1)
    expect(code).toContain('defer')
  })

  it('drops page views of the test-only pages and the Studio before they are sent', () => {
    vi.stubEnv('CONTENT_SOURCE', '')
    vi.stubEnv('VERCEL_ENV', 'production')
    const code = scripts()[0].props.dangerouslySetInnerHTML!.__html
    const { queue } = run(code, 'complete')
    const call = queue.find((c) => c[0] === 'beforeSend')!
    const beforeSend = call[1] as (e: { url: string }) => unknown
    const event = (p: string) => ({ type: 'pageview', url: `https://justin-abuyuan.xyz${p}` })
    for (const p of ['/', '/work/acme', '/projects/first-project?x=1', '/#more']) {
      expect(beforeSend(event(p)), p).toEqual(event(p))
    }
    for (const p of ['/__more', '/__panels?x=1', '/%5F%5Fdetails', '/studio', '/studio/structure']) {
      expect(beforeSend(event(p)), p).toBeNull()
    }
  })

  it('adds Vercel’s script only after the page has loaded, never during the first load', () => {
    vi.stubEnv('CONTENT_SOURCE', '')
    vi.stubEnv('VERCEL_ENV', 'production')
    const code = scripts()[0].props.dangerouslySetInnerHTML!.__html
    const loading = run(code, 'loading')
    expect(loading.appended).toEqual([])
    loading.listeners.load()
    expect(loading.appended).toEqual([{ defer: true, src: ANALYTICS_SRC }])
    const loaded = run(code, 'complete')
    expect(loaded.appended).toEqual([{ defer: true, src: ANALYTICS_SRC }])
  })

  it('does not import next/script (its runtime would join the first-load JavaScript of every build)', () => {
    const source = readFileSync(path.resolve(__dirname, '../../src/sections/Analytics.tsx'), 'utf8')
    expect(source).not.toMatch(/from 'next\/script'/)
  })

  it('renders nothing outside production: previews, Justin’s computer and unset', () => {
    vi.stubEnv('CONTENT_SOURCE', '')
    for (const env of ['', 'preview', 'development', 'Production']) {
      vi.stubEnv('VERCEL_ENV', env)
      expect(Analytics(), env || 'unset').toBeNull()
    }
  })

  it('renders nothing in a fixture build, even with VERCEL_ENV=production', () => {
    vi.stubEnv('CONTENT_SOURCE', 'fixture')
    vi.stubEnv('VERCEL_ENV', 'production')
    expect(Analytics()).toBeNull()
  })
})

describe('the test-only /__* pages never exist in production (so they never count)', () => {
  const site = path.resolve(__dirname, '../../src/app/(site)')
  const pages = readdirSync(site).filter((d) => d.startsWith('%5F%5F'))

  it('finds the test-only pages', () => {
    expect(pages.length).toBeGreaterThanOrEqual(6)
  })

  it.each(pages)('%s answers 404 unless the build is a fixture build', (dir) => {
    const source = readFileSync(path.join(site, dir, 'page.tsx'), 'utf8')
    expect(source).toMatch(/if \(!isFixtureBuild\(\)\) notFound\(\)/)
  })
})
