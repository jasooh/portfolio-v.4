import type { Metadata } from 'next'
import { newestFirst, type Month } from './dates'
import { textEms } from './poster'

// Search titles, descriptions, link previews and structured data. Pure: no reads, no React.
// Text keeps its stored capitals; the site's lowercase look is CSS only and never applies here.

/** The live address assumed when NEXT_PUBLIC_SITE_URL is not set on the production deployment. */
export const LIVE_URL = 'https://justin-abuyuan.xyz'
/** Search results show about 60 to 70 characters of a title and 155 to 160 of a description. */
export const TITLE_MAX = 70
export const DESCRIPTION_MAX = 160

type Env = Record<string, string | undefined>

function toOrigin(value: string | undefined): URL | null {
  const v = value?.trim()
  if (!v) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`)
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || !url.hostname) return null
    return new URL(url.origin)
  } catch {
    return null
  }
}

/**
 * The site's own address, for absolute links (canonical, previews, sitemap). Never throws:
 * NEXT_PUBLIC_SITE_URL if it is a usable address, else the live address on the production
 * deployment, the deployment's own address on previews, and http://localhost:3000 anywhere else.
 */
export function siteUrl(env: Env = process.env): URL {
  return (
    toOrigin(env.NEXT_PUBLIC_SITE_URL) ??
    (env.VERCEL_ENV === 'production' ? new URL(LIVE_URL) : null) ??
    toOrigin(env.VERCEL_URL) ??
    new URL('http://localhost:3000')
  )
}

/** Tidies spaces and shortens to at most `max` characters, at a word boundary, ending in "…". */
export function clip(text: string | null | undefined, max: number): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const room = t.slice(0, max - 1)
  const space = room.lastIndexOf(' ')
  // Cut at the last space unless that would throw away most of the room (one very long word).
  const cut = space > max / 3 ? room.slice(0, space) : room
  return `${cut.replace(/[\s,;:.\-–—]+$/, '')}…`
}

type SiteNames = { name: string; searchTitle: string }
type SiteDescription = { name: string; searchDescription: string }

export const homeTitle = (site: SiteNames): string =>
  clip(site.searchTitle, TITLE_MAX) || clip(site.name, TITLE_MAX) || 'Portfolio'

export const homeDescription = (site: SiteDescription): string =>
  clip(site.searchDescription, DESCRIPTION_MAX) ||
  (site.name.trim() ? clip(`The portfolio of ${site.name.trim()}.`, DESCRIPTION_MAX) : 'A portfolio.')

export function jobTitle(job: { company: string; role: string }): string {
  const parts = [job.company.trim(), job.role.trim()].filter(Boolean)
  return parts.join(': ') || 'Work'
}

export function projectTitle(project: { name: string; year: number }): string {
  const name = project.name.trim() || 'Project'
  return project.year > 0 ? `${name} (${project.year})` : name
}

/** "<part> | <site name>", within TITLE_MAX; the page's part is shortened, never the site name. */
export function fullTitle(part: string, siteName: string): string {
  const name = siteName.trim()
  if (!name || part.trim() === name) return clip(part, TITLE_MAX) || name || 'Portfolio'
  const suffix = ` | ${name}`
  return `${clip(part, Math.max(TITLE_MAX - suffix.length, 24)) || 'Portfolio'}${suffix}`
}

export const pageDescription = (summary: string | null | undefined, fallback: string): string =>
  clip(summary, DESCRIPTION_MAX) || clip(fallback, DESCRIPTION_MAX) || 'A portfolio.'

/**
 * One address's search and sharing data. `path` is relative; Next makes it absolute with the
 * layout's metadataBase. The preview picture comes from the nearest opengraph-image file.
 */
export function pageMetadata(p: { title: string; description: string; path: string; siteName: string }): Metadata {
  return {
    title: { absolute: p.title },
    description: p.description,
    alternates: { canonical: p.path },
    openGraph: {
      type: 'website',
      url: p.path,
      title: p.title,
      description: p.description,
      ...(p.siteName.trim() ? { siteName: p.siteName.trim() } : {}),
    },
    twitter: { card: 'summary_large_image', title: p.title, description: p.description },
  }
}

/** The role of the newest job (latest start, a current job first), or null. */
export function newestRole(jobs: { role: string; start: Month; end: Month | null }[]): string | null {
  return newestFirst(jobs)[0]?.role.trim() || null
}

type PersonSite = { name: string; github: string | null; linkedin: string | null }

/** schema.org Person for the home page. Never carries the email. */
export function personJsonLd(p: {
  site: PersonSite
  jobs: { role: string; start: Month; end: Month | null }[]
  url: string
}): Record<string, unknown> {
  const jobTitle = newestRole(p.jobs)
  const sameAs = [p.site.github, p.site.linkedin].filter((s): s is string => !!s && s.trim() !== '')
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.site.name.trim() || 'Portfolio',
    ...(jobTitle ? { jobTitle } : {}),
    url: p.url,
    ...(sameAs.length > 0 ? { sameAs } : {}),
  }
}

/** JSON for a <script type="application/ld+json">: every "<" escaped, so stored text cannot end the script. */
export const jsonLdText = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c')

/** A preview picture's title is cut to this many characters before it is fitted. */
export const OG_TITLE_MAX = 50

const OG_WIDTH = 700
const OG_LINE = 0.92
const OG_MIN = 56

/**
 * How the title wraps in capitals at `size` px across the 700 px left of the red cut, by League
 * Gothic's measured letter widths (textEms; a letter it does not know counts wider than any capital):
 * whole words where they fit, a word wider than a line broken (the picture uses break-word).
 */
export function ogWrap(text: string, size: number): string[] {
  const max = OG_WIDTH / size
  const out: string[] = []
  let line = ''
  for (const word of text.toUpperCase().split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (textEms(next) <= max) {
      line = next
      continue
    }
    if (line) out.push(line)
    let rest = word
    while (rest.length > 1 && textEms(rest) > max) {
      let n = rest.length - 1
      while (n > 1 && textEms(rest.slice(0, n)) > max) n--
      out.push(rest.slice(0, n))
      rest = rest.slice(n)
    }
    line = rest
  }
  if (line) out.push(line)
  return out
}

/**
 * The preview picture's title and font size: as large as possible up to 220 px, in at most two lines
 * and no taller than `room` px (lines 0.92 em apart). If it does not fit even at 56 px, it is
 * shortened at a word boundary with "…" until it does, so nothing is ever cut off.
 */
export function ogTitle(raw: string, room: number): { text: string; size: number } {
  let text = clip(raw, OG_TITLE_MAX) || 'Portfolio'
  for (;;) {
    for (let size = 220; size >= OG_MIN; size -= 2) {
      const lines = ogWrap(text, size).length
      if (lines <= 2 && lines * OG_LINE * size <= room) return { text, size }
    }
    const base = text.replace(/…$/, '')
    if (base.length <= 1) return { text, size: OG_MIN }
    text = clip(base, base.length - 1)
  }
}
