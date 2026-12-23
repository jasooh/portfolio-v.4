import { describe, expect, it } from 'vitest'
import {
  cutDirection,
  fitAll,
  fitEm,
  fromVars,
  howOpened,
  nextState,
  splitRange,
  type SheetEvent,
  type SheetState,
} from '@/lib/sheet'

const STATES: SheetState[] = ['closed', 'opening', 'open', 'closing']
const EVENTS: SheetEvent[] = ['open', 'opened', 'close', 'closed']

describe('nextState', () => {
  it('opens, settles, closes and finishes in that order', () => {
    expect(nextState('closed', 'open')).toBe('opening')
    expect(nextState('opening', 'opened')).toBe('open')
    expect(nextState('open', 'close')).toBe('closing')
    expect(nextState('closing', 'closed')).toBe('closed')
  })

  it('can close while still opening', () => {
    expect(nextState('opening', 'close')).toBe('closing')
  })

  it('leaves the state alone for every other event', () => {
    const legal = new Set(['closed:open', 'opening:opened', 'opening:close', 'open:close', 'closing:closed'])
    for (const s of STATES)
      for (const e of EVENTS) if (!legal.has(`${s}:${e}`)) expect(nextState(s, e), `${s} + ${e}`).toBe(s)
  })

  it('ignores a second close and a late "opened" once closing', () => {
    expect(nextState('closing', 'close')).toBe('closing')
    expect(nextState('closing', 'opened')).toBe('closing')
    expect(nextState('closing', 'open')).toBe('closing')
  })
})

describe('howOpened', () => {
  it('grows from the scroll when the address before was the home page', () => {
    expect(howOpened('/', '/work/a')).toBe('grow')
  })
  it('swaps without growing when coming from another details page', () => {
    expect(howOpened('/work/a', '/work/b')).toBe('move')
    expect(howOpened('/projects/a', '/projects/b')).toBe('move')
  })
  it('is already open on a first load (the address has not changed)', () => {
    expect(howOpened('/work/a', '/work/a')).toBe('load')
    expect(howOpened(null, '/work/a')).toBe('load')
  })
})

describe('cutDirection', () => {
  const previous = { href: '/work/a', shortName: 'A' }
  const next = { href: '/work/c', shortName: 'C' }
  it('crosses forwards after "next" and backwards after "previous"', () => {
    expect(cutDirection('/work/a', previous, next)).toBe(1)
    expect(cutDirection('/work/c', previous, next)).toBe(-1)
  })
  it('crosses forwards when it cannot tell (two items, or an unknown address)', () => {
    expect(cutDirection('/work/a', previous, previous)).toBe(1)
    expect(cutDirection('/work/zzz', previous, next)).toBe(1)
  })
})

describe('splitRange', () => {
  it('puts the first year large and the whole range under it', () => {
    expect(splitRange('2023-03', null)).toEqual({ big: '2023', small: 'Mar 2023 – now.' })
    expect(splitRange('2021-05', '2022-08')).toEqual({ big: '2021', small: 'May 2021 – Aug 2022.' })
    expect(splitRange('2024-01', '2024-01')).toEqual({ big: '2024', small: 'Jan 2024.' })
  })
})

describe('fitEm', () => {
  it('measures the longest word, so a short name is set large and a long one small', () => {
    expect(fitEm('Acme')).toBeLessThan(fitEm('Globex Corporation'))
    expect(fitEm('Caution Tape Robotics')).toBeCloseTo(fitEm('Robotics'))
  })
  it('uses each capital\'s own width, so a word of wide letters gets more room than one of narrow ones', () => {
    // Measured in the browser: COMPANY is 6.56 em wide in Syncopate Bold; the bar adds 0.84 em of padding.
    expect(fitEm('Company')).toBeGreaterThanOrEqual(6.56 + 0.84)
    expect(fitEm('MMMM')).toBeGreaterThan(fitEm('IIII'))
  })
  it('never returns less than one em, even for an empty name', () => {
    expect(fitEm('')).toBeGreaterThanOrEqual(1)
  })
})

describe('fitAll', () => {
  it('grows with the whole name, so a long name is set smaller', () => {
    expect(fitAll('Acme')).toBeLessThan(fitEm('Acme'))
    expect(fitAll('A'.repeat(80))).toBeCloseTo((80 * 0.88) / 3)
  })
})

describe('fromVars', () => {
  it('gives the outline of the opener in pixels, with the slant offset', () => {
    expect(fromVars({ left: 10.4, top: 20, width: 300, height: 800 }, 12)).toEqual({
      '--fx': '10.4px',
      '--fy': '20px',
      '--fw': '300px',
      '--fh': '800px',
      '--fk': '12px',
    })
  })
  it('has no outline for an empty box, so the sheet grows from the middle', () => {
    expect(fromVars({ left: 0, top: 0, width: 0, height: 0 }, 0)).toBeNull()
    expect(fromVars(null, 0)).toBeNull()
  })
})
