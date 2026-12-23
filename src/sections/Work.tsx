import type { CSSProperties } from 'react'
import { formatRange } from '@/lib/dates'
import { panelLayout, panelVars, shortYears, stageVars } from '@/lib/panels'
import type { Job } from '@/lib/types'
import { OpenLink } from './OpenLink'
import { Picture } from './Picture'
import { WorkPanels } from './WorkPanels'

/** Stored text may or may not end in a full stop; the site's lines always do. */
const sentence = (s: string) => (/[.!?]\s*$/.test(s) ? s : `${s}.`)
const vars = (v: Record<string, string | number>) => v as CSSProperties

/**
 * Work experience. The markup is a plain list of jobs with real links (it reads that way without
 * JavaScript: company, dates, role, summary, picture, "see details"). With scripts (the `js` class),
 * shapes.css lays the same list out as the mockup's slanted panels inside a pinned stage, and
 * WorkPanels makes the closed panels' buttons and the scroll pick the open one. The newest job is open
 * from the first paint, so nothing jumps when the script starts.
 */
export function Work({ jobs }: { jobs: Job[] }) {
  if (jobs.length === 0) return null
  const n = jobs.length
  const many = n > 6
  // The first paint: the newest job open. WorkPanels changes the same values later.
  const layout = panelLayout(n, 0)
  const at = (k: number) => vars({ '--k': k, ...panelVars(layout.panels[k]) })
  const far = (k: number) => (many && k > 2) || undefined

  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      data-work
      data-many={many || undefined}
      style={vars({ '--n': n, ...stageVars(layout) })}
      className="work stage bg-black text-[#eceef0] nojs:px-pad nojs:py-16"
    >
      <h2 id="work-heading" className="text-[clamp(56px,9vw,140px)] js:sr-only">
        Work
      </h2>
      {/* Quiet: no --p or --pin on the stage (nothing in its CSS reads them); WorkPanels hears the pinned progress through subscribeScrub. */}
      <div data-scrub="sticky" data-scrub-quiet className="work-stage">
        {/* The panels' backgrounds, in their own row under the tattoo; the words sit in the row above it. */}
        <div aria-hidden="true" className="work-row work-backs hidden js:flex">
          {jobs.map((job, k) => (
            <div
              key={job.slug}
              data-panel
              data-on={k === 0 || undefined}
              data-far={far(k)}
              style={at(k)}
              className="work-back"
            />
          ))}
        </div>
        <WorkPanels slugs={jobs.map((job) => job.slug)} />
        <ul className="work-row work-list list-none p-0 js:flex nojs:mt-10 nojs:grid nojs:gap-12">
          {jobs.map((job, k) => {
            const range = formatRange(job.start, job.end)
            return (
              <li
                key={job.slug}
                id={`work-${job.slug}`}
                data-job
                data-on={k === 0 || undefined}
                data-far={far(k)}
                data-bare={!job.picture || undefined}
                style={at(k)}
                className="work-item group nojs:border-t nojs:border-[#3a3d42] nojs:pt-8 nojs:min-[801px]:grid nojs:min-[801px]:grid-cols-[minmax(0,1fr)_minmax(0,32vw)] nojs:min-[801px]:gap-x-10"
              >
                {/* A closed panel is a button that opens it (it never navigates). */}
                <button
                  type="button"
                  data-hit
                  aria-expanded={k === 0}
                  aria-controls={`job-${job.slug}`}
                  aria-label={`${job.company}, ${range}`}
                  className="work-hit hidden js:block"
                />
                <span data-tag aria-hidden="true" className="work-tag hidden js:flex">
                  <span className="work-side wide">{job.shortName || job.company}</span>
                  <span className="work-yr">{shortYears(job.start, job.end)}</span>
                </span>
                {/* Wide screens show the dates at the foot of the open panel; the copy in the text is for screen readers there. */}
                <p data-odate aria-hidden="true" className="work-odate hidden js:min-[801px]:block">
                  {sentence(range)}
                </p>
                <div data-full id={`job-${job.slug}`} className="work-full">
                  <h3 className="wide nojs:text-[clamp(24px,3vw,46px)] js:line-clamp-3">{job.company}</h3>
                  <p className="work-date nojs:mt-4 nojs:text-xl nojs:font-semibold js:min-[801px]:sr-only">
                    {sentence(range)}
                  </p>
                  {job.role && <p className="work-role nojs:font-medium">{sentence(job.role)}</p>}
                  {job.summary && <p className="work-txt nojs:mt-2 nojs:max-w-[46ch]">{job.summary}</p>}
                  <OpenLink
                    href={`/work/${job.slug}`}
                    id={`open-work-${job.slug}`}
                    className="work-go nojs:mt-3 nojs:inline-block nojs:py-2 nojs:font-bold nojs:underline-offset-4"
                  >
                    See details<span className="sr-only"> about {job.company}</span>
                  </OpenLink>
                </div>
                {job.picture && (
                  <div data-thumb className="work-thumb nojs:mt-6 nojs:min-[801px]:mt-0">
                    <Picture
                      bw
                      picture={job.picture}
                      className="work-pic nojs:aspect-[16/10] nojs:w-full nojs:object-cover"
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
