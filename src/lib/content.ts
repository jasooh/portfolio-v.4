import { createImageUrlBuilder } from '@sanity/image-url'
import { cache } from 'react'
import type { PortableTextBlock } from 'sanity'
import { client, getDraftClient } from '@/sanity/client'
import { currentlyLine, monthOf, newestFirst } from './dates'
import { isFixtureBuild as useFixture } from './fixture'
import { ALL_TAGS, tagsFor } from './tags'
import type { Job, More, Picture, Project, SiteInfo } from './types'

export { ALL_TAGS, tagsFor } from './tags'
export type { Job, More, Picture, Project, SiteInfo } from './types'

// ---- Queries: one constant each ----------------------------------------------------------

const PICTURE = `"picture": picture{alt, hotspot, "asset": asset->{_id}}`
const JOB = `"slug": slug.current, company, shortName, role, start, end, summary, stack, ${PICTURE}`
const PROJECT = `"slug": slug.current, name, shortName, year, summary, stack, links, ${PICTURE}`

const JOBS_QUERY = `*[_type == "job" && defined(slug.current)]{${JOB}}`
const PROJECTS_QUERY = `*[_type == "project" && defined(slug.current)] | order(orderRank){${PROJECT}}`
// Pictures inside details are expanded so the page can show them without touching Sanity.
const IMG = `{alt, hotspot, "asset": asset->{_id}}`
const BODY = `"body": details[]{..., _type == "picture" => {"image": image${IMG}}, _type == "picturePair" => {"left": left${IMG}, "right": right${IMG}}}`
const JOB_DETAILS_QUERY = `*[_type == "job" && slug.current == $slug][0]{${JOB}, ${BODY}}`
const PROJECT_DETAILS_QUERY = `*[_type == "project" && slug.current == $slug][0]{${PROJECT}, ${BODY}}`
const SITE_QUERY = `*[_type == "site" && _id == "site"][0]{name, phrases, status, currently, email, github, linkedin, webring, "resumeUrl": resume.asset->url, searchTitle, searchDescription}`
const MORE_QUERY = `*[_type == "more" && _id == "more"][0]{blurb, stats, stack, showCommits, showSpotify}`
// The sitemap: the same jobs and projects the pages list (published only), with their update times.
const SITEMAP_QUERY = `{
  "docs": *[_type in ["job", "project"] && defined(slug.current)] | order(orderRank){_type, "slug": slug.current, start, end, _updatedAt},
  "home": *[_id in ["site", "more"]]._updatedAt
}`

// ---- Reading -----------------------------------------------------------------------------

async function read<T>(
  query: string,
  params: Record<string, unknown>,
  tags: string[],
  draft = false,
): Promise<T> {
  if (draft) {
    // The token client is made only here, so public pages never need the token.
    return getDraftClient().fetch<T>(query, params, { perspective: 'drafts', cache: 'no-store' })
  }
  return client.fetch<T>(query, params, { perspective: 'published', next: { tags } })
}

const loadFixture = () => import('../../tests/fixtures/content')

// ---- Turning raw documents into plain data -----------------------------------------------

type RawPicture = {
  alt?: string | null
  hotspot?: { x?: number; y?: number } | null
  asset?: { _id?: string } | null
} | null

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null)
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => text(s) !== null) : []
const asArray = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])

function toPicture(raw: RawPicture | undefined): Picture | null {
  const id = raw?.asset?._id
  // Sanity asset ids look like image-<hash>-<width>x<height>-<format>.
  const size = id ? /-(\d+)x(\d+)-/.exec(id) : null
  if (!raw || !id || !size) return null
  const { projectId, dataset } = client.config()
  if (!projectId || !dataset) return null
  const url = createImageUrlBuilder({ projectId, dataset })
    .image({ asset: { _ref: id } })
    .url()
  return {
    url,
    width: Number(size[1]),
    height: Number(size[2]),
    alt: raw.alt ?? '',
    hotspotX: raw.hotspot?.x ?? 0.5,
    hotspotY: raw.hotspot?.y ?? 0.5,
  }
}

type RawBlock = Record<string, unknown> & { _type?: string; _key?: string }

/**
 * Turns the picture blocks of a details body into plain data:
 * `{ _type: 'picture', picture, caption }` and `{ _type: 'picturePair', left, right, caption }`.
 * A picture whose file no longer exists is dropped, and so is a pair with neither picture.
 */
