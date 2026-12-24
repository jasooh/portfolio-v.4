import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { sampleSongs } from '@/lib/sample'

// The data cache is a pass-through here: service.test.ts covers its behaviour (a failed refresh
// keeps the last good copy). Nothing in this file reaches Spotify; every request goes to a fake fetch.
vi.mock('next/cache', () => ({
  unstable_cache: (fn: () => Promise<unknown>) => fn,
}))

const { toSongs, isSongs, loadSongs, SPOTIFY_TOKEN_URL, SPOTIFY_RECENT_URL } = await import('@/lib/spotify')
const { getSongs } = await import('@/lib/services')
const fixture = await import('../fixtures/content')

// Distinctive fake values, so a leak is easy to find.
const CLIENT_ID = 'clientIDzz11fake'
const CLIENT_SECRET = 'clientSECRETzz22fake'
const REFRESH = 'refreshTOKENzz33fake'
const ACCESS = 'accessTOKENzz44fake'
const NEW_REFRESH = 'newREFRESHzz55fake'
const ENV = { SPOTIFY_CLIENT_ID: CLIENT_ID, SPOTIFY_CLIENT_SECRET: CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN: REFRESH }
const SECRETS = [CLIENT_SECRET, REFRESH, ACCESS, NEW_REFRESH, 'access_token', 'refresh_token']

const image = (size: number | null) => ({ url: `https://i.scdn.co/image/${size}`, width: size, height: size })

type TrackOpts = { id?: string; name?: string; artists?: unknown; images?: unknown; playedAt?: string }
let minute = 59
/** One recently-played item, a minute older than the last one made. */
function track({ id = 'a', name = `Song ${id}`, artists, images, playedAt }: TrackOpts = {}) {
  const at = playedAt ?? `2026-12-24T03:${String(minute--).padStart(2, '0')}:00.000Z`
  return {
    played_at: at,
    context: null,
    track: {
      type: 'track',
      id,
      name,
      is_local: false,
      popularity: 80,
      preview_url: 'https://p.scdn.co/mp3-preview/x',
      artists: artists === undefined ? [{ name: `Artist ${id}`, id: 'ar' }] : artists,
      album: { name: 'Album', images: images === undefined ? [image(640), image(300), image(64)] : images },
      external_urls: { spotify: `https://open.spotify.com/track/${id}` },
      uri: `spotify:track:${id}`,
    },
  }
}
const episode = () => ({
  played_at: '2026-12-24T04:00:00.000Z',
  track: {
    type: 'episode',
    id: 'ep',
    name: 'A podcast',
    show: { name: 'Show' },
    images: [image(300)],
    external_urls: { spotify: 'https://open.spotify.com/episode/ep' },
  },
})
const localFile = () => ({
  played_at: '2026-12-24T04:01:00.000Z',
  track: {
    type: 'track',
    id: null,
    name: 'my-rip.mp3',
    is_local: true,
    artists: [{ name: 'Someone' }],
    album: { images: [] },
    external_urls: {},
    uri: 'spotify:local:::my-rip.mp3:200',
  },
})

beforeEach(() => {
  minute = 59
})

