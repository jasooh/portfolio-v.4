import type { Commits, Songs } from './services-types'

// Made-up service data shown outside production when a service's key is not set (previews,
// Justin's computer), so the blocks can be seen without real accounts. Production without a key
// hides the block instead.

// One number per week, weeks starting on Sundays from 4 January to 20 December 2026 (51 weeks).
const WEEKLY = [
  6, 9, 0, 12, // January
  8, 5, 11, 7, // February
  10, 14, 6, 9, 4, // March
  3, 0, 8, 12, // April
  15, 9, 7, 11, 6, // May
  5, 8, 13, 4, // June
  2, 6, 9, 7, // July
  11, 8, 5, 14, 10, // August
  12, 9, 7, 16, // September
  28, 41, 57, 64, // October
  72, 38, 49, 44, 27, // November
  12, 9, 5, // December
]

const FIRST_WEEK = Date.UTC(2026, 0, 4)
const DAY = 86_400_000

const weeks = WEEKLY.map((total, i) => ({
  start: new Date(FIRST_WEEK + i * 7 * DAY).toISOString().slice(0, 10),
  total,
}))

const months = Array.from({ length: 12 }, (_, m) => {
  const month = `2026-${String(m + 1).padStart(2, '0')}`
  return { month, total: weeks.filter((w) => w.start.startsWith(month)).reduce((s, w) => s + w.total, 0) }
})

const total = weeks.reduce((s, w) => s + w.total, 0) // 764

export const sampleCommits: Commits = {
  total,
  weeks,
  months,
  sentence: `${total} contributions in the last 12 months, most of them in October and November.`,
}

const search = (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`

// Newest first. No covers: sample pictures would need an outside image host.
export const sampleSongs: Songs = {
  current: {
    title: 'Windowlicker',
    artist: 'Aphex Twin',
    cover: null,
    url: search('Windowlicker Aphex Twin'),
    playedAt: '2026-12-24T03:12:00.000Z',
  },
  before: [
    {
      title: 'Midnight City',
      artist: 'M83',
      cover: null,
      url: search('Midnight City M83'),
      playedAt: '2026-12-24T02:58:00.000Z',
    },
    {
      title: 'Genesis',
      artist: 'Justice',
      cover: null,
      url: search('Genesis Justice'),
      playedAt: '2026-12-23T23:40:00.000Z',
    },
    {
      title: 'Kerala',
      artist: 'Bonobo',
      cover: null,
      url: search('Kerala Bonobo'),
      playedAt: '2026-12-23T21:05:00.000Z',
    },
  ],
}
