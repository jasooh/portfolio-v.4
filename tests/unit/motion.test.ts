import { afterEach, describe, expect, it, vi } from 'vitest'
import { rafLoop } from '@/lib/motion'

// A fake requestAnimationFrame: frames only run when the test calls step().
function fakeRaf() {
  let queue = new Map<number, FrameRequestCallback>()
  let next = 1
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    queue.set(next, cb)
    return next++
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id))
  return {
    step(t: number) {
      const due = queue
      queue = new Map()
      for (const cb of due.values()) cb(t)
    },
    pending: () => queue.size,
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('rafLoop', () => {
  it('calls back once per frame with the frame time until stopped', () => {
    const raf = fakeRaf()
    const seen: number[] = []
    const stop = rafLoop((t) => seen.push(t))
    raf.step(16)
    raf.step(32)
    expect(seen).toEqual([16, 32])
    stop()
    raf.step(48)
    expect(seen).toEqual([16, 32])
    expect(raf.pending()).toBe(0)
  })

  it('can be stopped from inside its own callback', () => {
    const raf = fakeRaf()
    let calls = 0
    const stop = rafLoop(() => {
      calls++
      stop()
    })
    raf.step(16)
    raf.step(32)
    expect(calls).toBe(1)
    expect(raf.pending()).toBe(0)
  })

  it('is safe to stop twice', () => {
    fakeRaf()
    const stop = rafLoop(() => {})
    stop()
    expect(() => stop()).not.toThrow()
  })
})
