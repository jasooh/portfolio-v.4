import type { CSSProperties } from 'react'
import { lineEms, posterLines, statEms } from '@/lib/poster'
import type { Commits as CommitsData, Song as SongData, Songs } from '@/lib/services-types'
import type { More as MoreData } from '@/lib/types'
import { Badges } from './Badges'
import { Commits } from './Commits'
import { Song } from './Song'

/** The stack groups with something in them; a group with no items is skipped. */
const groupsOf = (more: MoreData) => more.stack.filter((g) => g.group && g.items.length > 0)

/** The commits block shows when it is switched on and GitHub's data is there. */
const showsCommits = (more: MoreData, commits: CommitsData | null): commits is CommitsData =>
  more.showCommits && commits !== null

/** The Spotify block shows when it is switched on and there is a current song. */
const showsSong = (more: MoreData, songs: Songs | null): songs is Songs & { current: SongData } =>
  more.showSpotify && Boolean(songs?.current)

/** True when the section has anything to show. Without it the layout drops the section and its band. */
export const hasMore = (more: MoreData, commits: CommitsData | null, songs: Songs | null) =>
  Boolean(
    more.blurb ||
      more.stats.length > 0 ||
      groupsOf(more).length > 0 ||
      showsCommits(more, commits) ||
      showsSong(more, songs),
  )

const ems = (n: number) => Number(n.toFixed(3))

/**
 * More (mockup .more): black, on the page's seven lines. The blurb as one large statement, the stats as
 * a poster (shapes.css .poster: every line set to the full width by CSS, values bright and words quiet,
 * a red slanted cut between the two stats of a line; one stat a line on phones), then the stack as large
 * slanted badges grouped by name. Between the stats and the stack, weekly GitHub commits (Commits) when
 * showCommits is on and there is data. The markup is the plain form too: a heading, a paragraph, a list
 * of stats, the commits (with a table of monthly totals), a heading and a list of groups. Only the
 * commits' hover tip needs scripts. Last, the last played Spotify song (Song) when showSpotify is on
 * and there is a current song; complete without scripts, which only add its "ago" and a refresh.
 */
export function More({
  more,
  commits,
  songs,
  github,
}: {
  more: MoreData
  commits: CommitsData | null
  songs: Songs | null
  github: string | null
}) {
  if (!hasMore(more, commits, songs)) return null
  const lines = posterLines(more.stats)
  const groups = groupsOf(more)
  return (
    <section
      id="more"
      aria-labelledby="more-heading"
      className="more relative overflow-clip px-(--side) pt-(--top) pb-[16svh] text-[#eceef0] [--side:var(--spacing-pad)] [--top:17svh] max-[800px]:pb-[110px] max-[800px]:[--side:18px] max-[800px]:[--top:40px] [&>:not(h2)+*]:mt-[clamp(90px,15svh,150px)]"
    >
      {/* The band before the section shows its name; without scripts the heading shows instead. */}
      <h2 id="more-heading" className="text-[clamp(56px,9vw,140px)] js:sr-only nojs:mb-10">
        More
      </h2>
      {more.blurb && (
        <p
          data-blurb
          className="max-w-[25ch] text-[clamp(27px,3.5vw,58px)] leading-[1.22] font-semibold tracking-[-0.02em] text-pretty"
        >
          {more.blurb}
        </p>
      )}
      {lines.length > 0 && (
        <ul data-stats aria-label="Stats" className="poster">
          {lines.flatMap((line, l) =>
            line.map((stat, i) => (
              <li
                key={`${l}-${i}`}
                data-cut={i > 0 || undefined}
                data-end={i === line.length - 1 || undefined}
                style={{ '--em': ems(lineEms(line)), '--pem': ems(statEms(stat)) } as CSSProperties}
              >
                <b className="font-normal text-white">{stat.value}</b>{' '}
                <span className="text-[#858b95]">{stat.label}</span>
              </li>
            )),
          )}
        </ul>
      )}
      {showsCommits(more, commits) && <Commits commits={commits} github={github} />}
      {groups.length > 0 && (
        <div>
          <h3 className="tall text-[clamp(54px,6.6vw,108px)]">Stack</h3>
          <dl className="mt-[34px] grid gap-[30px]">
            {groups.map((g, k) => (
              <div
                key={k}
                className="grid grid-cols-[calc(100%*2/7)_minmax(0,1fr)] items-center max-[800px]:block"
              >
                <dt className="text-[18px] font-medium text-[#c3c7cd] max-[800px]:mb-2.5">
                  {g.group}
                </dt>
                <dd className="m-0">
                  <Badges items={g.items} label={g.group} size="large" />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {showsSong(more, songs) && <Song songs={songs} />}
    </section>
  )
}
