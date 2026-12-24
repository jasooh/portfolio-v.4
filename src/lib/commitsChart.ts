import { busiestWeek, lastWeeks } from './contributions'
import type { Commits } from './services-types'

// The commits chart's numbers (the mockup's "weeks" view, script line 537), worked out on the server
// so the markup is the whole chart. Pure: no dates from the clock, every date read in UTC.

/** Weeks a computer shows, and how many of them a phone (800px and narrower) keeps. */
export const WIDE_WEEKS = 26
export const NARROW_WEEKS = 16

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export type ChartBar = {
  start: string
  total: number
  /** Height as a share of the busiest week shown on a computer (0 to 1), and on a phone. */
  h: number
  hp: number
  /** The red bar with its "<n> in one week" label: the busiest week on a computer, and on a phone. */
  top: boolean
  topPhone: boolean
  /** Left out on phones (one of the oldest weeks beyond the last 16). */
  early: boolean
  /** The hover tip: "Week of Oct 18: 60 contributions". */
  tip: string
  /** The month name under this week when it is the first to start in its month (days 1 to 7), else null. */
  month: string | null
}

const plural = (n: number) => `${n} ${n === 1 ? 'contribution' : 'contributions'}`

/**
 * The last 26 weeks as bars. `cut` is how many of the oldest a phone leaves out (to keep the last 16);
 * phones measure heights and pick their red bar among the weeks they show, so a busy week that only a
 * computer shows never leaves a phone without one. Ties pick the latest week; an all-empty chart has
 * no red bar.
 */
export function weeksChart(
  weeks: Commits['weeks'],
  wide = WIDE_WEEKS,
  narrow = NARROW_WEEKS,
): { bars: ChartBar[]; cut: number } {
  const shown = lastWeeks(weeks, wide)
  const cut = Math.max(0, shown.length - narrow)
  const max = Math.max(0, ...shown.map((w) => w.total))
  const maxPhone = Math.max(0, ...shown.slice(cut).map((w) => w.total))
  const top = max > 0 ? busiestWeek(shown) : -1
  const topPhone = maxPhone > 0 ? cut + busiestWeek(shown.slice(cut)) : -1
  const bars = shown.map((w, i): ChartBar => {
    const day = new Date(`${w.start}T00:00:00Z`)
    const date = day.getUTCDate()
    const month = SHORT[day.getUTCMonth()]
    return {
      start: w.start,
      total: w.total,
      h: max ? w.total / max : 0,
      hp: i >= cut && maxPhone ? w.total / maxPhone : 0,
      top: i === top,
      topPhone: i === topPhone,
      early: i < cut,
      tip: `Week of ${month} ${date}: ${plural(w.total)}`,
      month: date <= 7 ? month : null,
    }
  })
  return { bars, cut }
}

/** The 12 monthly totals for the hidden table, each month named with its year ("October 2026"). */
export const monthRows = (months: Commits['months']) =>
  months.map((m) => ({ name: `${LONG[Number(m.month.slice(5, 7)) - 1]} ${m.month.slice(0, 4)}`, total: m.total }))
