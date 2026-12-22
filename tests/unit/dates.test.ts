import { describe, expect, it } from 'vitest'
import { currentlyLine, formatRange, isMonth, monthOf, newestFirst } from '@/lib/dates'

describe('isMonth', () => {
  it('accepts valid YYYY-MM text', () => {
    expect(isMonth('2026-01')).toBe(true)
    expect(isMonth('2026-12')).toBe(true)
  })
  it('rejects bad months and non-strings', () => {
    for (const v of ['2026-13', '2026-00', '26-01', '2026-1', '2026-01-01', '', null, undefined, 202601, {}]) {
      expect(isMonth(v)).toBe(false)
    }
  })
})

describe('monthOf', () => {
  it('uses Toronto time', () => {
    expect(monthOf(new Date('2026-01-01T03:00:00Z'))).toBe('2025-12')
    expect(monthOf(new Date('2026-01-01T06:00:00Z'))).toBe('2026-01')
  })
})

describe('formatRange', () => {
  it('formats ranges', () => {
    expect(formatRange('2026-01', '2026-08')).toBe('Jan – Aug 2026')
    expect(formatRange('2024-07', '2025-06')).toBe('Jul 2024 – Jun 2025')
    expect(formatRange('2026-05', '2026-05')).toBe('May 2026')
    expect(formatRange('2026-09', null)).toBe('Sep 2026 – now')
  })
})

describe('newestFirst', () => {
  const a = { id: 'a', start: '2025-01', end: '2025-06' }
  const b = { id: 'b', start: '2026-01', end: '2026-03' }
  const c = { id: 'c', start: '2026-01', end: null }
  const d = { id: 'd', start: '2026-01', end: '2026-08' }
  it('puts the latest start first; ties: no end, then later end', () => {
    expect(newestFirst([a, b, d, c]).map((j) => j.id)).toEqual(['c', 'd', 'b', 'a'])
  })
  it('does not change its input', () => {
    const input = [a, b, c]
    newestFirst(input)
    expect(input.map((j) => j.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('currentlyLine', () => {
  const open = { shortName: 'Carta', start: '2026-01', end: null }
  const ended = { shortName: 'Old', start: '2024-01', end: '2025-01' }
  it('uses typed text when present', () => {
    expect(currentlyLine('building a keyboard.', [open], '2026-12')).toBe('building a keyboard.')
  })
  it('falls back to the open job when typed is blank', () => {
    expect(currentlyLine('   ', [open], '2026-12')).toBe('Currently at Carta.')
  })
  it('is null with no current job', () => {
    expect(currentlyLine(null, [ended], '2026-12')).toBeNull()
    expect(currentlyLine(null, [{ ...open, start: '2027-01' }], '2026-12')).toBeNull()
  })
  it('ignores a job whose end is set, even if it covers now', () => {
    expect(currentlyLine(null, [{ ...open, end: '2027-06' }], '2026-12')).toBeNull()
  })
  it('picks the newest open job', () => {
    const older = { shortName: 'Older', start: '2020-01', end: null }
    const newer = { shortName: 'Newer', start: '2025-01', end: null }
    expect(currentlyLine(null, [older, newer], '2026-12')).toBe('Currently at Newer.')
  })
})
