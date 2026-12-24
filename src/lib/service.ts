import { unstable_cache } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'

/** How long one load may take before it counts as a failure. Callers also pass
 * `AbortSignal.timeout(SERVICE_TIMEOUT_MS)` to `fetch` so the request itself is cancelled. */
export const SERVICE_TIMEOUT_MS = 5000

type Options<T> = {
  /** Checks the loaded value's shape; a value that fails counts as a failed load (never stored). */
  isValid?: (value: unknown) => value is T
}

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('service timed out')), SERVICE_TIMEOUT_MS)
  })
  try {
    return await Promise.race([work, timeout])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Reads an outside service (GitHub, Spotify) through Next's data cache (`unstable_cache`, tag `key`,
 * refreshed every `seconds`). `load` throws on any failure. The returned function never throws:
 *
 * - first good load: its value, stored;
 * - later, once stale: the stored value at once, refreshed in the background; if that refresh fails
 *   the old value stays and keeps being served, and the next request tries again (measured on a real
 *   `next build` + `next start` of Next 16.5.3, Task 1 of plan 3; see docs/HANDOFF.md);
 * - nothing stored and the load fails (a new deploy with the service down): `null`, so the caller
 *   hides its block. A failure is never stored.
 *
 * Next logs a failed background refresh with the error's message, so a `load` must never put a token
 * or other secret in an error message.
 *
 * A `load` may use only environment variables and `fetch`, never `headers()`, `cookies()` or other
 * request data (Next refuses those inside a cache). Next's own control-flow errors (not found,
 * dynamic usage and the like, which carry a `digest`) are rethrown, never turned into `null`.
 *
 * `key` is also the cache tag; the service tags are `SERVICE_TAGS` in services-types.ts and must stay
 * apart from the Sanity tags in tags.ts.
 */
export function cachedService<T>(
  key: string,
  load: () => Promise<T>,
  seconds: number,
  options: Options<T> = {},
): () => Promise<T | null> {
  const { isValid } = options
  const cached = unstable_cache(
    async (): Promise<T> => {
      const value = await withTimeout(load())
      if (isValid && !isValid(value)) throw new Error(`service ${key} answered in the wrong shape`)
      return value
    },
    ['service', key],
    { revalidate: seconds, tags: [key] },
  )
  return async () => {
    try {
      return await cached()
    } catch (error) {
      unstable_rethrow(error)
      return null
    }
  }
}
