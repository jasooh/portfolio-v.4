import { describe, expect, it } from 'vitest'
import {
  busiestWeek,
  commitSentence,
  isCommits,
  lastWeeks,
  toCommits,
  type GithubCalendar,
} from '@/lib/contributions'
import { sampleCommits } from '@/lib/sample'

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** A GitHub-shaped calendar of `counts.length` Sunday-start weeks, the first starting `firstDay`.
 * `counts[i]` is spread as that week's Monday count (other days 0) unless `perDay` is given. */
function calendar(firstDay: string, counts: number[], total?: number): GithubCalendar {
  const start = Date.parse(firstDay)
  const weeks = counts.map((count, i) => {
    const sunday = start + i * 7 * DAY
    return {
      firstDay: iso(sunday),
      contributionDays: Array.from({ length: 7 }, (_, d) => ({
        date: iso(sunday + d * DAY),
        contributionCount: d === 1 ? count : 0,
      })),
    }
  })
  return { totalContributions: total ?? counts.reduce((s, c) => s + c, 0), weeks }
}

const month = (m: string, total: number) => ({ month: m, total })
const year = (totals: Record<string, number>) =>
  Array.from({ length: 12 }, (_, i) => {
    const m = `2026-${String(i + 1).padStart(2, '0')}`
    return month(m, totals[m] ?? 0)
  })

describe('commitSentence', () => {
  it('names the two busiest months in calendar order when together they hold more than half', () => {
    expect(commitSentence(764, sampleCommits.months)).toBe(
      '764 contributions in the last 12 months, most of them in October and November.',
    )
    // November busier than October: still named in calendar order.
    const months = year({ '2026-10': 150, '2026-11': 160, '2026-01': 100, '2026-02': 100 })
    expect(commitSentence(510, months)).toBe(
      '510 contributions in the last 12 months, most of them in October and November.',
    )
  })

  it('names only the busiest month when it alone holds more than half', () => {
    const months = year({ '2026-03': 60, '2026-04': 20, '2026-05': 19 })
    expect(commitSentence(99, months)).toBe('99 contributions in the last 12 months, most of them in March.')
  })

  it('gives only the first clause when no one or two months hold more than half', () => {
    const months = year(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`2026-${String(i + 1).padStart(2, '0')}`, 10])))
    expect(commitSentence(120, months)).toBe('120 contributions in the last 12 months.')
  })

  it('counts exactly half as not more than half', () => {
    expect(commitSentence(100, year({ '2026-01': 50, '2026-02': 25, '2026-03': 25 }))).toBe(
      '100 contributions in the last 12 months, most of them in January and February.',
    )
    expect(commitSentence(100, year({ '2026-01': 25, '2026-02': 25, '2026-03': 25, '2026-04': 25 }))).toBe(
      '100 contributions in the last 12 months.',
    )
  })

  it('breaks ties for the busiest months towards the earlier month', () => {
    // Three months tie at 30 of 90: the two earliest are named.
    expect(commitSentence(90, year({ '2026-05': 30, '2026-02': 30, '2026-09': 30 }))).toBe(
      '90 contributions in the last 12 months, most of them in February and May.',
    )
    // Second place ties between April and August: April (earlier) joins June.
    const rest = { '2026-01': 10, '2026-02': 10, '2026-03': 10 }
    expect(commitSentence(100, year({ ...rest, '2026-06': 40, '2026-08': 15, '2026-04': 15 }))).toBe(
      '100 contributions in the last 12 months, most of them in April and June.',
    )
  })

  it('names months across the new year in calendar order, from the UTC month', () => {
    const months = [
      ...Array.from({ length: 11 }, (_, i) => month(`2026-${String(i + 2).padStart(2, '0')}`, i === 10 ? 40 : 1)),
      month('2027-01', 45),
    ]
    expect(commitSentence(95, months)).toBe(
      '95 contributions in the last 12 months, most of them in December and January.',
    )
  })

  it('is singular for one contribution and always ends with a full stop', () => {
    expect(commitSentence(1, year({ '2026-07': 1 }))).toBe('1 contribution in the last 12 months, most of them in July.')
    for (const s of [commitSentence(2, year({ '2026-07': 2 })), commitSentence(120, year({}))]) {
      expect(s.endsWith('.')).toBe(true)
      expect(s.endsWith('..')).toBe(false)
    }
  })
})

