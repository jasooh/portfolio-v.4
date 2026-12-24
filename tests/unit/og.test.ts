import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { cleanForFonts, codePoints, previewImage } from '@/lib/og'

// The preview picture is drawn with no network at all: a letter missing from the fonts would make
// next/og ask Google Fonts (or a CDN for emoji), which throws or hangs when the network is off.
const calls: string[] = []
beforeEach(() => {
  calls.length = 0
  const real = globalThis.fetch
  vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
    const url = String(input)
    // next/og loads its own layout engine from a data: address; that is not the network.
    if (url.startsWith('data:')) return real(url, init)
    calls.push(url)
    throw new Error('network is off in this test')
  })
})
afterEach(() => vi.unstubAllGlobals())

async function png(res: Response) {
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toBe('image/png')
  const body = Buffer.from(await res.arrayBuffer())
  return { width: body.readUInt32BE(16), height: body.readUInt32BE(20) }
}

describe('previewImage', () => {
  it('draws emoji, arrows and Chinese letters without asking the network', async () => {
    const res = await previewImage({
      kicker: 'Work · Test 🚀 Person',
      title: 'Jitto 漢字 ↑ 🎉',
      line: 'Developer → Lead · 2024',
      text: 'Load time ↑ 20% 🚀👩‍💻 with 漢字, ✨, Łódź, Ελλάδα and ❤️ everywhere.',
    })
    expect(await png(res)).toEqual({ width: 1200, height: 630 })
    expect(calls).toEqual([])
  }, 30_000)

  it('draws a title of wide letters and an empty one', async () => {
    for (const title of ['WWWW MMMM WWWW MMMM WWWW MMMM WWWW', '']) {
      expect(await png(await previewImage({ kicker: '', title }))).toEqual({ width: 1200, height: 630 })
    }
    expect(calls).toEqual([])
  }, 30_000)
})

describe('cleanForFonts', () => {
  const ascii = (c: number) => c >= 0x20 && c < 0x7f

  it('removes emoji with their joiners and selectors, turns arrows into words, drops missing letters', () => {
    expect(cleanForFonts('Load time ↑ 20% 🚀', ascii)).toBe('Load time up 20%')
    expect(cleanForFonts('Team 👩‍💻👍🏽 ❤️ 🇨🇦 done.', ascii)).toBe('Team done.')
    expect(cleanForFonts('A → B ← C', ascii)).toBe('A to B from C')
    expect(cleanForFonts('漢字 Labels, Łódź.', ascii)).toBe('Labels, d.')
    expect(cleanForFonts('🚀', ascii)).toBe('')
  })

  it('keeps every letter a font has', () => {
    expect(cleanForFonts('Łódź', () => true)).toBe('Łódź')
  })
})

describe('codePoints', () => {
  it('reads the letters the preview font has', () => {
    const has = codePoints(readFileSync('src/app/og-fonts/LeagueGothic-Regular.ttf'))
    for (const ch of 'AZaz09 .,–—’…€') expect(has.has(ch.codePointAt(0)!), ch).toBe(true)
    for (const ch of '漢↑🚀Ł') expect(has.has(ch.codePointAt(0)!), ch).toBe(false)
  })
})
