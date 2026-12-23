import type { SiteInfo } from '@/lib/types'
import { CopyEmail } from './CopyEmail'

type ContactData = Pick<SiteInfo, 'email' | 'github' | 'linkedin' | 'webring' | 'hasResume'>

export function hasContact(site: ContactData): boolean {
  return Boolean(site.email || site.github || site.linkedin || site.webring || site.hasResume)
}

export function Contact({ site }: { site: ContactData }) {
  if (!hasContact(site)) return null
  return (
    <section id="contact" aria-labelledby="contact-heading">
      <h2 id="contact-heading">Let&apos;s build something.</h2>
      <ul>
        {site.email && (
          <li>
            <CopyEmail email={site.email} />
          </li>
        )}
        {site.github && (
          <li>
            <a href={site.github} rel="noopener noreferrer">
              GitHub
            </a>
          </li>
        )}
        {site.linkedin && (
          <li>
            <a href={site.linkedin} rel="noopener noreferrer">
              LinkedIn
            </a>
          </li>
        )}
        {site.hasResume && (
          <li>
            <a href="/resume.pdf">Resume</a>
          </li>
        )}
        {site.webring && (
          <li>
            <a href={site.webring} rel="noopener noreferrer">
              SE Webring
            </a>
          </li>
        )}
      </ul>
    </section>
  )
}
