import { describe, expect, it } from 'vitest'
import { ago } from '@/lib/ago'

// "ago" on the Spotify block (src/lib/ago.ts), worked out in the visitor's browser from the stored UTC time.
const PLAYED = '2026-12-24T03:12:00.000Z'
const T = Date.parse(PLAYED)
const S = 1000
const M = 60 * S
const H = 60 * M
const D = 24 * H

describe('ago', () => {
  it('says "just now" under a minute', () => {
    expect(ago(PLAYED, T)).toBe('just now')
    expect(ago(PLAYED, T + 59 * S)).toBe('just now')
  })

  it('counts minutes from 1 to 59, singular for 1', () => {
    expect(ago(PLAYED, T + 60 * S)).toBe('1 minute ago')
    expect(ago(PLAYED, T + 2 * M)).toBe('2 minutes ago')
    expect(ago(PLAYED, T + 59 * M)).toBe('59 minutes ago')
    expect(ago(PLAYED, T + 59 * M + 59 * S)).toBe('59 minutes ago')
  })

  it('counts hours from 60 minutes up to 48 hours, singular for 1', () => {
    expect(ago(PLAYED, T + 60 * M)).toBe('1 hour ago')
    expect(ago(PLAYED, T + 2 * H)).toBe('2 hours ago')
    expect(ago(PLAYED, T + 47 * H)).toBe('47 hours ago')
    expect(ago(PLAYED, T + 47 * H + 59 * M)).toBe('47 hours ago')
  })

  it('counts days from 48 hours on', () => {
    expect(ago(PLAYED, T + 48 * H)).toBe('2 days ago')
    expect(ago(PLAYED, T + 5 * D)).toBe('5 days ago')
    expect(ago(PLAYED, T + 5 * D + 23 * H)).toBe('5 days ago')
  })

  it('says "just now" for a time in the future (a visitor whose clock is behind)', () => {
    expect(ago(PLAYED, T - 1)).toBe('just now')
    expect(ago(PLAYED, T - 3 * H)).toBe('just now')
  })

  it('says "just now" for a time it cannot read, rather than "NaN"', () => {
    expect(ago('not a time', T)).toBe('just now')
  })
})
