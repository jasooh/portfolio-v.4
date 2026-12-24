import { describe, expect, it } from 'vitest'
import { monthRows, weeksChart } from '@/lib/commitsChart'
import { hasMore } from '@/sections/More'
import type { Commits, Songs } from '@/lib/services-types'
import type { More } from '@/lib/types'

/** `n` Sunday weeks ending on 20 December 2026, with the given totals (oldest first). */
const weeks = (totals: number[]) =>
  totals.map((total, i) => ({
    start: new Date(Date.UTC(2026, 11, 20 - (totals.length - 1 - i) * 7)).toISOString().slice(0, 10),
    total,
  }))

describe('weeksChart', () => {
  it('keeps the last 26 weeks and marks the first 10 as left out on phones', () => {
    const c = weeksChart(weeks(Array.from({ length: 30 }, (_, i) => i + 1)))
    expect(c.bars).toHaveLength(26)
    expect(c.cut).toBe(10)
    expect(c.bars.filter((b) => b.early)).toHaveLength(10)
    expect(c.bars.slice(0, 10).every((b) => b.early)).toBe(true)
    expect(c.bars[0].total).toBe(5)
  })

  it('fewer than 16 weeks: nothing is cut', () => {
    const c = weeksChart(weeks([1, 2, 3]))
    expect(c.bars).toHaveLength(3)
    expect(c.cut).toBe(0)
    expect(c.bars.some((b) => b.early)).toBe(false)
  })

  it('20 weeks: phones leave out the first 4', () => {
    const c = weeksChart(weeks(Array.from({ length: 20 }, () => 1)))
    expect(c.cut).toBe(4)
  })

  it('heights are shares of the busiest shown week, on computers and on phones separately', () => {
    // The busiest of the 26 (90) is among the 10 phones leave out; on phones the busiest is 30.
    const totals = [90, ...Array.from({ length: 24 }, () => 15), 30]
    const c = weeksChart(weeks(totals))
    expect(c.bars[0].h).toBe(1)
    expect(c.bars[25].h).toBeCloseTo(30 / 90)
    expect(c.bars[25].hp).toBe(1)
    expect(c.bars[12].hp).toBeCloseTo(0.5)
    // One red bar for computers, and another for phones because theirs is out of sight there.
    expect(c.bars.filter((b) => b.top).map((b) => b.total)).toEqual([90])
    expect(c.bars.filter((b) => b.topPhone).map((b) => b.total)).toEqual([30])
  })

  it('the busiest week is the same bar on both when it is among the last 16', () => {
    const c = weeksChart(weeks([1, 2, 60, 3]))
    expect(c.bars.findIndex((b) => b.top)).toBe(2)
    expect(c.bars.findIndex((b) => b.topPhone)).toBe(2)
  })

  it('ties pick the latest week; an all-empty chart has no red bar and no NaN', () => {
    const tie = weeksChart(weeks([5, 9, 9, 2]))
    expect(tie.bars.filter((b) => b.top)).toHaveLength(1)
    expect(tie.bars.findIndex((b) => b.top)).toBe(2)
    const none = weeksChart(weeks([0, 0, 0]))
    expect(none.bars.some((b) => b.top || b.topPhone)).toBe(false)
    expect(none.bars.every((b) => b.h === 0 && b.hp === 0)).toBe(true)
  })

  it('tips name the week in UTC, singular for 1', () => {
    const c = weeksChart([
      { start: '2026-10-18', total: 60 },
      { start: '2026-10-25', total: 1 },
      { start: '2026-11-01', total: 0 },
    ])
    expect(c.bars.map((b) => b.tip)).toEqual([
      'Week of Oct 18: 60 contributions',
      'Week of Oct 25: 1 contribution',
      'Week of Nov 1: 0 contributions',
    ])
  })

  it('a month name goes under the first week that starts in that month (days 1 to 7)', () => {
    const c = weeksChart(weeks(Array.from({ length: 26 }, () => 1)))
    const named = c.bars.filter((b) => b.month).map((b) => `${b.month} ${b.start}`)
    expect(named).toEqual([
      'Jul 2026-07-05',
      'Aug 2026-08-02',
      'Sep 2026-09-06',
      'Oct 2026-10-04',
      'Nov 2026-11-01',
      'Dec 2026-12-06',
    ])
  })

  it('a first week starting mid-month gets no name; one starting on the 1st to the 7th does', () => {
    expect(weeksChart([{ start: '2026-06-28', total: 1 }]).bars[0].month).toBeNull()
    expect(weeksChart([{ start: '2026-06-07', total: 1 }]).bars[0].month).toBe('Jun')
  })

  it('across the new year the name is the new month', () => {
    const c = weeksChart([
      { start: '2026-12-27', total: 1 },
      { start: '2027-01-03', total: 1 },
    ])
    expect(c.bars.map((b) => b.month)).toEqual([null, 'Jan'])
  })
})

describe('monthRows', () => {
  it('names each month with its year, in order', () => {
    expect(
      monthRows([
        { month: '2026-12', total: 4 },
        { month: '2027-01', total: 0 },
      ]),
    ).toEqual([
      { name: 'December 2026', total: 4 },
      { name: 'January 2027', total: 0 },
    ])
  })
})

describe('hasMore', () => {
  const empty: More = { blurb: null, stats: [], stack: [], showCommits: false, showSpotify: false }
  const commits: Commits = { total: 1, weeks: [{ start: '2026-12-20', total: 1 }], months: [], sentence: 'x.' }
  const song = { title: 'A', artist: 'B', cover: null, url: 'https://open.spotify.com/track/a', playedAt: '2026-12-24T03:12:00.000Z' }
  const songs: Songs = { current: song, before: [] }

  it('commits alone make the section when they are switched on and there is data', () => {
    expect(hasMore({ ...empty, showCommits: true }, commits, null)).toBe(true)
  })

  it('no data, or switched off, is nothing', () => {
    expect(hasMore({ ...empty, showCommits: true }, null, null)).toBe(false)
    expect(hasMore(empty, commits, null)).toBe(false)
    expect(hasMore(empty, null, null)).toBe(false)
  })

  it('the other parts still count without commits', () => {
    expect(hasMore({ ...empty, blurb: 'Hi.' }, null, null)).toBe(true)
  })

  it('a current song alone makes the section when Spotify is switched on', () => {
    expect(hasMore({ ...empty, showSpotify: true }, null, songs)).toBe(true)
  })

  it('Spotify switched off, no songs, or songs with no current one are nothing', () => {
    expect(hasMore(empty, null, songs)).toBe(false)
    expect(hasMore({ ...empty, showSpotify: true }, null, null)).toBe(false)
    expect(hasMore({ ...empty, showSpotify: true }, null, { current: null, before: [song] })).toBe(false)
  })
})
