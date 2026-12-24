import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getProjectDetails, getProjects, getSite } from '@/lib/content'
import { neighbours } from '@/lib/neighbours'
import { fullTitle, homeDescription, pageDescription, pageMetadata, projectTitle } from '@/lib/seo'
import type { Project } from '@/lib/types'
import { ProjectDetails, neighbourLink } from '@/sections/DetailsContent'

export const revalidate = 21600

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  return (await getProjects()).map((project) => ({ slug: project.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { isEnabled } = await draftMode()
  const [found, site] = await Promise.all([getProjectDetails(slug, isEnabled), getSite()])
  if (!found) return { title: 'Page not found' }
  const { project } = found
  return pageMetadata({
    title: fullTitle(projectTitle(project), site.name),
    description: pageDescription(project.summary, homeDescription(site)),
    path: `/projects/${project.slug}`,
    siteName: site.name,
  })
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params
  const { isEnabled } = await draftMode()
  const found = await getProjectDetails(slug, isEnabled)
  if (!found) notFound()
  const { project, body } = found
  const { previous, next } = neighbours(await getProjects(), slug)
  const toLink = (p: Project | null) => (p ? neighbourLink(`/projects/${p.slug}`, p.shortName, p.name) : null)

  return <ProjectDetails project={project} body={body} previous={toLink(previous)} next={toLink(next)} />
}