function toBody(raw: RawBlock[] | null | undefined): PortableTextBlock[] | null {
  const blocks = asArray(raw).flatMap((block): RawBlock[] => {
    if (block._type === 'picture') {
      const image = block.image as RawPicture
      const picture = toPicture(image ? { ...image, alt: text(block.alt) ?? image.alt } : null)
      return picture ? [{ _type: 'picture', _key: block._key, picture, caption: text(block.caption) }] : []
    }
    if (block._type === 'picturePair') {
      const left = toPicture(block.left as RawPicture)
      const right = toPicture(block.right as RawPicture)
      return left || right
        ? [{ _type: 'picturePair', _key: block._key, left, right, caption: text(block.caption) }]
        : []
    }
    return [block]
  })
  return blocks.length > 0 ? (blocks as unknown as PortableTextBlock[]) : null
}

type RawJob = Record<string, unknown> & { picture?: RawPicture; body?: RawBlock[] | null }

function toJob(raw: RawJob): Job {
  return {
    slug: String(raw.slug ?? ''),
    company: text(raw.company) ?? '',
    shortName: text(raw.shortName) ?? '',
    role: text(raw.role) ?? '',
    start: String(raw.start ?? ''),
    end: text(raw.end),
    summary: text(raw.summary) ?? '',
    stack: strings(raw.stack),
    picture: toPicture(raw.picture),
  }
}

function toProject(raw: RawJob): Project {
  const links = asArray(raw.links as { label?: string; url?: string }[] | null)
  return {
    slug: String(raw.slug ?? ''),
    name: text(raw.name) ?? '',
    shortName: text(raw.shortName) ?? '',
    year: Number(raw.year ?? 0),
    summary: text(raw.summary) ?? '',
    stack: strings(raw.stack),
    picture: toPicture(raw.picture),
    links: links.flatMap((l) => {
      const label = text(l.label)
      const url = text(l.url)
      return label && url ? [{ label, url }] : []
    }),
  }
}

type RawSite = Record<string, unknown> | null

function toSite(raw: RawSite, jobs: Job[]): SiteInfo {
  return {
    name: text(raw?.name) ?? '',
    phrases: strings(raw?.phrases),
    status: text(raw?.status),
    currently: currentlyLine(text(raw?.currently), jobs, monthOf(new Date())),
    email: text(raw?.email),
    github: text(raw?.github),
    linkedin: text(raw?.linkedin),
    webring: text(raw?.webring),
    hasResume: text(raw?.resumeUrl) !== null,
    searchTitle: text(raw?.searchTitle) ?? '',
    searchDescription: text(raw?.searchDescription) ?? '',
  }
}

function toMore(raw: Record<string, unknown> | null): More {
  const stats = asArray(raw?.stats as { value?: string; label?: string }[] | null)
  const groups = asArray(raw?.stack as { group?: string; items?: string[] }[] | null)
  return {
    blurb: text(raw?.blurb),
    stats: stats.flatMap((s) => {
      const value = text(s.value)
      const label = text(s.label)
      return value && label ? [{ value, label }] : []
    }),
    stack: groups.flatMap((g) => {
      const group = text(g.group)
      const items = strings(g.items)
      return group && items.length > 0 ? [{ group, items }] : []
    }),
    showCommits: raw?.showCommits === true,
    showSpotify: raw?.showSpotify === true,
  }
}

// ---- Public reads ------------------------------------------------------------------------

/** Newest first. */
export const getJobs = cache(async (): Promise<Job[]> => {
  if (useFixture()) return newestFirst((await loadFixture()).jobs)
  const raw = await read<RawJob[] | null>(JOBS_QUERY, {}, tagsFor('job'))
  return newestFirst(asArray(raw).map(toJob))
})

/** In the order Justin dragged them into. */
export const getProjects = cache(async (): Promise<Project[]> => {
  if (useFixture()) return (await loadFixture()).projects
  const raw = await read<RawJob[] | null>(PROJECTS_QUERY, {}, tagsFor('project'))
  return asArray(raw).map(toProject)
})

const getSiteRaw = cache(async (): Promise<RawSite> => {
  return read<RawSite>(SITE_QUERY, {}, tagsFor('site'))
})

