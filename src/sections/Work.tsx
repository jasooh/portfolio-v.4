import { formatRange } from '@/lib/dates'
import type { Job } from '@/lib/types'
import { OpenLink } from './OpenLink'
import { Picture } from './Picture'

export function Work({ jobs }: { jobs: Job[] }) {
  if (jobs.length === 0) return null
  return (
    <section id="work" aria-labelledby="work-heading">
      <h2 id="work-heading">Work</h2>
      <ul>
        {jobs.map((job) => (
          <li key={job.slug} id={`work-${job.slug}`}>
            <OpenLink href={`/work/${job.slug}`} id={`open-work-${job.slug}`}>
              <span>{job.company}</span> <span>{job.role}</span>{' '}
              <span>{formatRange(job.start, job.end)}</span>
            </OpenLink>
            {job.picture && <Picture picture={job.picture} />}
          </li>
        ))}
      </ul>
    </section>
  )
}
