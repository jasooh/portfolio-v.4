/** Plain data from the outside services (plan 3). Sections receive these, never the raw answers. */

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
