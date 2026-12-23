import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { SanityClient } from 'next-sanity'
import { readEnv } from '../src/sanity/env'

/** A picture or file kept in scripts/seed/files/. */
export type SeedFile = { filename: string; contentType: string; path: string }
type Fields = Record<string, unknown>

export type SeedJob = {
  slug: string
  fields: {
    company: string
    shortName: string
    role: string
    start: string
    end: string | null
    summary: string
    stack?: string[]
  }
  picture?: { file: SeedFile; alt: string }
  /** Text Justin has not approved. Saved only as a draft (`drafts.` id). */
  draft?: Fields
}

export type SeedProject = {
  slug: string
  fields: {
    name: string
    shortName: string
    year: number
    summary: string
    stack: string[]
    links: { label: string; url: string }[]
  }
  picture?: { file: SeedFile; alt: string }
  draft?: Fields
}

export type SeedContent = {
  jobs: SeedJob[]
  projects: SeedProject[]
  /** `fields.name` is the main field: the document is filled only while it is empty. */
  site: { fields: Fields; resume?: SeedFile }
  /** `blurb` is the main field: the document is filled only while it is empty. */
  more: { fields: Fields; draft?: Fields }
  /** Things only Justin can settle. Printed after the run. */
  openItems: string[]
}

export type SeedResult = { created: string[]; skipped: string[]; filled: string[] }
export type ReadFile = (path: string) => Promise<Buffer>

const FILES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), 'seed/files')
const readFromDisk: ReadFile = (path) => readFile(resolve(FILES_DIR, path))

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0)

/**
 * Puts the current site's content into Sanity. Safe to run twice: documents are
 * only created when missing, so nothing Justin edited is ever overwritten.
 */
export async function seed(
  client: SanityClient,
  content: SeedContent,
  read: ReadFile = readFromDisk,
): Promise<SeedResult> {
  const result: SeedResult = { created: [], skipped: [], filled: [] }

  async function upload(file: SeedFile, kind: 'image' | 'file'): Promise<string> {
    const type = kind === 'image' ? 'sanity.imageAsset' : 'sanity.fileAsset'
    const existing = await client.fetch<string | null>(
      '*[_type == $type && originalFilename == $filename][0]._id',
      { type, filename: file.filename },
    )
    if (existing) return existing
    const asset = await client.assets.upload(kind, await read(file.path), {
      filename: file.filename,
      contentType: file.contentType,
    })
    return asset._id
  }

  const ref = (id: string) => ({ _type: 'reference' as const, _ref: id })

  async function pictureFor(picture?: { file: SeedFile; alt: string }): Promise<Fields> {
    if (!picture) return {}
    const id = await upload(picture.file, 'image')
    return { picture: { _type: 'image', asset: ref(id), alt: picture.alt } }
  }

  /** Creates the document and, when it has unapproved text, a draft copy with that text. */
  async function createWithDraft(
    id: string,
    type: string,
    build: () => Promise<Fields>,
    draft?: Fields,
  ) {
    const draftId = `drafts.${id}`
    const publishedExists = Boolean(await client.getDocument(id))
    const draftExists = draft ? Boolean(await client.getDocument(draftId)) : true
    // Pictures are uploaded only when something needs them.
    const base = publishedExists && draftExists ? {} : await build()
    if (publishedExists) result.skipped.push(id)
    else {
      await client.createIfNotExists({ _id: id, _type: type, ...base })
      result.created.push(id)
    }
    if (!draft) return
    if (draftExists) result.skipped.push(draftId)
    else {
      const source: Fields = publishedExists
        ? (((await client.getDocument(id)) as Fields | undefined) ?? {})
        : base
      const copy = { ...source }
      for (const key of ['_id', '_rev', '_createdAt', '_updatedAt']) delete copy[key]
      await client.createIfNotExists({ ...copy, ...draft, _id: draftId, _type: type })
      result.created.push(draftId)
    }
  }

  for (const job of content.jobs) {
    await createWithDraft(
      `job-${job.slug}`,
      'job',
      async () => ({
        ...job.fields,
        slug: { _type: 'slug', current: job.slug },
        ...(await pictureFor(job.picture)),
      }),
      job.draft,
    )
  }

  for (const project of content.projects) {
    await createWithDraft(
      `project-${project.slug}`,
      'project',
      async () => ({
        ...project.fields,
        slug: { _type: 'slug', current: project.slug },
        ...(await pictureFor(project.picture)),
      }),
      project.draft,
    )
  }

  const resumeValue = async (resume: SeedFile) => ({
    _type: 'file',
    asset: ref(await upload(resume, 'file')),
  })

  /** Singleton: created when missing; filled only while its main field is empty. */
  async function singleton(
    id: string,
    type: string,
    mainField: string,
    fields: Fields,
    resume?: SeedFile,
  ) {
    const existing = (await client.getDocument(id)) as Fields | undefined
    if (!existing) {
      const extra: Fields = resume ? { resume: await resumeValue(resume) } : {}
      await client.createIfNotExists({ _id: id, _type: type, ...fields, ...extra })
      result.created.push(id)
      return
    }
    if (!isEmpty(existing[mainField])) {
      result.skipped.push(id)
      return
    }
    const missing: Fields = {}
    for (const [key, value] of Object.entries(fields)) {
      if (isEmpty(existing[key])) missing[key] = value
    }
    if (resume && isEmpty(existing.resume)) missing.resume = await resumeValue(resume)
    if (Object.keys(missing).length === 0) {
      result.skipped.push(id)
      return
    }
    await client.patch(id).setIfMissing(missing).commit()
    result.filled.push(id)
  }

  await singleton('site', 'site', 'name', content.site.fields, content.site.resume)
  await singleton('more', 'more', 'blurb', content.more.fields)
  if (content.more.draft) {
    const draftId = 'drafts.more'
    if (await client.getDocument(draftId)) result.skipped.push(draftId)
    else {
      await client.createIfNotExists({
        ...content.more.fields,
        ...content.more.draft,
        _id: draftId,
        _type: 'more',
      })
      result.created.push(draftId)
    }
  }
  return result
}

