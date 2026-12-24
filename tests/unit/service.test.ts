import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A stand-in for Next's unstable_cache that behaves as the Task 1 spike measured on a real
// `next build` + `next start` (16.5.3): a missing entry runs the loader in the foreground and a
// throw reaches the caller (nothing is stored); a fresh entry is returned as is; a stale entry is
// returned at once while the loader runs again in the background, and a throw there is swallowed
// and leaves the old entry in place (so the next request tries again).
type Entry = { value: unknown; at: number }
const store = vi.hoisted(() => new Map<string, Entry>())
const calls = vi.hoisted(() => [] as { keyParts: string[]; revalidate: number; tags: string[] }[])
vi.mock('next/cache', () => ({
  unstable_cache:
    (fn: () => Promise<unknown>, keyParts: string[], opts: { revalidate: number; tags: string[] }) =>
    async () => {
      calls.push({ keyParts, ...opts })
      const key = keyParts.join('|')
      const entry = store.get(key)
      if (!entry) {
        const value = await fn()
        store.set(key, { value, at: Date.now() })
        return value
      }
      if (Date.now() - entry.at >= opts.revalidate * 1000) {
        void fn().then(
          (value) => store.set(key, { value, at: Date.now() }),
          () => {},
        )
      }
      return entry.value
    },
}))

const { cachedService, SERVICE_TIMEOUT_MS } = await import('@/lib/service')

// Lets background refreshes settle.
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

beforeEach(() => {
  store.clear()
  calls.length = 0
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('cachedService', () => {
  it('passes the key, tag and refresh time to the data cache', async () => {
    await cachedService('commits', async () => 1, 21600)()
    expect(calls[0]).toEqual({ keyParts: ['service', 'commits'], revalidate: 21600, tags: ['commits'] })
  })

  it('returns the value on the first good load', async () => {
    const read = cachedService('a', async () => ({ n: 1 }), 60)
    expect(await read()).toEqual({ n: 1 })
  })

  it('returns null, never throws, when nothing is cached and the load fails', async () => {
    const read = cachedService('b', async () => {
      throw new Error('upstream 500')
    }, 60)
    await expect(read()).resolves.toBeNull()
  })

  it('keeps serving the last good value when a later refresh fails', async () => {
    let fail = false
    let n = 0
    const read = cachedService('c', async () => {
      if (fail) throw new Error('down')
      return ++n
    }, 60)
    expect(await read()).toBe(1)
    fail = true
    vi.advanceTimersByTime(61_000)
    expect(await read()).toBe(1) // stale value while the refresh runs (and fails)
    await settle()
    vi.advanceTimersByTime(61_000)
    expect(await read()).toBe(1)
    await settle()
    fail = false
    expect(await read()).toBe(1)
    await settle()
    expect(await read()).toBe(2) // the service came back
  })

  it('does not cache a failure: the next call tries again', async () => {
    let fail = true
    const read = cachedService('d', async () => {
      if (fail) throw new Error('down')
      return 'ok'
    }, 60)
    expect(await read()).toBeNull()
    fail = false
    expect(await read()).toBe('ok')
  })

  it('counts a value of the wrong shape as a failure', async () => {
    const isValid = (v: unknown): v is { n: number } => typeof (v as { n?: unknown })?.n === 'number'
    const load = vi.fn(async (): Promise<unknown> => ({ n: 'nope' }))
    const read = cachedService('e', load as () => Promise<{ n: number }>, 60, { isValid })
    expect(await read()).toBeNull()
    expect(store.size).toBe(0) // the bad value was not stored
    load.mockResolvedValueOnce({ n: 3 })
    expect(await read()).toEqual({ n: 3 })
  })

  it('keeps the last good value when a refresh returns the wrong shape', async () => {
    const isValid = (v: unknown): v is number => typeof v === 'number'
    let next: unknown = 5
    const read = cachedService('f', async () => next as number, 60, { isValid })
    expect(await read()).toBe(5)
    next = { broken: true }
    vi.advanceTimersByTime(61_000)
    expect(await read()).toBe(5)
    await settle()
    expect(await read()).toBe(5)
  })

  it('counts a load that hangs past 5 seconds as a failure', async () => {
    expect(SERVICE_TIMEOUT_MS).toBe(5000)
    const read = cachedService('g', () => new Promise<number>(() => {}), 60)
    let result: number | null | undefined
    const pending = read().then((r) => (result = r))
    await vi.advanceTimersByTimeAsync(4999)
    expect(result).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    await pending
    expect(result).toBeNull()
  })

  it('counts a loader aborted by AbortSignal.timeout as a failure', async () => {
    const read = cachedService('h', async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    }, 60)
    expect(await read()).toBeNull()
  })

  it("rethrows Next's own control-flow errors instead of hiding them", async () => {
    const dynamic = Object.assign(new Error('Dynamic server usage'), { digest: 'DYNAMIC_SERVER_USAGE' })
    await expect(cachedService('j', async () => Promise.reject(dynamic), 60)()).rejects.toBe(dynamic)
    const notFound = Object.assign(new Error('NEXT_HTTP_ERROR_FALLBACK;404'), {
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    })
    await expect(cachedService('k', async () => Promise.reject(notFound), 60)()).rejects.toBe(notFound)
  })

  it('returns null even when the data cache itself throws', async () => {
    store.set('service|i', { value: 1, at: Date.now() })
    const spy = vi.spyOn(store, 'get').mockImplementation(() => {
      throw new Error('cache broken')
    })
    expect(await cachedService('i', async () => 2, 60)()).toBeNull()
    spy.mockRestore()
  })
})