export const getSite = cache(async (): Promise<SiteInfo> => {
  if (useFixture()) return (await loadFixture()).site
  const [raw, jobs] = await Promise.all([getSiteRaw(), getJobs()])
  return toSite(raw, jobs)
})

export const getMore = cache(async (): Promise<More> => {
  if (useFixture()) return (await loadFixture()).more
  return toMore(await read<Record<string, unknown> | null>(MORE_QUERY, {}, tagsFor('more')))
})

export const getResumeUrl = cache(async (): Promise<string | null> => {
  if (useFixture()) return (await loadFixture()).resumeUrl
  return text((await getSiteRaw())?.resumeUrl)
})

export type SitemapEntry = { path: string; updatedAt: string | null }

const isoOrNull = (v: unknown): string | null => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}
const latest = (times: (string | null)[]): string | null =>
  times.reduce<string | null>((a, b) => (b !== null && (a === null || b > a) ? b : a), null)

/**
 * Every published address with its last update: "/" first (the newest change to anything it shows),
 * then jobs newest first and projects in their order, as on the page.
 */
export const getSitemapEntries = cache(async (): Promise<SitemapEntry[]> => {
  let jobs: { slug: string; updatedAt: string | null }[]
  let projects: { slug: string; updatedAt: string | null }[]
  let home: (string | null)[]
  if (useFixture()) {
    const fx = await loadFixture()
    const at = (slug: string) => isoOrNull(fx.updatedAt[slug])
    jobs = newestFirst(fx.jobs).map((j) => ({ slug: j.slug, updatedAt: at(j.slug) }))
    projects = fx.projects.map((p) => ({ slug: p.slug, updatedAt: at(p.slug) }))
    home = [at('site'), at('more')]
  } else {
    type RawDoc = { _type?: string; slug?: string; start?: string; end?: string | null; _updatedAt?: string }
    const raw = await read<{ docs?: RawDoc[] | null; home?: unknown[] | null } | null>(SITEMAP_QUERY, {}, ALL_TAGS)
    const docs = asArray(raw?.docs).filter((d) => text(d.slug) !== null)
    const toEntry = (d: RawDoc) => ({ slug: String(d.slug), updatedAt: isoOrNull(d._updatedAt) })
    jobs = newestFirst(
      docs.filter((d) => d._type === 'job').map((d) => ({ ...d, start: String(d.start ?? ''), end: text(d.end) })),
    ).map(toEntry)
    projects = docs.filter((d) => d._type === 'project').map(toEntry)
    home = asArray(raw?.home).map(isoOrNull)
  }
  const all = [...jobs, ...projects].map((e) => e.updatedAt)
  return [
    { path: '/', updatedAt: latest([...home, ...all]) },
    ...jobs.map((j) => ({ path: `/work/${j.slug}`, updatedAt: j.updatedAt })),
    ...projects.map((p) => ({ path: `/projects/${p.slug}`, updatedAt: p.updatedAt })),
  ]
})

// ---- Pages for one job or project. `draft` is true only in draft mode. -------------------

export const getJobDetails = cache(
  async (
    slug: string,
    draft: boolean,
  ): Promise<{ job: Job; body: PortableTextBlock[] | null } | null> => {
    if (useFixture()) {
      const fx = await loadFixture()
      const job = [...fx.jobs, ...(draft ? fx.draftJobs : [])].find((j) => j.slug === slug)
      return job
        ? { job, body: fx.bodies[slug] ?? (draft ? fx.draftBodies[slug] : null) ?? null }
        : null
    }
    const raw = await read<RawJob | null>(JOB_DETAILS_QUERY, { slug }, tagsFor('job'), draft)
    return raw ? { job: toJob(raw), body: toBody(raw.body) } : null
  },
)

export const getProjectDetails = cache(
  async (
    slug: string,
    draft: boolean,
  ): Promise<{ project: Project; body: PortableTextBlock[] | null } | null> => {
    if (useFixture()) {
      const fx = await loadFixture()
      const project = fx.projects.find((p) => p.slug === slug)
      return project ? { project, body: fx.bodies[slug] ?? null } : null
    }
    const raw = await read<RawJob | null>(
      PROJECT_DETAILS_QUERY,
      { slug },
      tagsFor('project'),
      draft,
    )
    return raw ? { project: toProject(raw), body: toBody(raw.body) } : null
  },
)
