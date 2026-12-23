import { describe, expect, it } from 'vitest'
import {
  JOB_SUMMARY_MAX,
  LINKS_MAX,
  PROJECT_SUMMARY_MAX,
  SHORT_NAME_MAX,
  STATS_MAX,
  toSlug,
  validateEnd,
  validateMonth,
  validateUrl,
} from '@/sanity/validate'

describe('toSlug', () => {
  it('lowercases and joins words with dashes', () => {
    expect(toSlug('Caution Tape Robotics')).toBe('caution-tape-robotics')
  })
  it('drops accents and punctuation', () => {
    expect(toSlug('Café & Co.')).toBe('cafe-co')
  })
  it('trims stray dashes', () => {
    expect(toSlug('  --Hello  World--  ')).toBe('hello-world')
  })
})

describe('validateUrl', () => {
  it('accepts https addresses', () => {
    expect(validateUrl('https://example.com')).toBe(true)
  })
  it('refuses anything else', () => {
    expect(validateUrl('example.com')).toBe('Start the address with https://')
    expect(validateUrl('javascript:alert(1)')).toBe('Start the address with https://')
    expect(validateUrl('http://example.com')).toBe('Start the address with https://')
    expect(validateUrl('https://')).toBe('Start the address with https://')
  })
  it('leaves an empty value to the required rule', () => {
    expect(validateUrl(undefined)).toBe(true)
  })
})

describe('validateMonth', () => {
  it('accepts YYYY-MM', () => {
    expect(validateMonth('2026-01')).toBe(true)
  })
  it('refuses other shapes', () => {
    expect(validateMonth('Jan 2026')).toBe('Write the month like 2026-01.')
    expect(validateMonth('2026-13')).toBe('Write the month like 2026-01.')
  })
  it('leaves an empty value to the required rule', () => {
    expect(validateMonth(undefined)).toBe(true)
  })
})

describe('validateEnd', () => {
  it('refuses an end before the start', () => {
    expect(validateEnd('2025-01', '2025-05')).toBe("The end month can't be before the start month.")
  })
  it('accepts the same month or later', () => {
    expect(validateEnd('2025-05', '2025-05')).toBe(true)
    expect(validateEnd('2026-01', '2025-05')).toBe(true)
  })
  it('accepts no end (still there) and no start', () => {
    expect(validateEnd(undefined, '2025-05')).toBe(true)
    expect(validateEnd('2025-01', undefined)).toBe(true)
  })
})

describe('limits', () => {
  it('are the agreed numbers', () => {
    expect([SHORT_NAME_MAX, JOB_SUMMARY_MAX, PROJECT_SUMMARY_MAX, LINKS_MAX, STATS_MAX]).toEqual([
      12, 140, 160, 3, 8,
    ])
  })
})
