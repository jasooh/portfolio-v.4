import { afterEach, describe, expect, it } from 'vitest'
import {
  inLens,
  lensHit,
  lensPoint,
  lensShapeAt,
  sectionKeyOf,
  systemCursorAt,
  type LensKey,
} from '@/lib/lens'

describe('lensShapeAt', () => {
  // The mockup's .blob sizes (reference/mockup/index.html, lines 247 to 256).
  const cases: [LensKey, { w: number; h: number; r: number; skew: number }][] = [
    ['home', { w: 58, h: 58, r: 29, skew: 0 }],
    ['work', { w: 22, h: 96, r: 0, skew: -11 }],
    ['open', { w: 26, h: 26, r: 0, skew: -11 }],
    ['end', { w: 44, h: 44, r: 0, skew: 0 }],
    ['link', { w: 78, h: 36, r: 0, skew: -11 }],
    ['band', { w: 112, h: 24, r: 0, skew: -24 }],
    ['flip', { w: 24, h: 54, r: 0, skew: -11 }],
  ]
  for (const [key, shape] of cases)
    it(`${key} is ${shape.w} by ${shape.h}, radius ${shape.r}, skew ${shape.skew}`, () => {
      expect(lensShapeAt(key)).toEqual(shape)
    })

  it('an unknown key gets the default round blob', () => {
    expect(lensShapeAt('nowhere' as LensKey)).toEqual({ w: 58, h: 58, r: 29, skew: 0 })
  })

  it('hands out copies, so a caller cannot change the table', () => {
    lensShapeAt('home').w = 1
    expect(lensShapeAt('home').w).toBe(58)
  })
})

// A stand-in element: `closest(list)` finds an ancestor when any selector in the comma list is one
// the element (or an ancestor) matches. The real selectors are checked in the browser (cursor.spec).
const el = (...matches: string[]) => ({
  closest: (list: string) => (list.split(',').some((s) => matches.includes(s.trim())) ? {} : null),
})

describe('sectionKeyOf', () => {
  it('is home where nothing else matches, and when there is no element', () => {
    expect(sectionKeyOf(el())).toBe('home')
    expect(sectionKeyOf(null)).toBe('home')
  })

  it('maps each of our sections to the mockup key', () => {
    expect(sectionKeyOf(el('#top'))).toBe('home')
    expect(sectionKeyOf(el('[data-work]'))).toBe('work')
    expect(sectionKeyOf(el('[data-band]'))).toBe('band')
    expect(sectionKeyOf(el('#contact'))).toBe('end')
    expect(sectionKeyOf(el('[data-projects]'))).toBe('open')
    expect(sectionKeyOf(el('#more'))).toBe('open')
    expect(sectionKeyOf(el('[data-details]'))).toBe('open')
  })

  it('the open work panel is open, a closed one is work', () => {
    expect(sectionKeyOf(el('[data-job][data-on]', '[data-work]'))).toBe('open')
    expect(sectionKeyOf(el('[data-hit]', '[data-work]'))).toBe('work')
  })

  it('links and buttons are link wherever they are, except a closed panel', () => {
    expect(sectionKeyOf(el('a', '#top'))).toBe('link')
    expect(sectionKeyOf(el('a', '[data-job][data-on]', '[data-work]'))).toBe('link')
    expect(sectionKeyOf(el('button:not([data-hit])', '#contact'))).toBe('link')
    expect(sectionKeyOf(el('a', '[data-projects]'))).toBe('link')
  })

  it("the details' black buttons are flip, before link", () => {
    expect(sectionKeyOf(el('[data-details] .sheet-btn', 'a', '[data-details]'))).toBe('flip')
  })
})

describe('systemCursorAt', () => {
  it('is true over a form field or editable text, false elsewhere', () => {
    expect(systemCursorAt(el('input'))).toBe(true)
    expect(systemCursorAt(el('textarea'))).toBe(true)
    expect(systemCursorAt(el('select'))).toBe(true)
    expect(systemCursorAt(el('[contenteditable]:not([contenteditable=false])'))).toBe(true)
    expect(systemCursorAt(el('a'))).toBe(false)
    expect(systemCursorAt(null)).toBe(false)
  })
})

describe('lensHit', () => {
  it('home is a circle of radius 30', () => {
    expect(lensHit('home', 0, 0)).toBe(true)
    expect(lensHit('home', 29, 0)).toBe(true)
    expect(lensHit('home', 31, 0)).toBe(false)
    expect(lensHit('home', 22, 22)).toBe(false)
  })

  it('work is a slanted blade 24 wide and 98 tall', () => {
    expect(lensHit('work', 0, 0)).toBe(true)
    expect(lensHit('work', 0, 48)).toBe(true)
    expect(lensHit('work', 0, 50)).toBe(false)
    // leans right going up, as the panels do
    expect(lensHit('work', 9, -40)).toBe(true)
    expect(lensHit('work', -9, -40)).toBe(false)
  })

  it('end is a square 46 across', () => {
    expect(lensHit('end', 22, -22)).toBe(true)
    expect(lensHit('end', 24, 0)).toBe(false)
  })

  it('other shapes reveal nothing', () => {
    for (const k of ['open', 'link', 'band', 'flip'] as const) expect(lensHit(k, 0, 0)).toBe(false)
  })
})

describe('inLens', () => {
  const canvas = { getBoundingClientRect: () => ({ left: 100, top: 50 }) }
  afterEach(() => Object.assign(lensPoint, { x: 0, y: 0, at: 'home', on: false }))

  it('reveals nothing while the lens is off or over another section', () => {
    Object.assign(lensPoint, { x: 150, y: 100, at: 'home', on: false })
    expect(inLens(canvas, 'home')(50, 50)).toBe(false)
    Object.assign(lensPoint, { on: true, at: 'work' })
    expect(inLens(canvas, 'home')(50, 50)).toBe(false)
  })

  it('tests points in canvas coordinates against the lens around the pointer', () => {
    Object.assign(lensPoint, { x: 150, y: 100, at: 'home', on: true })
    const lit = inLens(canvas, 'home')
    expect(lit(50, 50)).toBe(true)
    expect(lit(75, 50)).toBe(true)
    expect(lit(90, 50)).toBe(false)
  })
})
