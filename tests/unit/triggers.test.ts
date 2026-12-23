import { describe, expect, it } from 'vitest'
import { canFlip, clampDelay, clampThreshold, nextIn, progressOf } from '@/lib/triggers'

describe('clampThreshold', () => {
  it('keeps a good value, clamps to 0..1, and falls back to 0.3', () => {
    expect(clampThreshold('0.5')).toBe(0.5)
    expect(clampThreshold('2')).toBe(1)
    expect(clampThreshold('-1')).toBe(0)
    expect(clampThreshold('abc')).toBe(0.3)
    expect(clampThreshold(undefined)).toBe(0.3)
    expect(clampThreshold('')).toBe(0.3)
  })
})

describe('clampDelay', () => {
  it('keeps a good value, clamps to 0..2000, and falls back to 0', () => {
    expect(clampDelay('120')).toBe(120)
    expect(clampDelay('9999')).toBe(2000)
    expect(clampDelay('-5')).toBe(0)
    expect(clampDelay('x')).toBe(0)
    expect(clampDelay(undefined)).toBe(0)
  })
})

describe('progressOf', () => {
  it('is 0 when the top reaches the bottom edge and 1 when the bottom leaves the top', () => {
    expect(progressOf({ top: 800, height: 400 }, 800)).toBe(0)
    expect(progressOf({ top: -400, height: 400 }, 800)).toBe(1)
  })
  it('follows (viewport - top) / (viewport + height) in between', () => {
    expect(progressOf({ top: 200, height: 400 }, 800)).toBeCloseTo(0.5)
    expect(progressOf({ top: 1500, height: 400 }, 800)).toBe(0)
    expect(progressOf({ top: -900, height: 400 }, 800)).toBe(1)
  })
  it('gives 0 or 1 for an element with no height', () => {
    expect(progressOf({ top: 900, height: 0 }, 800)).toBe(0)
    expect(progressOf({ top: 100, height: 0 }, 800)).toBe(1)
  })
})

describe('nextIn', () => {
  it('once mode never goes back to false', () => {
    expect(nextIn(true, false, false)).toBe(true)
    expect(nextIn(false, true, false)).toBe(true)
    expect(nextIn(false, false, false)).toBe(false)
  })
  it('repeat mode follows the screen', () => {
    expect(nextIn(true, false, true)).toBe(false)
    expect(nextIn(false, true, true)).toBe(true)
  })
})

describe('canFlip', () => {
  it('is false while the last change is still playing and true from its end on', () => {
    expect(canFlip(1000, 1000, 600)).toBe(false)
    expect(canFlip(1000, 1599, 600)).toBe(false)
    expect(canFlip(1000, 1600, 600)).toBe(true)
    expect(canFlip(1000, 5000, 600)).toBe(true)
    expect(canFlip(1000, 1000, 0)).toBe(true)
  })
})
