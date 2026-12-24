import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isFixtureBuild } from '@/lib/fixture'
import { getCommits, getSongs } from '@/lib/services'
import type { Commits, Songs } from '@/lib/services-types'
import type { More as MoreData } from '@/lib/types'
import { More } from '@/sections/More'

// Test-only page for tests/e2e/more.spec.ts: the real More section with made-up content. By default
// the seeded words (scripts/seed/content.ts, as in the mockup): a blurb, six stats, four stack groups.
// ?stats=0..8 (how many stats), &noblurb=1, &nostack=1, &emptygroup=1 (adds a group with no items),
// &bigblurb=1 (a blurb of 300+ characters), &value=N (the first stat's value is N characters, 1 to 40),
// &longlabel=1 (the first stat's label is very long). Commits (tests/e2e/commits.spec.ts): by default
// off; ?commits=1 (switched on, the fixture commits), commits=off (switched off, data there),
// commits=none (switched on, no data), &empty=1 (the week of 6 December has none), &early=1 (the
// busiest week, 80 on 5 July, is one phones leave out), &peak=last|second (the last or second-to-last
// week is the busiest, 61; with &big=1, 246), &github=0 (no GitHub address for the link). Spotify
// (tests/e2e/song.spec.ts): by default off; ?songs=1 (switched on, the fixture songs), songs=off
// (switched off, data there), songs=none (switched on, no data), songs=empty (switched on, no current
// song), songs=nocover (the current song has no cover), songs=long (a 60-character title with no
// spaces, a very long artist, long earlier songs), &before=0..4 (how many earlier songs), &top=1 (no
// space above More, so the block can be on the first screen). The folder is "%5F%5Fmore" because a folder
// starting with an underscore is private to Next. Read per request, so a normal build is a 404.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

const BLURB =
  'I study software engineering at Waterloo. I’ve built software for finance, construction, produce and robotics. Off the clock it’s fast music, Valorant, osu! and FPGAs.'
const BIG_BLURB = `${BLURB} This part is only here to make the blurb much longer than it should ever be, so the test can see it wrap inside its measure, push the section taller and never spill out sideways or get cut off.`

const STATS = [
  { value: '100+', label: 'red bulls' },
  { value: '3', label: 'hackathons' },
  { value: '101k', label: 'osu! rank' },
  { value: 'Plat', label: 'in Valorant' },
  { value: '28.6%', label: 'headshots' },
  { value: 'FPGA', label: 'obsessed' },
  { value: '12', label: 'keyboards' },
  { value: '4am', label: 'bedtime' },
]

const STACK = [
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java', 'Lua'] },
  { group: 'Web', items: ['React', 'Next.js', 'HTML5', 'CSS3'] },
  { group: 'Machine learning', items: ['TensorFlow', 'PyTorch', 'OpenCV'] },
  { group: 'Infrastructure', items: ['Docker', 'AWS'] },
]

const LONG_LABEL =
  'times I said I would go to bed early and then opened one more tab about field programmable gate arrays'

const GITHUB = 'https://github.com/example'

/** The commits passed to More: the fixture's, none, or the fixture's with one shown week emptied. */
/** Week totals the switches change: &empty=1, &early=1, &peak=last|second (with &big=1 a 3-digit count). */
function changedWeeks(q: Record<string, string | undefined>): Record<string, number> {
  const set: Record<string, number> = {}
  if (q.empty === '1') set['2026-12-06'] = 0
  if (q.early === '1') set['2026-07-05'] = 80
  const peak = q.peak === 'last' ? '2026-12-20' : q.peak === 'second' ? '2026-12-13' : null
  if (peak) set[peak] = q.big === '1' ? 246 : 61
  return set
}

/** The commits passed to More: the fixture's, none, or the fixture's with some weeks changed. */
async function commitsFor(q: Record<string, string | undefined>): Promise<Commits | null> {
  if (q.commits === 'none') return null
  const commits = await getCommits()
  const set = changedWeeks(q)
  if (!commits || Object.keys(set).length === 0) return commits
  return { ...commits, weeks: commits.weeks.map((w) => (w.start in set ? { ...w, total: set[w.start] } : w)) }
}

const LONG_TITLE = 'Supercalifragilisticexpialidociousandthensomemoreletteruntil' // 60 characters, no spaces
const LONG_ARTIST =
  'The Extraordinarily Long Named Orchestra and Choir of Somewhere Far Away, Featuring Everybody Else Who Was There That Night'

/** The songs passed to More: the fixture's, none, none current, or the fixture's changed by the switches. */
async function songsFor(q: Record<string, string | undefined>): Promise<Songs | null> {
  if (q.songs === 'none') return null
  const songs = await getSongs()
  if (!songs?.current) return songs
  if (q.songs === 'empty') return { current: null, before: songs.before }
  let { current, before } = songs
  if (q.songs === 'nocover') current = { ...current, cover: null }
  if (q.songs === 'long') {
    current = { ...current, title: LONG_TITLE, artist: LONG_ARTIST }
    before = before.map((s, i) => ({ ...s, title: i === 0 ? LONG_TITLE : `${s.title} ${s.title} ${s.title}`, artist: LONG_ARTIST }))
  }
  if (q.before !== undefined) before = before.slice(0, Math.min(4, Math.max(0, Number(q.before) || 0)))
  return { current, before }
}

function more(q: Record<string, string | undefined>): MoreData {
  const n = q.stats === undefined ? 6 : Math.min(8, Math.max(0, Number(q.stats) || 0))
  const stats = STATS.slice(0, n).map((s) => ({ ...s }))
  const len = Math.min(40, Math.max(1, Number(q.value) || 0))
  if (stats[0] && q.value) stats[0].value = '1234567890'.repeat(4).slice(0, len)
  if (stats[0] && q.longlabel === '1') stats[0].label = LONG_LABEL
  const stack = q.nostack === '1' ? [] : STACK.map((g) => ({ ...g }))
  if (q.emptygroup === '1') stack.splice(Math.min(1, stack.length), 0, { group: 'Empty', items: [] })
  return {
    blurb: q.noblurb === '1' ? null : q.bigblurb === '1' ? BIG_BLURB : BLURB,
    stats,
    stack,
    showCommits: q.commits === '1' || q.commits === 'none',
    showSpotify: q.songs !== undefined && q.songs !== 'off',
  }
}

export default async function MoreFixture({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  if (!isFixtureBuild()) notFound()
  const q = await searchParams
  const [commits, songs] = await Promise.all([commitsFor(q), songsFor(q)])
  return (
    <div id="fx" className="bg-paper">
      {/* The home page behind it is not part of this test. */}
      <style>{'#scroll{display:none}'}</style>
      {q.top !== '1' && <div className="h-[30vh]" />}
      <More more={more(q)} commits={commits} songs={songs} github={q.github === '0' ? null : GITHUB} />
      <div className="h-screen" />
    </div>
  )
}
