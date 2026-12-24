import { describe, expect, it } from 'vitest'
import { sampleCommits, sampleSongs } from '@/lib/sample'

const DAY = 86_400_000

describe('sampleCommits', () => {
  it('has at least 26 weeks, a week apart, ending in the last month', () => {
    const { weeks } = sampleCommits
    expect(weeks.length).toBeGreaterThanOrEqual(26)
    for (const w of weeks) expect(w.start).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (let i = 1; i < weeks.length; i++) {
      expect(Date.parse(weeks[i].start) - Date.parse(weeks[i - 1].start)).toBe(7 * DAY)
    }
    expect(Date.parse('2026-12-24') - Date.parse(weeks.at(-1)!.start)).toBeLessThan(31 * DAY)
  })

  it('has 12 calendar months in order whose totals add up to the total', () => {
    const { months, total } = sampleCommits
    expect(months).toHaveLength(12)
    for (const m of months) expect(m.month).toMatch(/^\d{4}-\d{2}$/)
    expect(months.map((m) => m.month)).toEqual([...months.map((m) => m.month)].sort())
    expect(months.reduce((s, m) => s + m.total, 0)).toBe(total)
    expect(sampleCommits.weeks.reduce((s, w) => s + w.total, 0)).toBe(total)
  })

  it('has a sentence that names the total and the two busiest months', () => {
    const { months, total, sentence } = sampleCommits
    expect(sentence).toBe(`${total} contributions in the last 12 months, most of them in October and November.`)
    const top = [...months].sort((a, b) => b.total - a.total)
    expect(top.slice(0, 2).map((m) => m.month).sort()).toEqual(['2026-10', '2026-11'])
    expect(top[0].total * 2).toBeLessThanOrEqual(total)
    expect((top[0].total + top[1].total) * 2).toBeGreaterThan(total)
  })
})

describe('sampleSongs', () => {
  it('has a current song and earlier ones with every field of Song', () => {
    const songs = [sampleSongs.current!, ...sampleSongs.before]
    expect(sampleSongs.current).not.toBeNull()
    expect(sampleSongs.before.length).toBeGreaterThan(0)
    for (const s of songs) {
      expect(Object.keys(s).sort()).toEqual(['artist', 'cover', 'playedAt', 'title', 'url'])
      expect(s.title.length).toBeGreaterThan(0)
      expect(s.artist.length).toBeGreaterThan(0)
      expect(s.url).toMatch(/^https:\/\/open\.spotify\.com\//)
      expect(new Date(s.playedAt).toISOString()).toBe(s.playedAt)
    }
  })

  it('lists songs newest first', () => {
    const times = [sampleSongs.current!, ...sampleSongs.before].map((s) => Date.parse(s.playedAt))
    expect(times).toEqual([...times].sort((a, b) => b - a))
  })
})
