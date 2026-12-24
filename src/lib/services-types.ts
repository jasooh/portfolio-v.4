/** Plain data from the outside services (plan 3). Sections receive these, never the raw answers.
 * Tasks 2 to 6 import Commits, Song and Songs from here: do not redefine them elsewhere. */

/** The data cache tags (and `cachedService` keys) of the services. They must never match a Sanity
 * tag in src/lib/tags.ts, or a publish would refresh them (tests/unit/services-tags.test.ts). */
export const SERVICE_TAGS = ['commits', 'songs'] as const

/** Weekly GitHub contributions. `start` is a UTC date `YYYY-MM-DD`; `months` are the last 12
 * calendar months (`month` = `YYYY-MM`). */
export type Commits = {
  total: number
  weeks: { start: string; total: number }[]
  months: { month: string; total: number }[]
  sentence: string
}

/** One Spotify track. `playedAt` is an ISO time (UTC); `cover` is null when the track has none. */
export type Song = {
  title: string
  artist: string
  cover: string | null
  url: string
  playedAt: string
}

export type Songs = { current: Song | null; before: Song[] }
