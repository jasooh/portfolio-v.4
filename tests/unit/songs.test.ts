import { describe, expect, it } from 'vitest'
import type { Song, Songs } from '@/lib/services-types'
import { isSongs, newerSongs, recentSongs, SONG_MAX_AGE_DAYS } from '@/lib/songs'

// The Spotify block's rules that are not about Spotify's answer (src/lib/songs.ts).
const DAY = 86_400_000
const NOW = Date.parse('2026-12-24T04:00:00.000Z')

const song = (title: string, playedAt: string, extra: Partial<Song> = {}): Song => ({
  title,
  artist: 'Someone',
  cover: null,
  url: `https://open.spotify.com/track/${title}`,
  playedAt,
  ...extra,
})
const songs = (current: Song | null, before: Song[] = []): Songs => ({ current, before })
const iso = (t: number) => new Date(t).toISOString()

describe('recentSongs (the 30-day rule)', () => {
  it('is 30 days', () => {
    expect(SONG_MAX_AGE_DAYS).toBe(30)
  })

  it('keeps songs whose current one was played within 30 days', () => {
    const s = songs(song('a', iso(NOW - 5 * 60_000)), [song('b', iso(NOW - 40 * DAY))])
    expect(recentSongs(s, NOW)).toBe(s)
    const edge = songs(song('a', iso(NOW - 30 * DAY)))
    expect(recentSongs(edge, NOW)).toBe(edge)
  })

  it('hides the block (null) when the current song is older than 30 days, as after a revoked login', () => {
    expect(recentSongs(songs(song('a', iso(NOW - 30 * DAY - 1))), NOW)).toBeNull()
    expect(recentSongs(songs(song('a', iso(NOW - 400 * DAY))), NOW)).toBeNull()
  })

  it('passes nothing on as nothing, and a time it cannot read hides the block', () => {
    expect(recentSongs(null, NOW)).toBeNull()
    expect(recentSongs(songs(null), NOW)).toBeNull()
    expect(recentSongs(songs(song('a', 'yesterday')), NOW)).toBeNull()
  })

  it('keeps a time in the future (a clock that is ahead is not "old")', () => {
    const s = songs(song('a', iso(NOW + 60_000)))
    expect(recentSongs(s, NOW)).toBe(s)
  })
})

describe('newerSongs (what the refresh may put on screen)', () => {
  const shown = songs(song('a', '2026-12-24T03:12:00.000Z'), [song('b', '2026-12-24T03:00:00.000Z')])

  it('takes an answer whose current song was played later', () => {
    const next = songs(song('c', '2026-12-24T03:40:00.000Z'), [song('a', '2026-12-24T03:12:00.000Z')])
    expect(newerSongs(shown, next)).toEqual(next)
  })

  it('takes the same song played again later (only the time changes)', () => {
    const next = songs(song('a', '2026-12-24T03:50:00.000Z'), shown.before)
    expect(newerSongs(shown, next)).toEqual(next)
  })

  it('keeps what is on screen for the same answer, an older one or one with nothing', () => {
    expect(newerSongs(shown, shown)).toBeNull()
    expect(newerSongs(shown, songs(song('z', '2026-12-24T01:00:00.000Z')))).toBeNull()
    expect(newerSongs(shown, songs(null))).toBeNull()
  })

  it('keeps what is on screen for anything not in the shape of Songs', () => {
    for (const bad of [null, undefined, 'x', 42, {}, { current: {} }, { current: null }, { before: [] }]) {
      expect(newerSongs(shown, bad)).toBeNull()
    }
    expect(newerSongs(shown, { current: song('c', 'not a time'), before: [] })).toBeNull()
  })

  it('refuses a link that is not a Spotify song page, or a cover that is not https or a picture', () => {
    const later = '2026-12-24T03:40:00.000Z'
    expect(newerSongs(shown, songs(song('c', later, { url: 'javascript:alert(1)' })))).toBeNull()
    expect(newerSongs(shown, songs(song('c', later, { url: 'https://evil.example/track' })))).toBeNull()
    expect(newerSongs(shown, songs(song('c', later), [song('d', later, { url: 'http://open.spotify.com/x' })]))).toBeNull()
    expect(newerSongs(shown, songs(song('c', later, { cover: 'javascript:x' })))).toBeNull()
    expect(newerSongs(shown, songs(song('c', later, { cover: 'https://i.scdn.co/image/abc' })))).not.toBeNull()
  })

  it('keeps only the fields of Song and at most 4 earlier songs', () => {
    const later = '2026-12-24T03:40:00.000Z'
    const five = ['d', 'e', 'f', 'g', 'h'].map((t) => ({ ...song(t, later), extra: 'x' }))
    const next = newerSongs(shown, { current: { ...song('c', later), secret: 'y' }, before: five })!
    expect(Object.keys(next.current!).sort()).toEqual(['artist', 'cover', 'playedAt', 'title', 'url'])
    expect(next.before).toHaveLength(4)
    expect(Object.keys(next.before[0]).sort()).toEqual(['artist', 'cover', 'playedAt', 'title', 'url'])
  })
})

describe('isSongs', () => {
  it('accepts the shape of Songs and refuses anything else', () => {
    expect(isSongs(songs(null))).toBe(true)
    expect(isSongs(songs(song('a', '2026-12-24T03:12:00.000Z')))).toBe(true)
    expect(isSongs({ current: null })).toBe(false)
    expect(isSongs(null)).toBe(false)
  })
})
