import type { Commits } from './services-types'

/** GitHub's contribution calendar, as the GraphQL API returns it. Weeks start on Sundays
 * (`firstDay`); dates are `YYYY-MM-DD`. */
export type GithubCalendar = {
  totalContributions: number
  weeks: { firstDay: string; contributionDays: { date: string; contributionCount: number }[] }[]
}

type Week = Commits['weeks'][number]
type Month = Commits['months'][number]

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** English name of a `YYYY-MM` month. */
const monthName = (month: string) => MONTH_NAMES[Number(month.slice(5, 7)) - 1]

/** The 12 calendar months (`YYYY-MM`) ending with the UTC month of `now`, oldest first. */
function lastTwelveMonths(now: Date): string[] {
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 11 + i, 1)).toISOString().slice(0, 7))
}

/**
 * The sentence above the chart: the total, plus the busiest month when it holds more than half of
 * it, else the two busiest (in calendar order) when together they do. Ties go to the earlier month.
 */
export function commitSentence(total: number, months: Month[]): string {
  const first = `${total} ${total === 1 ? 'contribution' : 'contributions'} in the last 12 months`
  // Busiest first; among equals the earlier month first (months are compared as `YYYY-MM`).
  const ranked = [...months].sort((a, b) => b.total - a.total || a.month.localeCompare(b.month))
  const [top, second] = ranked
  if (top && top.total * 2 > total) return `${first}, most of them in ${monthName(top.month)}.`
  if (top && second && (top.total + second.total) * 2 > total) {
    const [a, b] = [top, second].sort((x, y) => x.month.localeCompare(y.month))
    return `${first}, most of them in ${monthName(a.month)} and ${monthName(b.month)}.`
  }
  return `${first}.`
}

/** The last `n` weeks, or all of them when there are fewer. */
export const lastWeeks = <T>(weeks: T[], n: number): T[] => weeks.slice(Math.max(0, weeks.length - n))

/** Index of the busiest week (ties pick the latest), or -1 when there are none. */
export function busiestWeek(weeks: { total: number }[]): number {
  let best = -1
  weeks.forEach((w, i) => {
    if (best === -1 || w.total >= weeks[best].total) best = i
  })
  return best
}

/**
 * GitHub's calendar as plain data: every week GitHub gives (about 53), the last 12 UTC calendar
 * months ending with the current one, GitHub's own total and the sentence. Null when the total is 0,
 * so the block hides rather than drawing empty bars.
 */
export function toCommits(calendar: GithubCalendar, now: Date = new Date()): Commits | null {
  const total = calendar.totalContributions
  if (total <= 0) return null
  const weeks: Week[] = calendar.weeks.map((w) => ({
    start: w.firstDay.slice(0, 10),
    total: w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
  }))
  const byMonth = new Map(lastTwelveMonths(now).map((m) => [m, 0]))
  for (const w of calendar.weeks) {
    for (const d of w.contributionDays) {
      const m = d.date.slice(0, 7)
      const sum = byMonth.get(m)
      if (sum !== undefined) byMonth.set(m, sum + d.contributionCount)
    }
  }
  const months: Month[] = [...byMonth].map(([month, sum]) => ({ month, total: sum }))
  return { total, weeks, months, sentence: commitSentence(total, months) }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** True when `value` has the shape of `Commits` (the data cache's check on what it stores). */
export function isCommits(value: unknown): value is Commits {
  if (!isObject(value)) return false
  const { total, weeks, months, sentence } = value
  return (
    isCount(total) &&
    typeof sentence === 'string' &&
    Array.isArray(weeks) &&
    weeks.every((w) => isObject(w) && typeof w.start === 'string' && isCount(w.total)) &&
    Array.isArray(months) &&
    months.every((m) => isObject(m) && typeof m.month === 'string' && isCount(m.total))
  )
}
