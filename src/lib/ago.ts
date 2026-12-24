const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`

/**
 * How long ago a song was played, in words, for the Spotify block: `just now` under a minute,
 * `N minute(s) ago` under 60 minutes, `N hour(s) ago` under 48 hours, else `N day(s) ago` (whole
 * units, rounded down; singular for 1). A time in the future (a visitor's clock behind the server's)
 * or one that cannot be read gives `just now`. `playedAt` is the stored ISO time (UTC); `now` is the
 * visitor's clock, so this runs in the browser only (the page is cached for hours).
 */
export function ago(playedAt: string, now: number): string {
  const ms = now - Date.parse(playedAt)
  if (!(ms >= MINUTE)) return 'just now'
  if (ms < HOUR) return count(Math.floor(ms / MINUTE), 'minute')
  if (ms < 48 * HOUR) return count(Math.floor(ms / HOUR), 'hour')
  return count(Math.floor(ms / DAY), 'day')
}
