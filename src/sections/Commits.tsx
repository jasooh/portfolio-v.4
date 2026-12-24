import type { CSSProperties } from 'react'
import { monthRows, weeksChart } from '@/lib/commitsChart'
import type { Commits as CommitsData } from '@/lib/services-types'
import { CommitsTip } from './CommitsTip'

// How long one bar takes to grow, and the step between neighbours (the mockup's .7s and 22ms).
const GROW_MS = 700
const STEP_MS = 22
// The last weeks, whose label ends at the chart's right edge instead of centring (shapes.css [data-end]).
const END_WEEKS = 3

/**
 * Commits inside More (mockup .commits, the "weeks" chart): an h3, the sentence, the chart and a link
 * to GitHub (only when there is an address). The server's markup is the whole chart: the last 26 weeks
 * as bars (shapes.css .commit-bars; 16 on phones, by CSS), month names under them, and the 12 monthly
 * totals as a visually hidden table for screen readers (the bars and names are hidden from them). Only
 * the hover tip needs scripts (CommitsTip, whose code loads when the pointer first reaches the chart).
 * The bars grow in once through the shared reveal (data-reveal="grow", threshold 0.35, transform only);
 * without scripts or with reduced motion they are simply there.
 */
export function Commits({ commits, github }: { commits: CommitsData; github: string | null }) {
  const { bars, cut } = weeksChart(commits.weeks)
  const style = {
    '--cw': bars.length,
    '--cp': bars.length - cut,
    '--reveal-ms': GROW_MS + STEP_MS * Math.max(0, bars.length - 1),
  } as CSSProperties
  return (
    <div data-commits>
      <h3 className="tall text-[clamp(54px,6.6vw,108px)]">Commits</h3>
      <p className="mt-[14px] max-w-[46ch] text-[18px] text-[#c3c7cd]">{commits.sentence}</p>
      <div data-plot data-reveal="grow" data-threshold="0.35" className="commit-plot" style={style}>
        <div data-bars aria-hidden="true" className="commit-bars">
          {bars.map((b, k) => (
            <div
              key={b.start}
              data-bar
              data-tip={b.tip}
              data-zero={b.total === 0 || undefined}
              data-top={b.top || undefined}
              data-top-phone={b.topPhone || undefined}
              data-early={b.early || undefined}
              data-end={k >= bars.length - END_WEEKS || undefined}
              style={{ '--h': b.h, '--hp': b.hp, '--n': k, '--np': Math.max(0, k - cut) } as CSSProperties}
            >
              <i />
              {(b.top || b.topPhone) && <b>{b.total} in one week</b>}
            </div>
          ))}
        </div>
        <div data-axis aria-hidden="true" className="commit-axis">
          {bars.map((b, k) =>
            b.month ? (
              <span
                key={b.start}
                data-early={b.early || undefined}
                style={{ '--col': k + 1, '--colp': Math.max(1, k + 1 - cut) } as CSSProperties}
              >
                {b.month}
              </span>
            ) : null,
          )}
        </div>
        {/* Visually hidden (a table ignores a 1px width, so the box around it clips it), still read out. */}
        <div className="sr-only">
          <table>
            <caption>GitHub contributions by month</caption>
            <tbody>
              {monthRows(commits.months).map((m) => (
                <tr key={m.name}>
                  <th scope="row">{m.name}</th>
                  <td>{m.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <CommitsTip />
      </div>
      {/* The mockup's .more a: bold, light red, underlined; 10px above and below (its 8px, raised to a 44px target, the margin taking 2px less). */}
      {github && (
        <a href={github} rel="noopener noreferrer" className="mt-[18px] inline-block py-2.5 font-bold text-[#ff6b7f] underline decoration-2 underline-offset-[5px] hover:decoration-4">
          See my GitHub
        </a>
      )}
    </div>
  )
}
