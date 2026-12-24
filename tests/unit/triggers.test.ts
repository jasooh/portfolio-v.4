import { describe, expect, it } from 'vitest'
import {
  canFlip,
  clampDelay,
  clampThreshold,
  dropFromGroups,
  emitReveal,
  emitScrub,
  nextIn,
  nextVelocity,
  pinnedProgressOf,
  progressOf,
  readThenWrite,
  scrubKind,
  scrubProps,
  scrubSubscribers,
  revealSubscribers,
  subscribeReveal,
  subscribeScrub,
} from '@/lib/triggers'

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
  it('measures in 60 Hz frames whatever the screen rate: two half frames equal one whole frame', () => {
    expect(nextVelocity(0, 100, 16.7)).toBeCloseTo(14)
    const half = nextVelocity(nextVelocity(0, 50, 8.35), 50, 8.35)
    expect(half).toBeCloseTo(nextVelocity(0, 100, 16.7), 1)
    // Settling takes the same time too: 120 frames at 120 Hz decay like 60 frames at 60 Hz.
    let a = 30
    let b = 30
    for (let i = 0; i < 60; i++) a = nextVelocity(a, 0, 16.7)
    for (let i = 0; i < 120; i++) b = nextVelocity(b, 0, 8.35)
    expect(b).toBeCloseTo(a, 2)
  })
  it('treats a long gap (a dropped or stalled frame) as at most 50 ms', () => {
    expect(nextVelocity(0, 300, 1000)).toBeCloseTo(nextVelocity(0, 300, 50))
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

describe('subscribeScrub', () => {
  // Elements are only used as keys, so plain objects stand in for them.
  const el = () => ({}) as Element

  it('passes progress to the subscriber while the element is on screen', () => {
    const target = el()
    const seen: [number, boolean][] = []
    const stop = subscribeScrub(target, (p, v) => seen.push([p, v]))
    emitScrub(target, 0.25, true)
    emitScrub(target, 0.5, true)
    expect(seen).toEqual([
      [0.25, true],
      [0.5, true],
    ])
    stop()
  })

  it('says once when the element leaves the screen, then stays quiet until it is back', () => {
    const target = el()
    const seen: [number, boolean][] = []
    const stop = subscribeScrub(target, (p, v) => seen.push([p, v]))
    emitScrub(target, 0.9, true)
    emitScrub(target, 1, false)
    emitScrub(target, 1, false)
    emitScrub(target, 0, false)
    expect(seen).toEqual([
      [0.9, true],
      [1, false],
    ])
    emitScrub(target, 0.1, true)
    expect(seen.at(-1)).toEqual([0.1, true])
    stop()
  })

  it('is never called for an element that has not been on screen', () => {
    const target = el()
    let calls = 0
    const stop = subscribeScrub(target, () => calls++)
    emitScrub(target, 0, false)
    expect(calls).toBe(0)
    stop()
  })

  it('hands a late subscriber the latest value at once if the element is on screen', () => {
    const shown = el()
    const hidden = el()
    emitScrub(shown, 0.4, true)
    emitScrub(hidden, 0.4, true)
    emitScrub(hidden, 0.4, false)
    const seen: number[] = []
    const a = subscribeScrub(shown, (p) => seen.push(p))
    const b = subscribeScrub(hidden, (p) => seen.push(-p))
    expect(seen).toEqual([0.4])
    a()
    b()
  })

  it('stops calling after unsubscribe and forgets the element when nobody listens', () => {
    const target = el()
    let calls = 0
    const stop = subscribeScrub(target, () => calls++)
    expect(scrubSubscribers(target)).toBe(1)
    stop()
    stop()
    emitScrub(target, 0.3, true)
    expect(calls).toBe(0)
    expect(scrubSubscribers(target)).toBe(0)
  })

  it('survives React strict mode: subscribe, unsubscribe, subscribe gives one call per update', () => {
    const target = el()
    let calls = 0
    const cb = () => calls++
    subscribeScrub(target, cb)()
    const stop = subscribeScrub(target, cb)
    emitScrub(target, 0.6, true)
    expect(calls).toBe(1)
    expect(scrubSubscribers(target)).toBe(1)
    stop()
  })

  it('serves several subscribers, and one leaving inside its callback does not skip the others', () => {
    const target = el()
    const seen: string[] = []
    const stopA: () => void = subscribeScrub(target, () => {
      seen.push('a')
      stopA()
    })
    const stopB = subscribeScrub(target, () => seen.push('b'))
    emitScrub(target, 0.2, true)
    emitScrub(target, 0.3, true)
    expect(seen).toEqual(['a', 'b', 'b'])
    stopB()
  })
})

describe('subscribeReveal', () => {
  // Elements are only used as keys, so plain objects stand in for them.
  const el = () => ({}) as Element

  it('passes every change of a reveal (data-in) to the subscriber', () => {
    const target = el()
    const seen: boolean[] = []
    const stop = subscribeReveal(target, (shown) => seen.push(shown))
    emitReveal(target, false)
    emitReveal(target, true)
    emitReveal(target, true)
    emitReveal(target, false)
    expect(seen).toEqual([false, true, false])
    stop()
  })

  it('hands a late subscriber the current state at once when it is shown, and nothing when it is not', () => {
    const shown = el()
    const hidden = el()
    emitReveal(shown, true)
    emitReveal(hidden, false)
    const seen: string[] = []
    const a = subscribeReveal(shown, (s) => seen.push(`a${s}`))
    const b = subscribeReveal(hidden, (s) => seen.push(`b${s}`))
    expect(seen).toEqual(['atrue'])
    a()
    b()
  })

  it('stops calling after unsubscribe (twice is safe) and forgets the element when nobody listens', () => {
    const target = el()
    let calls = 0
    const stop = subscribeReveal(target, () => calls++)
    expect(revealSubscribers(target)).toBe(1)
    stop()
    stop()
    emitReveal(target, true)
    expect(calls).toBe(0)
    expect(revealSubscribers(target)).toBe(0)
  })

  it('lets a subscriber leave inside its own callback without skipping the others', () => {
    const target = el()
    const seen: string[] = []
    const stopA: () => void = subscribeReveal(target, () => {
      seen.push('a')
      stopA()
    })
    const stopB = subscribeReveal(target, () => seen.push('b'))
    emitReveal(target, true)
    emitReveal(target, false)
    expect(seen).toEqual(['a', 'b', 'b'])
    stopB()
  })
})

describe('scrubKind', () => {
  it('reads sticky from data-scrub and quiet from the presence of data-scrub-quiet', () => {
    expect(scrubKind({ scrub: '' })).toEqual({ sticky: false, quiet: false })
    expect(scrubKind({ scrub: 'sticky' })).toEqual({ sticky: true, quiet: false })
    expect(scrubKind({ scrub: '', scrubQuiet: '' })).toEqual({ sticky: false, quiet: true })
    expect(scrubKind({ scrub: 'sticky', scrubQuiet: '' })).toEqual({ sticky: true, quiet: true })
  })
})

describe('scrubProps', () => {
  it('writes --p and --v, and --pin only on a sticky element', () => {
    expect(scrubProps({ sticky: false, quiet: false }, 0.25, 0.5, 3)).toEqual([
      ['--p', '0.25'],
      ['--v', '3'],
    ])
    expect(scrubProps({ sticky: true, quiet: false }, 0.25, 0.5, -2)).toEqual([
      ['--p', '0.25'],
      ['--pin', '0.5'],
      ['--v', '-2'],
    ])
  })
  it('writes nothing on a quiet element, sticky or not', () => {
    expect(scrubProps({ sticky: false, quiet: true }, 0.25, 0.5, 3)).toEqual([])
    expect(scrubProps({ sticky: true, quiet: true }, 0.25, 0.5, 3)).toEqual([])
  })
})

describe('readThenWrite', () => {
  it('measures every item before writing to any, and hands each write its own measurement', () => {
    const log: string[] = []
    readThenWrite(
      new Set(['a', 'b', 'c']),
      (x) => (log.push(`read ${x}`), x.toUpperCase()),
      (x, v) => log.push(`write ${x}=${v}`),
    )
    expect(log).toEqual(['read a', 'read b', 'read c', 'write a=A', 'write b=B', 'write c=C'])
  })
  it('does nothing for no items', () => {
    let calls = 0
    readThenWrite([], () => calls++, () => calls++)
    expect(calls).toBe(0)
  })
})
