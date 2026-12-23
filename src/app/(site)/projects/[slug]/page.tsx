import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getProjectDetails, getProjects } from '@/lib/content'
import { neighbours } from '@/lib/neighbours'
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
  const found = await getProjectDetails(slug, isEnabled)
  if (!found) return { title: 'Page not found' }
  return { title: found.project.name, description: found.project.summary || undefined }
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
