import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getProjectDetails, getProjects } from '@/lib/content'
import { neighbours } from '@/lib/neighbours'
import { Details, type Neighbour } from '@/sections/Details'
import { Picture } from '@/sections/Picture'
import { RichText } from '@/sections/RichText'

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
  const toLink = (p: { slug: string; shortName: string } | null): Neighbour | null =>
    p ? { href: `/projects/${p.slug}`, shortName: p.shortName } : null

  return (
    <Details
      kind="projects"
      slug={slug}
      title={project.name}
      previous={toLink(previous)}
      next={toLink(next)}
    >
      <p>{project.year}</p>
      {project.summary && <p>{project.summary}</p>}
      {project.stack.length > 0 && (
        <ul aria-label="Built with">
          {project.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {project.links.length > 0 && (
        <ul aria-label="Links">
          {project.links.map((link) => (
            <li key={link.url}>
              <a href={link.url} rel="noopener noreferrer">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      {project.picture && <Picture picture={project.picture} />}
      <RichText value={body} />
    </Details>
  )
}