describe('toSongs', () => {
  it('turns a recently-played answer into the current song and the ones before it', () => {
    const songs = toSongs({ items: [track({ id: 'a' }), track({ id: 'b' })] })
    expect(songs).toEqual({
      current: {
        title: 'Song a',
        artist: 'Artist a',
        cover: 'https://i.scdn.co/image/300',
        url: 'https://open.spotify.com/track/a',
        playedAt: '2026-12-24T03:59:00.000Z',
      },
      before: [
        {
          title: 'Song b',
          artist: 'Artist b',
          cover: 'https://i.scdn.co/image/300',
          url: 'https://open.spotify.com/track/b',
          playedAt: '2026-12-24T03:58:00.000Z',
        },
      ],
    })
  })

  it('keeps only the fields of Song', () => {
    const { current, before } = toSongs({ items: [track({ id: 'a' }), track({ id: 'b' })] })
    for (const song of [current!, ...before]) {
      expect(Object.keys(song).sort()).toEqual(['artist', 'cover', 'playedAt', 'title', 'url'])
    }
  })

  it('skips a podcast episode and a local file', () => {
    const songs = toSongs({ items: [episode(), localFile(), track({ id: 'a' }), episode(), track({ id: 'b' })] })
    expect(songs.current?.url).toBe('https://open.spotify.com/track/a')
    expect(songs.before.map((s) => s.url)).toEqual(['https://open.spotify.com/track/b'])
  })

  it('collapses a track played several times in a row, keeping the latest play', () => {
    const songs = toSongs({
      items: [track({ id: 'a' }), track({ id: 'a' }), track({ id: 'a' }), track({ id: 'b' }), track({ id: 'a' })],
    })
    expect(songs.current).toMatchObject({ url: 'https://open.spotify.com/track/a', playedAt: '2026-12-24T03:59:00.000Z' })
    expect(songs.before.map((s) => s.title)).toEqual(['Song b', 'Song a']) // not consecutive: kept
  })

  it('collapses repeats with a podcast between them', () => {
    const songs = toSongs({ items: [track({ id: 'a' }), episode(), track({ id: 'a' }), track({ id: 'b' })] })
    expect([songs.current, ...songs.before].map((s) => s?.title)).toEqual(['Song a', 'Song b'])
  })

  it('caps the earlier songs at 4', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((id) => track({ id }))
    const songs = toSongs({ items })
    expect(songs.current?.title).toBe('Song a')
    expect(songs.before.map((s) => s.title)).toEqual(['Song b', 'Song c', 'Song d', 'Song e'])
  })

  it('gives a null cover when the album has no pictures or none in the right shape', () => {
    for (const images of [[], null, 'nope', [{ width: 300 }], [{ url: 'javascript:alert(1)', width: 300 }]]) {
      expect(toSongs({ items: [track({ images })] }).current?.cover).toBeNull()
    }
    const noAlbum = track()
    delete (noAlbum.track as Partial<typeof noAlbum.track>).album
    expect(toSongs({ items: [noAlbum] }).current?.cover).toBeNull()
  })

  it('picks the 300 px cover, or the nearest size', () => {
    const pick = (images: unknown) => toSongs({ items: [track({ images })] }).current?.cover
    expect(pick([image(640), image(300), image(64)])).toBe('https://i.scdn.co/image/300')
    expect(pick([image(640), image(64)])).toBe('https://i.scdn.co/image/64')
    expect(pick([image(640), image(200)])).toBe('https://i.scdn.co/image/200')
    expect(pick([image(64)])).toBe('https://i.scdn.co/image/64')
    expect(pick([image(null)])).toBe('https://i.scdn.co/image/null') // size unknown, still a picture
    expect(pick([image(null), image(640)])).toBe('https://i.scdn.co/image/640')
  })

  it('joins several artists with a comma and survives a missing artist array', () => {
    const many = track({ artists: [{ name: 'Daft Punk' }, { name: 'Pharrell Williams' }, { name: 'Nile Rodgers' }] })
    expect(toSongs({ items: [many] }).current?.artist).toBe('Daft Punk, Pharrell Williams, Nile Rodgers')
    for (const artists of [null, 'Daft Punk', [], [{ id: 'no-name' }]]) {
      expect(toSongs({ items: [track({ artists })] }).current?.artist).toBe('')
    }
    expect(toSongs({ items: [track({ artists: [{ name: 'A' }, null, { name: 'B' }] })] }).current?.artist).toBe('A, B')
  })

  it('keeps a 100-character title with no spaces whole', () => {
    const name = 'x'.repeat(100)
    expect(toSongs({ items: [track({ name })] }).current?.title).toBe(name)
  })

  it('writes playedAt as an ISO time in UTC and skips an item with a bad time', () => {
    const songs = toSongs({ items: [track({ id: 'z', playedAt: 'yesterday' }), track({ id: 'a', playedAt: '2026-12-24T05:06:07+02:00' })] })
    expect(songs.current).toMatchObject({ title: 'Song a', playedAt: '2026-12-24T03:06:07.000Z' })
    expect(songs.before).toEqual([])
  })

  it('skips a track without a title or a Spotify address', () => {
    const noName = track({ id: 'n' })
    ;(noName.track as { name?: unknown }).name = 42
    const badUrl = track({ id: 'u' })
    badUrl.track.external_urls.spotify = 'javascript:alert(1)'
    const songs = toSongs({ items: [noName, badUrl, track({ id: 'a' })] })
    expect(songs.current?.title).toBe('Song a')
    expect(songs.before).toEqual([])
  })

  it('gives nothing for an empty or malformed answer', () => {
    const nothing = { current: null, before: [] }
    for (const payload of [undefined, null, 'x', 42, [], {}, { items: null }, { items: [] }, { items: [null, 1, 'x', {}] }]) {
      expect(toSongs(payload)).toEqual(nothing)
    }
  })

  it('is pure: the same answer gives the same songs and is left untouched', () => {
    const payload = { items: [track({ id: 'a' }), track({ id: 'a' }), track({ id: 'b' })] }
    const copy = structuredClone(payload)
    expect(toSongs(payload)).toEqual(toSongs(payload))
    expect(payload).toEqual(copy)
  })
})