export type TargetCheck =
  | { ok: true; dataset: 'development' | 'production' }
  | { ok: false; message: string }

/** The safety rules for the command line: which dataset the run may write to. */
export function checkTarget(input: {
  argv: string[]
  envDataset: string | undefined
}): TargetCheck {
  const { argv, envDataset } = input
  let flag: string | undefined
  const at = argv.findIndex((a) => a === '--dataset' || a.startsWith('--dataset='))
  if (at !== -1) flag = argv[at].includes('=') ? argv[at].split('=')[1] : argv[at + 1]
  if (!flag) {
    return {
      ok: false,
      message: 'Say which dataset to write to, like: npm run seed -- --dataset development',
    }
  }
  if (flag !== 'development' && flag !== 'production') {
    return {
      ok: false,
      message: `--dataset must be "development" or "production", but it is "${flag}".`,
    }
  }
  if (flag !== envDataset) {
    return {
      ok: false,
      message: `--dataset is "${flag}" but NEXT_PUBLIC_SANITY_DATASET is ${envDataset ? `"${envDataset}"` : 'missing'}. They must match, so nothing is written to the wrong place.`,
    }
  }
  if (flag === 'production' && !argv.includes('--yes-production')) {
    return { ok: false, message: 'Writing to production needs --yes-production as well.' }
  }
  return { ok: true, dataset: flag }
}

async function main(): Promise<number> {
  const target = checkTarget({
    argv: process.argv.slice(2),
    envDataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  })
  if (!target.ok) {
    console.error(target.message)
    return 2
  }
  const token = process.env.SANITY_API_WRITE_TOKEN
  if (!token) {
    console.error(
      'Missing SANITY_API_WRITE_TOKEN. Make an Editor token at sanity.io/manage and put it in .env.local only (never Vercel or GitHub).',
    )
    return 2
  }
  const { projectId, dataset } = readEnv(process.env)
  const { createClient } = await import('next-sanity')
  const client = createClient({
    projectId,
    dataset,
    apiVersion: '2026-12-22',
    token,
    useCdn: false,
  })
  const { seedContent } = await import('./seed/content')
  console.log(`Seeding dataset "${dataset}" in project ${projectId}.`)
  const result = await seed(client, seedContent)
  for (const [label, ids] of [
    ['Created', result.created],
    ['Filled in', result.filled],
    ['Already there, left alone', result.skipped],
  ] as const) {
    console.log(`${label} (${ids.length}):${ids.length ? ` ${ids.join(', ')}` : ''}`)
  }
  console.log(`\nOpen items for Justin (${seedContent.openItems.length}):`)
  for (const item of seedContent.openItems) console.log(`  - ${item}`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : err)
      process.exit(2)
    },
  )
}
