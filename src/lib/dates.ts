// Months are plain 'YYYY-MM' text, never timestamps, so a time zone can't shift a job by a month.
export type Month = string

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const isMonth = (v: unknown): v is Month => typeof v === 'string' && MONTH_RE.test(v)

export const monthOf = (d: Date): Month => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(d)
  const year = parts.find((p) => p.type === 'year')!.value
  const month = parts.find((p) => p.type === 'month')!.value
  return `${year}-${month}`
}

const name = (m: Month) => NAMES[Number(m.slice(5, 7)) - 1]
const year = (m: Month) => m.slice(0, 4)

export const formatRange = (start: Month, end: Month | null): string => {
  if (end === null) return `${name(start)} ${year(start)} – now`
  if (end === start) return `${name(start)} ${year(start)}`
  if (year(start) === year(end)) return `${name(start)} – ${name(end)} ${year(end)}`
  return `${name(start)} ${year(start)} – ${name(end)} ${year(end)}`
}

// Latest start first; on a tie, no end beats any end, then the later end.
export const newestFirst = <T extends { start: Month; end: Month | null }>(jobs: T[]): T[] =>
  [...jobs].sort((a, b) => {
    if (a.start !== b.start) return a.start < b.start ? 1 : -1
    if (a.end === b.end) return 0
    if (a.end === null) return -1
    if (b.end === null) return 1
    return a.end < b.end ? 1 : -1
  })

export const currentlyLine = (
  typed: string | null,
  jobs: { shortName: string; start: Month; end: Month | null }[],
  now: Month,
): string | null => {
  if (typed && typed.trim() !== '') return typed
  const current = newestFirst(jobs.filter((j) => j.end === null && j.start <= now))[0]
  return current ? `Currently at ${current.shortName}.` : null
}