describe('isSongs', () => {
  it('accepts Songs and refuses other shapes', () => {
    expect(isSongs({ current: null, before: [] })).toBe(true)
    expect(isSongs(sampleSongs)).toBe(true)
    expect(isSongs(fixture.songs)).toBe(true)
    expect(isSongs(null)).toBe(false)
    expect(isSongs({ current: null })).toBe(false)
    expect(isSongs({ current: { title: 'x' }, before: [] })).toBe(false)
    expect(isSongs({ current: null, before: [{ ...sampleSongs.current, cover: 3 }] })).toBe(false)
  })
})

const answer = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })

const tokenOk = () => answer(200, { access_token: ACCESS, token_type: 'Bearer', expires_in: 3600, refresh_token: NEW_REFRESH, scope: 'user-read-recently-played' })
const recentOk = () => answer(200, { items: [track({ id: 'a' }), track({ id: 'b' })], next: null, cursors: null, limit: 10 })

type Call = { url: string; init: RequestInit }
/** A fake fetch: answers the token address with `token` and the recently-played address with `recent`. */
function fakeSpotify(token: () => Response | Promise<Response> = tokenOk, recent: () => Response | Promise<Response> = recentOk) {
  const calls: Call[] = []
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} })
    if (String(url) === SPOTIFY_TOKEN_URL) return token()
    if (String(url) === SPOTIFY_RECENT_URL) return recent()
    throw new Error(`unexpected address ${String(url)}`)
  }) as typeof fetch
  return { impl, calls }
}

async function loadFailure(fake: ReturnType<typeof fakeSpotify>): Promise<Error> {
  const error = await loadSongs(ENV, fake.impl).then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(Error)
  const e = error as Error
  for (const s of SECRETS) {
    expect(e.message).not.toContain(s)
    expect(e.stack ?? '').not.toContain(s)
  }
  return e
}

