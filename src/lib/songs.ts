import type { Song, Songs } from './services-types'

// The Spotify block's rules that do not depend on Spotify's own answer. Pure, and safe in the browser
// (SongLive uses newerSongs), so nothing here may import server code.

/** After this long without a new play the block hides: a revoked login keeps serving its last good
 * copy forever (the data cache), and a song from months ago is not "last played" news. */
export const SONG_MAX_AGE_DAYS = 30
const MAX_AGE_MS = SONG_MAX_AGE_DAYS * 86_400_000
/** How many earlier songs the block lists. */
export const SONGS_BEFORE = 4

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function isSong(v: unknown): v is Song {
  return (
    isObject(v) &&
    typeof v.title === 'string' &&
    typeof v.artist === 'string' &&
    (v.cover === null || typeof v.cover === 'string') &&
    typeof v.url === 'string' &&
    typeof v.playedAt === 'string'
  )
}

/** True for a value in the shape of Songs (the data cache never stores anything else). */
export function isSongs(v: unknown): v is Songs {
  return isObject(v) && (v.current === null || isSong(v.current)) && Array.isArray(v.before) && v.before.every(isSong)
}

/**
 * The songs, or null (the block hides) when there is no current song or it was played more than
 * SONG_MAX_AGE_DAYS before `now`. A time that cannot be read counts as too old; one in the future
 * does not.
 */
export function recentSongs(songs: Songs | null, now: number): Songs | null {
  if (!songs?.current) return null
  const played = Date.parse(songs.current.playedAt)
  if (Number.isNaN(played) || now - played > MAX_AGE_MS) return null
  return songs
}

/** What a link or picture on the page may point at: Spotify's own song pages, https (or inline) pictures. */
const safeSong = (s: Song) =>
  s.url.startsWith('https://open.spotify.com/') &&
  (s.cover === null || s.cover.startsWith('https://') || s.cover.startsWith('data:image/')) &&
  !Number.isNaN(Date.parse(s.playedAt))

const pick = ({ title, artist, cover, url, playedAt }: Song): Song => ({ title, artist, cover, url, playedAt })

/**
 * What the block's refresh may put on screen: `next` (an answer from /api/song, unchecked) when it is
 * in the shape of Songs, every link and picture is safe, and its current song was played later than
 * the one on screen; otherwise null, and the block keeps what it shows. An answer with no current
 * song, the same one, or an older one (a stale copy at the edge) changes nothing. Only the fields of
 * Song and at most SONGS_BEFORE earlier songs are kept.
 */
export function newerSongs(shown: Songs, next: unknown): (Songs & { current: Song }) | null {
  if (!isSongs(next) || !next.current) return null
  const all = [next.current, ...next.before.slice(0, SONGS_BEFORE)]
  if (!all.every(safeSong)) return null
  if (shown.current && Date.parse(next.current.playedAt) <= Date.parse(shown.current.playedAt)) return null
  return { current: pick(next.current), before: next.before.slice(0, SONGS_BEFORE).map(pick) }
}
