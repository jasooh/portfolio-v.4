import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A small model of Next's data cache: a good value is kept for `revalidate` seconds and a failure is
// never stored (service.test.ts models the stale-while-refreshing part). Nothing here reaches
// Spotify; every request goes to a fake fetch.
const store = vi.hoisted(() => new Map<string, { value: unknown; at: number }>())
vi.mock('next/cache', () => ({
  unstable_cache:
    (fn: () => Promise<unknown>, keyParts: string[], opts: { revalidate: number }) => async () => {
      const key = keyParts.join('|')
      const entry = store.get(key)
      if (entry && Date.now() - entry.at < opts.revalidate * 1000) return entry.value
      const value = await fn()
      store.set(key, { value, at: Date.now() })
      return value
    },
}))

const route = await import('@/app/api/song/route')
const { GET } = route
const { SPOTIFY_TOKEN_URL, SPOTIFY_RECENT_URL } = await import('@/lib/spotify')

const CLIENT_ID = 'clientIDqq11fake'
const CLIENT_SECRET = 'clientSECRETqq22fake'
const REFRESH = 'refreshTOKENqq33fake'
const ACCESS = 'accessTOKENqq44fake'
const NEW_REFRESH = 'newREFRESHqq55fake'
const FORBIDDEN = ['access_token', 'refresh_token', CLIENT_SECRET, REFRESH, ACCESS, NEW_REFRESH]
const SONG_KEYS = ['artist', 'cover', 'playedAt', 'title', 'url']

const json = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const item = (id: string, minute: number) => ({
  played_at: `2026-12-24T03:${String(minute).padStart(2, '0')}:00.000Z`,
  track: {
    type: 'track',
    id,
    name: `Song ${id}`,
    is_local: false,
    popularity: 12,
    preview_url: `https://p.scdn.co/${ACCESS}`,
    artists: [{ name: `Artist ${id}`, id: 'x', uri: 'spotify:artist:x' }],
    album: { name: 'Album', images: [{ url: `https://i.scdn.co/image/${id}`, width: 300, height: 300 }] },
    external_urls: { spotify: `https://open.spotify.com/track/${id}` },
  },
})

let upstream: string[]
function fakeSpotify(token: () => Response, recent: () => Response) {
  upstream = []
  vi.stubGlobal('fetch', (async (url: string | URL | Request) => {
    upstream.push(String(url))
    if (String(url) === SPOTIFY_TOKEN_URL) return token()
    if (String(url) === SPOTIFY_RECENT_URL) return recent()
    throw new Error('unexpected address')
  }) as typeof fetch)
}
const tokenOk = () => json(200, { access_token: ACCESS, token_type: 'Bearer', expires_in: 3600, refresh_token: NEW_REFRESH })
const recentOk = () => json(200, { items: ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => item(id, 59 - i)), next: null })

async function call() {
  const res = await GET()
  const text = await res.text()
  const headers = [...res.headers.entries()].map(([k, v]) => `${k}: ${v}`).join('\n')
  return { res, text, headers, body: JSON.parse(text) as Record<string, unknown> }
}

function expectNoLeak({ text, headers }: { text: string; headers: string }) {
  for (const s of FORBIDDEN) {
    expect(text).not.toContain(s)
    expect(headers).not.toContain(s)
  }
}

function expectOnlySongFields(body: Record<string, unknown>) {
  expect(Object.keys(body).sort()).toEqual(['before', 'current'])
  const songs = [body.current, ...(body.before as unknown[])].filter(Boolean) as Record<string, unknown>[]
  for (const song of songs) expect(Object.keys(song).sort()).toEqual(SONG_KEYS)
}

beforeEach(() => {
  store.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'))
  vi.stubEnv('CONTENT_SOURCE', '')
  vi.stubEnv('VERCEL_ENV', 'production')
  vi.stubEnv('SPOTIFY_CLIENT_ID', CLIENT_ID)
  vi.stubEnv('SPOTIFY_CLIENT_SECRET', CLIENT_SECRET)
  vi.stubEnv('SPOTIFY_REFRESH_TOKEN', REFRESH)
  fakeSpotify(tokenOk, recentOk)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('GET /api/song', () => {
  it('answers the songs as JSON with the shared 5-minute cache header', async () => {
    const { res, body } = await call()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/^application\/json/)
    expect(res.headers.get('cache-control')).toBe('public, s-maxage=300, stale-while-revalidate=3600')
    expect(body.current).toEqual({
      title: 'Song a',
      artist: 'Artist a',
      cover: 'https://i.scdn.co/image/a',
      url: 'https://open.spotify.com/track/a',
      playedAt: '2026-12-24T03:59:00.000Z',
    })
    expect((body.before as { title: string }[]).map((s) => s.title)).toEqual(['Song b', 'Song c', 'Song d', 'Song e'])
    expectOnlySongFields(body)
  })

  it('never puts a secret or token in the headers or body', async () => {
    expectNoLeak(await call())
  })

  it('answers exactly {"current":null,"before":[]} with 200 when nothing is available', async () => {
    const empty = '{"current":null,"before":[]}'
    const check = async () => {
      store.clear()
      const r = await call()
      expect(r.res.status).toBe(200)
      expect(r.text).toBe(empty)
      expect(r.res.headers.get('cache-control')).toBe('public, s-maxage=300, stale-while-revalidate=3600')
      expectNoLeak(r)
    }
    // Revoked login, rate limit, Spotify down, no plays, and production without the variables.
    fakeSpotify(() => json(400, { error: 'invalid_grant', error_description: `bad ${REFRESH}` }), recentOk)
    await check()
    fakeSpotify(() => json(429, {}), recentOk)
    await check()
    fakeSpotify(tokenOk, () => json(500, `<html>${ACCESS}</html>`))
    await check()
    fakeSpotify(tokenOk, () => json(200, { items: [] }))
    await check()
    vi.stubEnv('SPOTIFY_REFRESH_TOKEN', '')
    await check()
  })

  it('keeps only the fields of Song even when the stored songs carry more', async () => {
    vi.stubEnv('CONTENT_SOURCE', 'fixture')
    const fixture = await import('../fixtures/content')
    const songs = fixture.songs as { current: unknown; before: unknown[] }
    const original = { ...songs, before: [...songs.before] }
    songs.current = { ...fixture.songs.current!, secret: REFRESH, access_token: ACCESS }
    songs.before.push({ ...fixture.songs.before[0], refresh_token: NEW_REFRESH })
    let r: Awaited<ReturnType<typeof call>>
    try {
      r = await call()
    } finally {
      Object.assign(songs, original)
    }
    expect((r.body.current as { title: string }).title).toBe(fixture.songs.current!.title)
    expect(r.body.before).toHaveLength(4) // capped at 4 here too
    expectOnlySongFields(r.body)
    expectNoLeak(r)
  })

  it('asks Spotify at most once per 5-minute window however often it is called', async () => {
    for (let i = 0; i < 50; i++) await call()
    expect(upstream).toEqual([SPOTIFY_TOKEN_URL, SPOTIFY_RECENT_URL])
    vi.advanceTimersByTime(299_000)
    for (let i = 0; i < 50; i++) await call()
    expect(upstream).toHaveLength(2)
    vi.advanceTimersByTime(2_000)
    await call()
    expect(upstream).toHaveLength(4)
  })

  it('is read-only and rendered per request (the cache header does the sharing)', () => {
    const methods = Object.keys(route).filter((k) => /^[A-Z]+$/.test(k))
    expect(methods).toEqual(['GET'])
    expect(route.dynamic).toBe('force-dynamic')
  })
})
