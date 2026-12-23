import type { ReactNode } from 'react'
import { splitRange } from '@/lib/sheet'
import type { Job, Picture as PictureData, Project } from '@/lib/types'
import { Badges } from './Badges'
import { Details, DetailsTitle, type Neighbour } from './Details'
import { DrawInitials } from './DrawInitials'
import { Initials } from './Initials'
import { Picture } from './Picture'
import { RichText } from './RichText'

/** Stored text may or may not end in a full stop; the site's lines always do. */
const sentence = (s: string) => (/[.!?]\s*$/.test(s) ? s : `${s}.`)

/** A neighbour's link: its short name, or its full name when it has none (cut short by CSS). */
export const neighbourLink = (href: string, shortName: string, name: string): Neighbour => ({
  href,
  shortName: shortName || name,
})

type Shared = { body: unknown[] | null; previous: Neighbour | null; next: Neighbour | null }

/** A job's details (the work/[slug] page and the test-only /__details page). */
export function JobDetails({ job, body, previous, next }: Shared & { job: Job }) {
  const when = splitRange(job.start, job.end)
  return (
    <Details kind="work" slug={job.slug} title={job.company} previous={previous} next={next}>
      <Lead picture={job.picture} name={job.company} />
      <Side big={when.big} small={when.small} role={job.role} stack={job.stack} />
      <Body summary={job.summary} body={body} />
    </Details>
  )
}

/** A project's details (the projects/[slug] page and the test-only /__details page). */
export function ProjectDetails({ project, body, previous, next }: Shared & { project: Project }) {
  return (
    <Details kind="projects" slug={project.slug} title={project.name} previous={previous} next={next}>
      <Lead picture={project.picture} name={project.name} />
      <Side big={String(project.year)} stack={project.stack} />
      <Body summary={project.summary} body={body}>
        {project.links.length > 0 && (
          <ul aria-label="Links" className="sheet-links">
            {project.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} rel="noopener noreferrer">
                  <span>{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Body>
    </Details>
  )
}

/** The 16:9 picture at the top of the right column, or the initials drawn where there is none. */
function Lead({ picture, name }: { picture: PictureData | null; name: string }) {
  return (
    <div data-lead className="sheet-lead">
      {picture ? (
        <Picture picture={picture} lead className="block h-full w-full max-w-none object-cover" />
      ) : (
        <div data-frame data-bare className="sheet-initials">
          <Initials name={name} />
          <DrawInitials />
        </div>
      )}
    </div>
  )
}

/** The left column: the name in its bar, the year (large) and dates, the role and the badges. */
function Side({ big, small, role, stack }: { big: string; small?: string; role?: string; stack: string[] }) {
  return (
    <header data-side className="sheet-side">
      <DetailsTitle />
      <p data-when className="sheet-when">
        <b className="tall">{big}</b>
        {small && <span>{small}</span>}
      </p>
      {role && <p className="pl-1 text-[20px] font-semibold">{sentence(role)}</p>}
      <Badges items={stack} className="pl-1" />
    </header>
  )
}

/** The right column under the picture: the summary in large type, then the body. Nothing when empty. */
function Body({ summary, body, children }: { summary: string; body: unknown[] | null; children?: ReactNode }) {
  const hasBody = Boolean(body && body.length > 0)
  if (!summary && !hasBody && !children) return null
  return (
    <div data-body className="sheet-body">
      {summary && (
        <p className="max-w-[30ch] text-[clamp(23px,2.15vw,34px)] leading-[1.3] font-semibold tracking-[-0.015em] text-pretty">
          {sentence(summary)}
        </p>
      )}
      <RichText value={body} />
      {children}
    </div>
  )
}
