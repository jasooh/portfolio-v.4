import { notFound } from 'next/navigation'
import { getProjects, getSite } from '@/lib/content'
import { OG_ALT, OG_CONTENT_TYPE, OG_SIZE, previewImage } from '@/lib/og'

// A project's link preview: the name, the year and the summary. Built with the pages.
export const alt = OG_ALT
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const revalidate = 21600

export async function generateStaticParams() {
  return (await getProjects()).map((project) => ({ slug: project.slug }))
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [site, projects] = await Promise.all([getSite(), getProjects()])
  const project = projects.find((p) => p.slug === slug)
  const kicker = site.name ? `Project · ${site.name}` : 'Project'
  // An unknown address is a 404, like its page (so no one can fill the cache with pictures).
  if (!project) notFound()
  return previewImage({
    kicker,
    title: project.name,
    line: project.year > 0 ? String(project.year) : undefined,
    text: project.summary,
  })
}