describe('loadSongs', () => {
  it('exchanges the refresh token, then reads the last 10 plays with the access token', async () => {
    const fake = fakeSpotify()
    const songs = await loadSongs(ENV, fake.impl)
    expect(songs.current?.title).toBe('Song a')
    expect(fake.calls).toHaveLength(2)

    const [token, recent] = fake.calls
    expect(SPOTIFY_TOKEN_URL).toBe('https://accounts.spotify.com/api/token')
    expect(token.url).toBe(SPOTIFY_TOKEN_URL)
    expect(token.init.method).toBe('POST')
    const th = new Headers(token.init.headers)
    expect(th.get('authorization')).toBe(`Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`)
    expect(th.get('content-type')).toBe('application/x-www-form-urlencoded')
    const body = new URLSearchParams(String(token.init.body))
    expect(Object.fromEntries(body)).toEqual({ grant_type: 'refresh_token', refresh_token: REFRESH })
    expect(token.init.signal).toBeInstanceOf(AbortSignal)

    expect(SPOTIFY_RECENT_URL).toBe('https://api.spotify.com/v1/me/player/recently-played?limit=10')
    expect(recent.url).toBe(SPOTIFY_RECENT_URL)
    expect(recent.init.method ?? 'GET').toBe('GET')
    expect(new Headers(recent.init.headers).get('authorization')).toBe(`Bearer ${ACCESS}`)
    expect(recent.init.signal).toBeInstanceOf(AbortSignal)
  })

  it('throws when the refresh token was revoked (400 invalid_grant), without asking for plays', async () => {
    const fake = fakeSpotify(() => answer(400, { error: 'invalid_grant', error_description: `Invalid refresh token ${REFRESH}` }))
    const e = await loadFailure(fake)
    expect(e.message).toMatch(/invalid_grant/)
    expect(e.message).not.toContain('Invalid refresh token')
    expect(fake.calls).toHaveLength(1)
  })

  it('throws on a 429 from either address', async () => {
    const e1 = await loadFailure(fakeSpotify(() => answer(429, { error: 'too many' }, { 'retry-after': '30' })))
    expect(e1.message).toMatch(/429/)
    const e2 = await loadFailure(fakeSpotify(tokenOk, () => answer(429, { error: { status: 429, message: 'rate limit' } })))
    expect(e2.message).toMatch(/429/)
    expect(e2.message).not.toContain('rate limit')
  })

  it('throws on other refusals, a token answer without a token, and answers without JSON', async () => {
    const cases: [() => Response, () => Response][] = [
      [() => answer(401, { error: 'invalid_client', error_description: CLIENT_SECRET }), recentOk],
      [() => answer(500, `<html>${REFRESH}</html>`), recentOk],
      [() => answer(200, { token_type: 'Bearer', refresh_token: NEW_REFRESH }), recentOk],
      [() => answer(200, `not json ${ACCESS}`), recentOk],
      [tokenOk, () => answer(401, { error: { status: 401, message: `The access token ${ACCESS} expired` } })],
      [tokenOk, () => answer(403, { error: { status: 403, message: 'Premium required' } })],
      [tokenOk, () => answer(200, `<html>${ACCESS}</html>`)],
      [tokenOk, () => answer(200, { error: 'no items here' })],
    ]
    for (const [token, recent] of cases) await loadFailure(fakeSpotify(token, recent))
  })

  it('throws on a timeout or a network failure whose message names a secret', async () => {
    const timeout = () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    }
    expect((await loadFailure(fakeSpotify(timeout))).message).toMatch(/TimeoutError/)
    expect((await loadFailure(fakeSpotify(tokenOk, timeout))).message).toMatch(/TimeoutError/)
    await loadFailure(
      fakeSpotify(() => {
        throw new TypeError(`fetch failed: Basic ${CLIENT_SECRET} refresh_token=${REFRESH}`)
      }),
    )
    await loadFailure(
      fakeSpotify(tokenOk, () => {
        throw new TypeError(`fetch failed: Bearer ${ACCESS}`)
      }),
    )
  })

  it('throws when a variable is missing, without asking Spotify', async () => {
    const fake = fakeSpotify()
    for (const name of Object.keys(ENV)) {
      const error = await loadSongs({ ...ENV, [name]: '' }, fake.impl).then(
        () => null,
        (e: unknown) => e,
      )
      expect(error).toBeInstanceOf(Error)
    }
    expect(fake.calls).toHaveLength(0)
  })

  it('gives nothing, not an error, when the plays are only podcasts', async () => {
    const songs = await loadSongs(ENV, fakeSpotify(tokenOk, () => answer(200, { items: [episode(), episode()] })).impl)
    expect(songs).toEqual({ current: null, before: [] })
  })
})

