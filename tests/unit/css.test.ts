import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Reads the two stylesheets as text: checks on CSS that browsers older than our test browser need.
const root = join(__dirname, '..', '..')
const globals = readFileSync(join(root, 'src/app/(site)/globals.css'), 'utf8')
const shapes = readFileSync(join(root, 'src/styles/shapes.css'), 'utf8')
const noComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const token = (name: string) => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(noComments(globals))
  if (!m) throw new Error(`${name} is not in globals.css`)
  return m[1].trim()
}

describe('the slant as a number (--slant-tan)', () => {
  it('is tan(--angle-slant) to 4 decimals', () => {
    const angle = Number.parseFloat(token('--angle-slant'))
    expect(token('--angle-slant')).toBe(`${angle}deg`)
    expect(Number(token('--slant-tan'))).toBeCloseTo(Math.tan((angle * Math.PI) / 180), 4)
  })

  it('leaves no CSS tan() in the stylesheets (older browsers drop the whole value)', () => {
    for (const css of [globals, shapes]) expect(noComments(css)).not.toMatch(/\btan\(/)
  })
})

describe('overflow-x: clip fallbacks (Safari before 16 ignores clip)', () => {
  const fallback = (css: string, selector: string) =>
    new RegExp(`@supports not \\(overflow-x: clip\\) \\{\\s*${selector.replace('.', '\\.')} \\{\\s*overflow-x: hidden;`).test(noComments(css))
  it('gives the body and the band rows overflow-x: hidden where clip is unknown', () => {
    expect(fallback(globals, 'body')).toBe(true)
    expect(fallback(shapes, '.band')).toBe(true)
  })
  it('gives none to .sheet-cols, whose sticky side would stop sticking inside a scroll box', () => {
    expect(fallback(shapes, '.sheet-cols')).toBe(false)
    expect(noComments(shapes)).toMatch(/\.sheet-cols \{[^}]*overflow-x: clip;/)
  })
})
