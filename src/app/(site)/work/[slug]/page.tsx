import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { formatRange } from '@/lib/dates'
import { getJobDetails, getJobs } from '@/lib/content'
import { neighbours } from '@/lib/neighbours'
import { Details, type Neighbour } from '@/sections/Details'
import { Picture } from '@/sections/Picture'
import { RichText } from '@/sections/RichText'

export const revalidate = 21600

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  return (await getJobs()).map((job) => ({ slug: job.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { isEnabled } = await draftMode()
  const found = await getJobDetails(slug, isEnabled)
  if (!found) return { title: 'Page not found' }
  return { title: `${found.job.company}: ${found.job.role}`, description: found.job.summary || undefined }
}

export default async function JobPage({ params }: Props) {
  const { slug } = await params
  const { isEnabled } = await draftMode()
  const found = await getJobDetails(slug, isEnabled)
  if (!found) notFound()
  const { job, body } = found
  const { previous, next } = neighbours(await getJobs(), slug)
  const toLink = (j: { slug: string; shortName: string } | null): Neighbour | null =>
    j ? { href: `/work/${j.slug}`, shortName: j.shortName } : null

  return (
    <Details kind="work" slug={slug} title={job.company} previous={toLink(previous)} next={toLink(next)}>
      <p>{job.role}</p>
      <p>{formatRange(job.start, job.end)}</p>
      {job.summary && <p>{job.summary}</p>}
      {job.stack.length > 0 && (
        <ul aria-label="Built with">
          {job.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {job.picture && <Picture picture={job.picture} />}
      <RichText value={body} />
    </Details>
  )
}
