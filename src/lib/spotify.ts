import { SERVICE_TIMEOUT_MS } from './service'
import type { Song, Songs } from './services-types'

export const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token'
export const SPOTIFY_RECENT_URL = 'https://api.spotify.com/v1/me/player/recently-played?limit=10'

/** How many earlier songs the block lists. */
const BEFORE = 4
/** The cover size the block wants; the nearest one Spotify has is picked. */
const COVER_PX = 300

const NOTHING = (): Songs => ({ current: null, before: [] })

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const isHttps = (v: unknown): v is string => typeof v === 'string' && v.startsWith('https://')
/** Only Spotify's own song pages, so a link on the page can never be another address. */
const isSpotifyUrl = (v: unknown): v is string => typeof v === 'string' && v.startsWith('https://open.spotify.com/')

/** The picture nearest to 300 px wide (a tie takes the larger); one of unknown size only when it is the
 * only usable one. Null when there is none. */
function pickCover(images: unknown): string | null {
  if (!Array.isArray(images)) return null
  let best: { url: string; gap: number; width: number } | null = null
  for (const image of images) {
    if (!isObject(image) || !isHttps(image.url)) continue
    const width = typeof image.width === 'number' && image.width > 0 ? image.width : null
    const gap = width === null ? Infinity : Math.abs(width - COVER_PX)
    const w = width ?? 0
    if (!best || gap < best.gap || (gap === best.gap && w > best.width)) best = { url: image.url, gap, width: w }
  }
  return best?.url ?? null
}

function artistNames(artists: unknown): string {
  if (!Array.isArray(artists)) return ''
  return artists
    .map((a) => (isObject(a) && typeof a.name === 'string' ? a.name.trim() : ''))
    .filter(Boolean)
    .join(', ')
}

/** One played item as a Song with a key for spotting repeats, or null when it is not a playable
 * Spotify track (a podcast episode, a local file, a malformed item). */
function toSong(item: unknown): { key: string; song: Song } | null {
  if (!isObject(item) || !isObject(item.track)) return null
  const track = item.track
  if (track.type !== 'track' || track.is_local === true) return null
  const url = isObject(track.external_urls) ? track.external_urls.spotify : undefined
  if (!isSpotifyUrl(url)) return null
  if (typeof track.name !== 'string' || track.name.trim() === '') return null
  if (typeof item.played_at !== 'string') return null
  const time = Date.parse(item.played_at)
  if (Number.isNaN(time)) return null
  return {
    key: typeof track.id === 'string' && track.id ? track.id : url,
    song: {
      title: track.name,
      artist: artistNames(track.artists),
      cover: pickCover(isObject(track.album) ? track.album.images : undefined),
      url,
      playedAt: new Date(time).toISOString(),
    },
  }
}

/**
 * Turns Spotify's recently-played answer (newest first) into the songs the block shows. Pure. Keeps
 * tracks only, drops a track played again right after itself (keeping the latest play), joins artist
 * names with ", ", picks the 300 px cover (or the nearest size, null when none). An empty or
 * malformed answer gives `{ current: null, before: [] }`.
 */
export function toSongs(recentlyPlayed: unknown): Songs {
  if (!isObject(recentlyPlayed) || !Array.isArray(recentlyPlayed.items)) return NOTHING()
  const songs: Song[] = []
  let lastKey: string | null = null
  for (const item of recentlyPlayed.items) {
    const found = toSong(item)
    if (!found) continue
    if (found.key === lastKey) continue
    lastKey = found.key
    songs.push(found.song)
    if (songs.length > BEFORE) break
  }
  const [current = null, ...before] = songs
  return { current, before }
}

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

/** A copy with only the fields of Song, at most 4 earlier songs (what /api/song may send). */
export function onlySongFields(songs: Songs | null): Songs {
  if (!songs) return NOTHING()
  const pick = ({ title, artist, cover, url, playedAt }: Song): Song => ({ title, artist, cover, url, playedAt })
  return { current: songs.current ? pick(songs.current) : null, before: songs.before.slice(0, BEFORE).map(pick) }
}

// Error messages carry only fixed words, status numbers and an error's name: Next logs a failed
// background refresh with the message, and Spotify's answers can echo the token or the secret.

async function request(what: string, fetchImpl: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(SERVICE_TIMEOUT_MS) })
  } catch (error) {
    const kind = error instanceof Error ? error.name : 'unknown'
    throw new Error(`spotify ${what} request failed (${kind})`)
  }
}

async function readJson(what: string, res: Response): Promise<unknown> {
  try {
    return await res.json()
  } catch {
    throw new Error(`spotify ${what} answered without JSON`)
  }
}

/** Swaps the long-lived refresh token for an access token (good for an hour). */
async function fetchAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string,
  fetchImpl: typeof fetch,
): Promise<string> {
  const res = await request('token', fetchImpl, SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }).toString(),
  })
  if (res.status !== 200) {
    // A revoked or expired login is worth naming in the log (run `npm run spotify:login` again);
    // the name is our own fixed word, never Spotify's text.
    if (res.status === 400) {
      const body = await res.json().catch(() => null)
      if (isObject(body) && body.error === 'invalid_grant') {
        throw new Error('spotify refused the refresh token (invalid_grant)')
      }
    }
    throw new Error(`spotify token answered ${res.status}`)
  }
  const body = await readJson('token', res)
  // Spotify may send a new refresh token too; it is ignored (the stored one keeps working).
  if (!isObject(body) || typeof body.access_token !== 'string' || body.access_token === '') {
    throw new Error('spotify token answer had no access token')
  }
  return body.access_token
}

async function fetchRecentlyPlayed(accessToken: string, fetchImpl: typeof fetch): Promise<unknown> {
  const res = await request('recently-played', fetchImpl, SPOTIFY_RECENT_URL, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (res.status !== 200) throw new Error(`spotify recently-played answered ${res.status}`)
  const body = await readJson('recently-played', res)
  // A body without an item list is a broken answer, not "nothing played": it must not replace a good copy.
  if (!isObject(body) || !Array.isArray(body.items)) throw new Error('spotify recently-played answered without items')
  return body
}

type SpotifyEnv = Record<string, string | undefined>

/** True when all three Spotify variables are set. */
export const hasSpotify = (env: SpotifyEnv = process.env) =>
  Boolean(env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET && env.SPOTIFY_REFRESH_TOKEN)

/**
 * The data cache's loader: logs in with the refresh token, reads the last 10 plays and turns them
 * into Songs. Throws on any failure (a missing variable, `invalid_grant`, 429, a timeout after 5 s,
 * an answer in the wrong shape). Uses only `env` and `fetch`.
 */
export async function loadSongs(env: SpotifyEnv = process.env, fetchImpl: typeof fetch = fetch): Promise<Songs> {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = env
  if (!id || !secret || !refresh) throw new Error('spotify is not configured')
  const accessToken = await fetchAccessToken(id, secret, refresh, fetchImpl)
  return toSongs(await fetchRecentlyPlayed(accessToken, fetchImpl))
}
