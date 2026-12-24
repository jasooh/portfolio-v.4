import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

// The fallback faces in globals.css replace next/font's own (fonts.ts sets adjustFontFallback: false),
// so their numbers must stay next/font's, and their sources must reach past Arial to its metric twins.
const require = createRequire(import.meta.url)
const { calculateSizeAdjustValues } = require('next/dist/server/font-utils') as {
  calculateSizeAdjustValues: (family: string) => {
    ascent: string
    descent: string
    lineGap: string
    sizeAdjust: string
    fallbackFont: string
  }
}

const css = readFileSync(new URL('../../src/app/(site)/globals.css', import.meta.url), 'utf8')
const fonts = readFileSync(new URL('../../src/app/fonts.ts', import.meta.url), 'utf8')

const face = (family: string) => {
  const m = css.match(new RegExp(`@font-face \\{\\s*font-family: '${family} Fallback';([^}]*)\\}`))
  if (!m) throw new Error(`no fallback face for ${family}`)
  const body = m[1]
  const get = (name: string) => Number(body.match(new RegExp(`${name}: ([\\d.]+)%`))![1])
  return { body, ascent: get('ascent-override'), descent: get('descent-override'), lineGap: get('line-gap-override'), size: get('size-adjust') }
}

describe('fallback font faces', () => {
  for (const family of ['League Gothic', 'Host Grotesk', 'Syncopate']) {
    it(`${family}: next/font's measures, and Arial or a metric twin`, () => {
      const want = calculateSizeAdjustValues(family)
      expect(want.fallbackFont).toBe('Arial')
      const f = face(family)
      expect(f.ascent).toBeCloseTo(Number(want.ascent), 2)
      expect(f.descent).toBeCloseTo(Number(want.descent), 2)
      expect(f.lineGap).toBeCloseTo(Number(want.lineGap), 2)
      expect(f.size).toBeCloseTo(Number(want.sizeAdjust), 2)
      for (const name of ['Arial', 'Liberation Sans', 'Arimo']) expect(f.body).toContain(`local('${name}')`)
      expect(fonts).toContain(`fallback: ['${family} Fallback']`)
    })
  }

  it('next/font makes no fallback faces of its own', () => {
    expect(fonts.match(/adjustFontFallback: false/g)).toHaveLength(3)
    expect(fonts).not.toContain('adjustFontFallback: true')
  })
})
