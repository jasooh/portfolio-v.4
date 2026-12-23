import { initialsOf } from '@/lib/glyphs'
import { alternates, isLongName } from '@/lib/projects'
import type { Project } from '@/lib/types'
import { Badges } from './Badges'
import { OpenLink } from './OpenLink'
import { Picture } from './Picture'
import { ProjectSlides } from './ProjectSlides'

/** Stored text may or may not end in a full stop; the site's lines always do. */
const sentence = (s: string) => (/[.!?]\s*$/.test(s) ? s : `${s}.`)

const link =
  'inline-block py-2 font-bold text-(--link) underline decoration-2 underline-offset-[5px] hover:decoration-4'

/**
 * Projects. The markup is a stack of cards, one article per project: its name (a heading, set as a
 * slanted bar across the picture's edge), year, summary, badges, "see details" and links, then the
 * picture (or its initials drawn in the tattoo's characters). That is the whole look without
 * scripts, with reduced motion, on phones and on short screens. On large screens with scripts and
 * motion, shapes.css turns the cards into full-screen slides that stick and slide over each other
 * behind a slanted red edge (mockup .proj, "panel" picture). Every second card is flipped (dark,
 * picture on the other side). The name bar slides in once (data-reveal="bar", run by Triggers).
 */
export function Projects({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return null
  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      data-projects
      className="projects relative overflow-x-clip"
    >
      <h2
        id="projects-heading"
        className="text-[clamp(56px,9vw,140px)] js:sr-only nojs:px-pad nojs:pt-16"
      >
        Projects
      </h2>
      <ProjectSlides />
      <div className="proj-list">
        {projects.map((project, i) => {
          const name = `projects-${project.slug}-name`
          return (
            <article
              key={project.slug}
              id={`projects-${project.slug}`}
              aria-labelledby={name}
              data-project
              data-flip={alternates(i) === 'flip' || undefined}
              className="proj"
            >
              <div className="proj-pin">
                <div data-reveal="bar" data-threshold="0.35" className="proj-head">
                  <h3
                    id={name}
                    data-long={isLongName(project.name) || undefined}
                    className="proj-name wide"
                  >
                    <span>{project.name}</span>
                  </h3>
                </div>
                <div data-info className="proj-info space-y-3">
                  <p className="text-[18px] text-(--quiet)">{project.year}.</p>
                  {project.summary && (
                    <p className="max-w-[46ch] text-pretty">{sentence(project.summary)}</p>
                  )}
                  <Badges items={project.stack} />
                  <div className="flex flex-wrap gap-x-[22px] gap-y-1">
                    <OpenLink
                      href={`/projects/${project.slug}`}
                      id={`open-projects-${project.slug}`}
                      className={link}
                    >
                      See details<span className="sr-only"> about {project.name}</span>
                    </OpenLink>
                    {project.links.map((l) => (
                      <a key={l.url} href={l.url} rel="noopener noreferrer" className={link}>
                        {l.label}
                        <span className="sr-only"> for {project.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
                <div className="proj-shot">
                  <div data-frame data-bare={!project.picture || undefined} className="proj-im">
                    {project.picture ? (
                      <Picture
                        picture={project.picture}
                        className="proj-pic block h-full w-full max-w-none object-cover"
                      />
                    ) : (
                      <>
                        {/* The initials in the tall font, until the drawing covers them (and for good without scripts). */}
                        <span aria-hidden="true" data-initials-text className="proj-initials tall">
                          {initialsOf(project.name)}
                        </span>
                        <canvas
                          role="img"
                          aria-label={project.name}
                          data-initials={initialsOf(project.name)}
                          data-seed={i}
                          className="absolute inset-0 h-full w-full"
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
