// Made-up content for the browser suite (CONTENT_SOURCE=fixture). Nothing here is real.
import type { PortableTextBlock } from 'sanity'
import { commitSentence } from '../../src/lib/contributions'
import type { Commits, Songs } from '../../src/lib/services-types'
import type { Job, More, Project, SiteInfo } from '../../src/lib/types'

// FIXTURE_VARIANT=sparse is for the browser suite's missing-content tests: one job, no
// projects, nothing under "more", no resume.
const sparse = process.env.FIXTURE_VARIANT === 'sparse'
// FIXTURE_VARIANT=commits-only: the full site, but More has only the commits chart.
const commitsOnly = process.env.FIXTURE_VARIANT === 'commits-only'

const picture = (alt: string) => ({
  url: 'https://cdn.sanity.io/images/fixture/development/fixture-800x600.jpg',
  width: 800,
  height: 600,
  alt,
  hotspotX: 0.5,
  hotspotY: 0.5,
})

const body = (text: string): PortableTextBlock[] => [
  {
    _type: 'block',
    _key: 'b1',
    style: 'normal',
    markDefs: [],
    children: [{ _type: 'span', _key: 's1', text, marks: [] }],
  },
]

const fullJobs: Job[] = [
  {
    slug: 'acme',
    company: 'Acme Corp',
    shortName: 'Acme',
    role: 'Developer',
    start: '2023-03',
    end: null,
    summary: 'Builds things at Acme.',
    stack: ['TypeScript', 'Next.js'],
    picture: picture('Acme office'),
  },
  {
    slug: 'globex',
    company: 'Globex',
    shortName: 'Globex',
    role: 'Intern',
    start: '2021-05',
    end: '2022-08',
    summary: 'Summer work at Globex.',
    stack: ['Python'],
    picture: null,
  },
]

const fullProjects: Project[] = [
  {
    slug: 'first-project',
    name: 'First Project',
    shortName: 'First',
    year: 2024,
    summary: 'A small tool.',
    stack: ['React'],
    picture: picture('First project screenshot'),
    links: [{ label: 'Site', url: 'https://example.com' }],
  },
  {
    slug: 'second-project',
    name: 'Second Project',
    shortName: 'Second',
    year: 2022,
    summary: 'Another one.',
    stack: [],
    picture: null,
    links: [],
  },
]

const fullSite: SiteInfo = {
  name: 'Test Person',
  phrases: ['Developer', 'Maker'],
  status: 'Open to work.',
  currently: null,
  email: 'test@example.com',
  github: 'https://github.com/example',
  linkedin: 'https://linkedin.com/in/example',
  webring: null,
  hasResume: true,
  searchTitle: 'Test Person',
  searchDescription: 'A made-up portfolio for tests.',
}

const fullMore: More = {
  blurb: 'Things that did not fit elsewhere.',
  stats: [{ value: '3', label: 'cats' }],
  stack: [{ group: 'Web', items: ['TypeScript', 'Next.js'] }],
  // The home page shows the commits chart and the Spotify block (fixture commits and songs, below).
  showCommits: true,
  showSpotify: true,
}

const fullResumeUrl = 'https://cdn.sanity.io/files/fixture/development/resume.pdf'

// FIXTURE_VARIANT=commits-only also carries the link-preview edge cases (tests/e2e/seo.spec.ts): the
// newest role contains </script> (it must stay inside the JSON-LD), and Globex has a very long name, no
// picture and a summary of exactly 120 characters.
// It also has an arrow, an emoji and Chinese letters, none of them in the preview font: the preview
// picture must still be drawn with no network (the build blocks it).
export const LONG_SUMMARY =
  'Summer work at Globex: load time ↑ 20% 🚀 on the billing tools, 漢字 labels, the internal dashboard → the nightly reports.'
const edgeJobs: Job[] = [
  { ...fullJobs[0], role: 'Developer </script><script>window.__ldEscaped = true</script>' },
  { ...fullJobs[1], company: 'Globex International Holdings and Partners Incorporated Limited', summary: LONG_SUMMARY },
]

export const jobs: Job[] = sparse ? fullJobs.slice(0, 1) : commitsOnly ? edgeJobs : fullJobs
export const projects: Project[] = sparse ? [] : fullProjects
export const site: SiteInfo = sparse ? { ...fullSite, hasResume: false } : fullSite
export const more: More = sparse
  ? { blurb: null, stats: [], stack: [], showCommits: false, showSpotify: false }
  : commitsOnly
    ? { blurb: null, stats: [], stack: [], showCommits: true, showSpotify: false }
    : fullMore
