import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getJobDetails, getJobs, getSite } from '@/lib/content'
import { neighbours } from '@/lib/neighbours'
import { fullTitle, homeDescription, jobTitle, pageDescription, pageMetadata } from '@/lib/seo'
import type { Job } from '@/lib/types'
import { JobDetails, neighbourLink } from '@/sections/DetailsContent'

export const revalidate = 21600

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  return (await getJobs()).map((job) => ({ slug: job.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { isEnabled } = await draftMode()
  const [found, site] = await Promise.all([getJobDetails(slug, isEnabled), getSite()])
  if (!found) return { title: 'Page not found' }
  const { job } = found
  return pageMetadata({
    title: fullTitle(jobTitle(job), site.name),
    description: pageDescription(job.summary, homeDescription(site)),
    path: `/work/${job.slug}`,
    siteName: site.name,
  })
}

export default async function JobPage({ params }: Props) {
  const { slug } = await params
  const { isEnabled } = await draftMode()
  const found = await getJobDetails(slug, isEnabled)
  if (!found) notFound()
  const { job, body } = found
  const { previous, next } = neighbours(await getJobs(), slug)
  const toLink = (j: Job | null) => (j ? neighbourLink(`/work/${j.slug}`, j.shortName, j.company) : null)

  return <JobDetails job={job} body={body} previous={toLink(previous)} next={toLink(next)} />
}