describe('toCommits', () => {
  const now = new Date('2026-12-24T12:00:00Z')

  it('returns null when the year has no contributions', () => {
    expect(toCommits(calendar('2025-12-21', Array(53).fill(0)), now)).toBeNull()
  })

  it('turns the calendar into weeks, the last 12 UTC months and a sentence', () => {
    const counts = Array.from({ length: 53 }, (_, i) => (i % 5) + 1)
    counts[45] = 200 // Monday 2 November 2026
    const c = toCommits(calendar('2025-12-21', counts), now)!
    expect(c.total).toBe(counts.reduce((s, n) => s + n, 0))
    expect(c.weeks).toHaveLength(53)
    expect(c.weeks[0]).toEqual({ start: '2025-12-21', total: counts[0] })
    expect(c.weeks.at(-1)).toEqual({ start: '2026-12-20', total: counts[52] })
    expect(c.months.map((m) => m.month)).toEqual(year({}).map((m) => m.month))
    expect(c.months.find((m) => m.month === '2026-11')!.total).toBeGreaterThan(200)
    expect(c.sentence).toBe(commitSentence(c.total, c.months))
    expect(isCommits(c)).toBe(true)
  })

  it('uses GitHub’s total and leaves days older than 12 months out of the months', () => {
    // First week's Monday is 29 December 2025; the other 51 fall in 2026.
    const counts = [7, ...Array(51).fill(1)]
    const c = toCommits(calendar('2025-12-28', counts, 999), now)!
    expect(c.total).toBe(999)
    expect(c.months.reduce((s, m) => s + m.total, 0)).toBe(51)
  })

  it('ends the months with the current UTC month, even when it is already next month elsewhere', () => {
    const c = toCommits(calendar('2025-12-21', Array(53).fill(1)), new Date('2026-12-31T23:30:00Z'))!
    expect(c.months.at(-1)!.month).toBe('2026-12')
    expect(c.months[0].month).toBe('2026-01')
    const jan = toCommits(calendar('2026-01-04', Array(53).fill(1)), new Date('2027-01-01T00:30:00Z'))!
    expect(jan.months[0].month).toBe('2026-02')
    expect(jan.months.at(-1)!.month).toBe('2027-01')
  })

  it('keeps a fresh account’s few weeks as they are', () => {
    const c = toCommits(calendar('2026-11-29', [3, 0, 5, 2]), now)!
    expect(c.weeks.map((w) => w.total)).toEqual([3, 0, 5, 2])
    expect(c.total).toBe(10)
  })

  it('keeps one huge week (no cap) and names its month', () => {
    const counts = Array(53).fill(1)
    counts[30] = 5000
    const c = toCommits(calendar('2025-12-21', counts), now)!
    expect(busiestWeek(c.weeks)).toBe(30)
    expect(c.weeks[30].total).toBe(5000)
    expect(c.sentence).toMatch(/, most of them in July\.$/)
  })
})

describe('lastWeeks', () => {
  const weeks = Array.from({ length: 53 }, (_, i) => ({ start: `w${i}`, total: i }))

  it('takes the last 26 or 16 weeks', () => {
    expect(lastWeeks(weeks, 26)).toEqual(weeks.slice(27))
    expect(lastWeeks(weeks, 16)).toEqual(weeks.slice(37))
    expect(lastWeeks(weeks, 26)).toHaveLength(26)
  })

  it('returns what exists when there are fewer weeks', () => {
    expect(lastWeeks(weeks.slice(0, 4), 26)).toEqual(weeks.slice(0, 4))
    expect(lastWeeks([], 26)).toEqual([])
  })
})

describe('busiestWeek', () => {
  it('is the index of the largest week, ties going to the latest', () => {
    const w = (totals: number[]) => totals.map((total, i) => ({ start: `w${i}`, total }))
    expect(busiestWeek(w([1, 9, 3]))).toBe(1)
    expect(busiestWeek(w([9, 2, 9, 4]))).toBe(2)
    expect(busiestWeek(w([0, 0, 0]))).toBe(2)
    expect(busiestWeek([])).toBe(-1)
  })
})

describe('isCommits', () => {
  it('accepts the sample and refuses other shapes', () => {
    expect(isCommits(sampleCommits)).toBe(true)
    expect(isCommits(null)).toBe(false)
    expect(isCommits({ ...sampleCommits, total: '764' })).toBe(false)
    expect(isCommits({ ...sampleCommits, weeks: [{ start: 1, total: 2 }] })).toBe(false)
    expect(isCommits({ ...sampleCommits, months: undefined })).toBe(false)
    expect(isCommits({ ...sampleCommits, sentence: 5 })).toBe(false)
  })
})