describe('getSongs', () => {
  const realFetch = globalThis.fetch
  let fake: ReturnType<typeof fakeSpotify>

  const stubSpotify = () => {
    for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v)
  }

  beforeEach(() => {
    vi.stubEnv('CONTENT_SOURCE', '')
    vi.stubEnv('VERCEL_ENV', '')
    for (const k of Object.keys(ENV)) vi.stubEnv(k, '')
    fake = fakeSpotify()
    vi.stubGlobal('fetch', fake.impl)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    expect(globalThis.fetch).toBe(realFetch)
  })

  it('serves the fixture songs in fixture builds, without asking Spotify', async () => {
    vi.stubEnv('CONTENT_SOURCE', 'fixture')
    stubSpotify()
    expect(await getSongs()).toEqual(fixture.songs)
    expect(fake.calls).toHaveLength(0)
  })

  it('serves the sample outside production when any variable is missing', async () => {
    expect(await getSongs()).toEqual(sampleSongs)
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('SPOTIFY_CLIENT_ID', CLIENT_ID)
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', CLIENT_SECRET)
    expect(await getSongs()).toEqual(sampleSongs)
    expect(fake.calls).toHaveLength(0)
  })

  it('hides the block (null) in production when any variable is missing', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    expect(await getSongs()).toBeNull()
    vi.stubEnv('SPOTIFY_CLIENT_ID', CLIENT_ID)
    vi.stubEnv('SPOTIFY_REFRESH_TOKEN', REFRESH)
    expect(await getSongs()).toBeNull()
    expect(fake.calls).toHaveLength(0)
  })

  it('reads Spotify when all three are set', async () => {
    // Plays from 24 December 2026 must count as recent whenever this runs (the 30-day rule).
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.parse('2026-12-24T04:00:00.000Z'))
    onTestFinished(() => {
      vi.useRealTimers()
    })
    vi.stubEnv('VERCEL_ENV', 'production')
    stubSpotify()
    const songs = await getSongs()
    expect(fake.calls.map((c) => c.url)).toEqual([SPOTIFY_TOKEN_URL, SPOTIFY_RECENT_URL])
    expect(songs?.current?.title).toBe('Song a')
  })

  it('hides the block (null) when the last play is older than 30 days, as after a revoked login', async () => {
    // A frozen clock, so the fake plays (24 December 2026, 03:xx UTC) are as old as each case needs.
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.stubEnv('VERCEL_ENV', 'production')
      stubSpotify()
      vi.setSystemTime(Date.parse('2027-01-22T00:00:00.000Z'))
      expect((await getSongs())?.current?.title).toBe('Song a')
      vi.setSystemTime(Date.parse('2027-01-24T04:00:00.000Z'))
      expect(await getSongs()).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('returns null, never throws, on invalid_grant or 429 with nothing cached', async () => {
    // With a good copy cached, the data cache keeps serving it instead (service.test.ts).
    vi.stubEnv('VERCEL_ENV', 'production')
    stubSpotify()
    vi.stubGlobal('fetch', fakeSpotify(() => answer(400, { error: 'invalid_grant' })).impl)
    await expect(getSongs()).resolves.toBeNull()
    vi.stubGlobal('fetch', fakeSpotify(() => answer(429, {})).impl)
    await expect(getSongs()).resolves.toBeNull()
    vi.stubGlobal('fetch', fakeSpotify(tokenOk, () => answer(429, {})).impl)
    await expect(getSongs()).resolves.toBeNull()
  })
})

describe('fixture songs', () => {
  it('have a current song and 4 earlier ones, newest first, every field of Song', () => {
    const { current, before } = fixture.songs
    expect(current).not.toBeNull()
    expect(before).toHaveLength(4)
    const all = [current!, ...before]
    for (const s of all) {
      expect(Object.keys(s).sort()).toEqual(['artist', 'cover', 'playedAt', 'title', 'url'])
      expect(new Date(s.playedAt).toISOString()).toBe(s.playedAt)
    }
    const times = all.map((s) => Date.parse(s.playedAt))
    expect(times).toEqual([...times].sort((a, b) => b - a))
  })
})
