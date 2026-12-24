import { notFound } from 'next/navigation'
import { getJobs, getSite } from '@/lib/content'
import { formatRange } from '@/lib/dates'
import { OG_ALT, OG_CONTENT_TYPE, OG_SIZE, previewImage } from '@/lib/og'

// A job's link preview: the company, the role and dates, and the summary. Built with the pages.
export const alt = OG_ALT
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const revalidate = 21600

export async function generateStaticParams() {
  return (await getJobs()).map((job) => ({ slug: job.slug }))
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [site, jobs] = await Promise.all([getSite(), getJobs()])
  const job = jobs.find((j) => j.slug === slug)
  const kicker = site.name ? `Work · ${site.name}` : 'Work'
  // An unknown address is a 404, like its page (so no one can fill the cache with pictures).
  if (!job) notFound()
  const line = [job.role, formatRange(job.start, job.end)].filter(Boolean).join(' · ')
  return previewImage({ kicker, title: job.company || job.role, line, text: job.summary })
}
