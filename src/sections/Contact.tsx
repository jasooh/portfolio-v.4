import type { SiteInfo } from '@/lib/types'
import { ContactInk } from './ContactInk'
import { CopyEmail } from './CopyEmail'

type ContactData = Pick<SiteInfo, 'email' | 'github' | 'linkedin' | 'webring' | 'hasResume'>

export function hasContact(site: ContactData): boolean {
  return Boolean(site.email || site.github || site.linkedin || site.webring || site.hasResume)
}

/**
 * Contact (mockup .end, lines 184 to 189): the last screen, on the page's seven lines. The big "Let's
 * build something.", the email as a wide slanted black button that copies it (CopyEmail; a mailto link
 * without JavaScript), then GitHub, LinkedIn, Resume and SE Webring as underlined links. Each missing
 * one hides only itself; with no email there is no button at all. Behind the words, on desktop with
 * motion allowed, a drawing in characters (ContactInk). data-scrub lets Triggers tell ContactInk when
 * the section is on screen; data-scrub-quiet keeps Triggers from writing --p and --v on it (nothing reads them).
 */
export function Contact({ site }: { site: ContactData }) {
  if (!hasContact(site)) return null
  const links = [
    site.github && { href: site.github, label: 'GitHub', external: true },
    site.linkedin && { href: site.linkedin, label: 'LinkedIn', external: true },
    site.hasResume && { href: '/resume.pdf', label: 'Resume', external: false },
    site.webring && { href: site.webring, label: 'SE Webring', external: true },
  ].filter((l): l is { href: string; label: string; external: boolean } => Boolean(l))
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      data-scrub
      data-scrub-quiet
      className="grid-bg relative grid min-h-svh content-center overflow-clip px-pad pt-[110px] pb-[90px] max-[800px]:content-end max-[800px]:pb-[150px]"
    >
      <ContactInk />
      <div className="relative min-w-0">
        {/* The heading's words never break inside (the page lets long words break anywhere); "something." may pass 8ch, as in the mockup. */}
        <h2 id="contact-heading" className="max-w-[8ch] text-[clamp(76px,min(13.4vw,20svh),226px)] wrap-normal">
          Let&apos;s build something.
        </h2>
        {site.email && <CopyEmail email={site.email} />}
        {links.length > 0 && (
          <ul
            data-links
            aria-label="Elsewhere"
            className="mt-[28px] flex list-none flex-wrap gap-x-[30px] gap-y-1.5 p-0 text-[19px]"
          >
            {links.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  rel={l.external ? 'noopener noreferrer' : undefined}
                  className="inline-block py-2 font-bold text-[#a90f27] underline decoration-2 underline-offset-[5px] hover:decoration-4"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
