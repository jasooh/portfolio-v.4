import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cellSize, drawnLevels, seeded } from '@/lib/drawn'
import { alternates, isLongName } from '@/lib/projects'

describe('alternates (which side a project slide sits on)', () => {
  it('gives flip for odd indices and plain for even ones', () => {
    expect([0, 1, 2, 3, 4, 5].map(alternates)).toEqual([
      'plain',
      'flip',
      'plain',
      'flip',
      'plain',
      'flip',
    ])
  })
})

describe('isLongName (names set smaller so they wrap inside the bar)', () => {
  it('is false for ordinary names, the mockup’s longest included, and true past 40 characters', () => {
    expect(isLongName('Black Magic')).toBe(false)
    expect(isLongName('Black Magic II: Phantom’s Causatum')).toBe(false)
    expect(isLongName('a'.repeat(40))).toBe(false)
    expect(isLongName('a'.repeat(41))).toBe(true)
    expect(isLongName('x'.repeat(80))).toBe(true)
  })
  it('counts an emoji as one character', () => {
    expect(isLongName('👩‍💻'.repeat(40))).toBe(false)
  })
})

describe('seeded (the drawing’s repeatable random numbers)', () => {
  it('gives the same numbers for the same seed, between 0 and 1', () => {
    const a = seeded(42)
    const b = seeded(42)
    const xs = Array.from({ length: 50 }, () => a())
    expect(Array.from({ length: 50 }, () => b())).toEqual(xs)
    for (const x of xs) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(1)
    }
  })
  it('gives different numbers for another seed, and survives a seed of 0', () => {
    expect(seeded(1)()).not.toBe(seeded(2)())
    const z = seeded(0)
    expect(z()).toBeGreaterThan(0)
  })
})

describe('cellSize (one character’s box in the drawn initials)', () => {
  it('is 10px wide on a wide picture and never under 6px on a phone', () => {
    expect(cellSize(1600).w).toBe(10)
    expect(cellSize(375).w).toBe(6)
    expect(cellSize(760).w).toBe(8)
  })
  it('is 1.42 times as tall as it is wide', () => {
    expect(cellSize(1600).h).toBeCloseTo(14.2)
  })
})

describe('drawnLevels (which cells are letter, noise or empty)', () => {
  const on = (i: number, j: number) => i >= 2 && i < 5 && j >= 1 && j < 3
  it('marks every letter cell heavy (2) and only letter cells', () => {
    const levels = drawnLevels({ cols: 8, rows: 4, on, wave: () => 0, rand: seeded(3) })
    expect(levels).toHaveLength(32)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 8; i++) expect(levels[j * 8 + i] === '2', `${i},${j}`).toBe(on(i, j))
  })
  it('with no wave the background is empty; with a full wave it is light noise (0 or 1)', () => {
    expect(
      drawnLevels({ cols: 8, rows: 4, on, wave: () => 0, rand: seeded(3) }).replace(/2/g, ''),
    ).toMatch(/^ *$/)
    const noisy = drawnLevels({
      cols: 40,
      rows: 20,
      on: () => false,
      wave: () => 1,
      rand: seeded(9),
    })
    expect(noisy).toMatch(/^[01 ]+$/)
    expect(noisy.replace(/ /g, '').length).toBeGreaterThan(400)
  })
  it('is the same every time for the same seed', () => {
    const a = drawnLevels({ cols: 30, rows: 10, on, wave: () => 0.6, rand: seeded(5) })
    expect(drawnLevels({ cols: 30, rows: 10, on, wave: () => 0.6, rand: seeded(5) })).toBe(a)
  })
})

describe('test-only pages answer 404 outside the fixture build', () => {
  const dir = join(process.cwd(), 'src/app/(site)')
  const pages = readdirSync(dir).filter((d) => d.startsWith('%5F%5F'))
  it('includes the projects page', () => {
    expect(pages).toContain('%5F%5Fprojects')
  })
  it('includes the more page', () => {
    expect(pages).toContain('%5F%5Fmore')
  })
  it('includes the contact page', () => {
    expect(pages).toContain('%5F%5Fcontact')
  })
  it('includes the details page', () => {
    expect(pages).toContain('%5F%5Fdetails')
  })
  for (const d of pages) {
    it(`${decodeURIComponent(d)}: checks the guard per request and is never indexed`, () => {
      const src = readFileSync(join(dir, d, 'page.tsx'), 'utf8')
      expect(src).toMatch(/if \(!isFixtureBuild\(\)\) notFound\(\)/)
      expect(src).toMatch(/export const dynamic = 'force-dynamic'/)
      expect(src).toMatch(/robots: \{ index: false, follow: false \}/)
    })
  }
})
