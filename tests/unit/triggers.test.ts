import { describe, expect, it } from 'vitest'
import { canFlip, clampDelay, clampThreshold, dropFromGroups, nextIn, nextVelocity, pinnedProgressOf, progressOf } from '@/lib/triggers'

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

describe('pinnedProgressOf', () => {
  it('is 0 until the top reaches the top edge and 1 once the bottom reaches the bottom edge', () => {
    expect(pinnedProgressOf({ top: 300, height: 2300 }, 1000)).toBe(0)
    expect(pinnedProgressOf({ top: 0, height: 2300 }, 1000)).toBe(0)
    expect(pinnedProgressOf({ top: -1300, height: 2300 }, 1000)).toBe(1)
    expect(pinnedProgressOf({ top: -5000, height: 2300 }, 1000)).toBe(1)
  })
  it('follows -top / (height - viewport) in between', () => {
    expect(pinnedProgressOf({ top: -650, height: 2300 }, 1000)).toBeCloseTo(0.5)
    expect(pinnedProgressOf({ top: -130, height: 2300 }, 1000)).toBeCloseTo(0.1)
  })
  it('gives 0 or 1 for an element no taller than the screen', () => {
    expect(pinnedProgressOf({ top: 10, height: 1000 }, 1000)).toBe(0)
    expect(pinnedProgressOf({ top: -10, height: 800 }, 1000)).toBe(1)
  })
})

describe('nextVelocity', () => {
  it('moves 14% of the way towards the latest scroll step, like the mockup', () => {
    expect(nextVelocity(0, 100)).toBeCloseTo(14)
    expect(nextVelocity(14, 100)).toBeCloseTo(26.04)
    expect(nextVelocity(10, -10)).toBeCloseTo(7.2)
  })
  it('settles to exactly 0 once it is tiny, so the loop can stop', () => {
    expect(nextVelocity(0.05, 0)).toBe(0)
    expect(nextVelocity(-0.05, 0)).toBe(0)
    expect(nextVelocity(1, 0)).toBeCloseTo(0.86)
  })
})

describe('dropFromGroups', () => {
  it('removes an item and returns the keys whose groups became empty, which it deletes', () => {
    const a = { n: 'a' }
    const b = { n: 'b' }
    const groups = new Map<string, object[]>([
      ['stage1', [a]],
      ['stage2', [a, b]],
    ])
    expect(dropFromGroups(groups, a)).toEqual(['stage1'])
    expect([...groups.keys()]).toEqual(['stage2'])
    expect(groups.get('stage2')).toEqual([b])
    expect(dropFromGroups(groups, b)).toEqual(['stage2'])
    expect(groups.size).toBe(0)
  })
  it('does nothing for an item in no group', () => {
    const groups = new Map<string, object[]>([['s', [{}]]])
    expect(dropFromGroups(groups, {})).toEqual([])
    expect(groups.size).toBe(1)
  })
})