export const resumeUrl: string | null = sparse ? null : fullResumeUrl

// Last update times (Sanity's _updatedAt) for the sitemap, by slug, plus the site and more documents.
export const updatedAt: Record<string, string> = {
  site: '2026-12-19T10:00:00Z',
  more: '2026-12-01T00:00:00Z',
  acme: '2026-12-18T15:00:00Z',
  globex: '2026-11-02T08:00:00Z',
  'first-project': '2026-12-20T09:30:00Z',
  'second-project': '2026-10-11T12:45:00Z',
}

// Picture blocks already have the shape content.ts gives them (see toBody there).
const extras = (alt: string): PortableTextBlock[] =>
  [
    { _type: 'code', _key: 'c1', language: 'ts', code: 'const answer = 42\nconsole.log(answer)' },
    { _type: 'quote', _key: 'q1', text: 'A pull quote.' },
    { _type: 'picture', _key: 'p1', picture: picture(alt), caption: 'A caption.' },
  ] as unknown as PortableTextBlock[]

export const bodies: Record<string, PortableTextBlock[]> = {
  acme: [...body('Details about Acme.'), ...extras('Inside the Acme office')],
  'first-project': [...body('Details about the first project.'), ...extras('The first project')],
}

// Only visible when draft is true, like an unpublished document.
export const draftJobs: Job[] = [
  {
    slug: 'draft-job',
    company: 'Draft Co',
    shortName: 'Draft',
    role: 'Tester',
    start: '2024-01',
    end: null,
    summary: 'Not published yet.',
    stack: [],
    picture: null,
  },
]
export const draftBodies: Record<string, PortableTextBlock[]> = {
  'draft-job': body('Draft details.'),
}

// GitHub contributions for fixture builds (plan 3): 30 Sunday-start weeks from 31 May to 20 December
// 2026, one clearly busiest week (60, starting 18 October). Months count each week in the month it
// starts, January to December 2026.
const COMMIT_WEEKS = [
  3, 5, 2, 0, 4, // June (31 May counts as May)
  6, 1, 3, 7, // July
  2, 4, 8, 5, 3, // August
  9, 6, 4, 2, // September
  11, 14, 60, 12, // October
  10, 7, 9, 13, 5, // November
  8, 4, 6, // December
]
const commitWeeks = COMMIT_WEEKS.map((total, i) => ({
  start: new Date(Date.UTC(2026, 4, 31 + i * 7)).toISOString().slice(0, 10),
  total,
}))
const commitMonths = Array.from({ length: 12 }, (_, m) => {
  const month = `2026-${String(m + 1).padStart(2, '0')}`
  return { month, total: commitWeeks.filter((w) => w.start.startsWith(month)).reduce((s, w) => s + w.total, 0) }
})
const commitTotal = commitWeeks.reduce((s, w) => s + w.total, 0)

export const commits: Commits = {
  total: commitTotal,
  weeks: commitWeeks,
  months: commitMonths,
  sentence: commitSentence(commitTotal, commitMonths),
}

// The current song's cover: a small inline picture (300 x 300), so the browser tests show a real image
// under the slanted cut without loading anything from Spotify's image host.
export const FIXTURE_COVER = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" fill="#c8102e"/><circle cx="150" cy="150" r="96" fill="#111"/><circle cx="150" cy="150" r="22" fill="#ecedef"/></svg>',
)}`

// Newest first: a current song and 4 earlier ones, fixed times. Only the current song has a cover.
export const songs: Songs = {
  current: {
    title: 'Fixture Song One',
    artist: 'Fixture Band, Guest Singer',
    cover: FIXTURE_COVER,
    url: 'https://open.spotify.com/track/fixture1',
    playedAt: '2026-12-24T03:12:00.000Z',
  },
  before: [
    { title: 'Fixture Song Two', artist: 'Fixture Band', cover: null, url: 'https://open.spotify.com/track/fixture2', playedAt: '2026-12-24T02:58:00.000Z' },
    { title: 'Fixture Song Three', artist: 'Another Act', cover: null, url: 'https://open.spotify.com/track/fixture3', playedAt: '2026-12-24T01:40:00.000Z' },
    { title: 'Fixture Song Four', artist: 'Fixture Band', cover: null, url: 'https://open.spotify.com/track/fixture4', playedAt: '2026-12-23T23:05:00.000Z' },
    { title: 'Fixture Song Five', artist: 'Quiet Duo', cover: null, url: 'https://open.spotify.com/track/fixture5', playedAt: '2026-12-23T21:30:00.000Z' },
  ],
}
