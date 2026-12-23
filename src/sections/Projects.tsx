import type { Project } from '@/lib/types'
import { OpenLink } from './OpenLink'
import { Picture } from './Picture'

export function Projects({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return null
  return (
    <section id="projects" aria-labelledby="projects-heading">
      <h2 id="projects-heading">Projects</h2>
      <ul>
        {projects.map((project) => (
          <li key={project.slug} id={`projects-${project.slug}`}>
            <OpenLink href={`/projects/${project.slug}`} id={`open-projects-${project.slug}`}>
              <span>{project.name}</span> <span>{project.year}</span>
            </OpenLink>
            <p>{project.summary}</p>
            {project.picture && <Picture picture={project.picture} />}
            {project.stack.length > 0 && (
              <ul aria-label="Built with">
                {project.stack.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {project.links.length > 0 && (
              <ul aria-label={`Links for ${project.name}`}>
                {project.links.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} rel="noopener noreferrer">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
