import { describe, expect, it } from 'vitest'
import type { SanityClient } from 'next-sanity'
import { checkTarget, seed, type SeedContent } from '../../scripts/seed'

type Doc = Record<string, unknown> & { _id: string }

/** A client that keeps documents in memory. Only the calls the seed script makes. */
function fakeClient() {
  const docs = new Map<string, Doc>()
  const assets: { _id: string; _type: string; originalFilename: string }[] = []
  const client = {
    getDocument: async (id: string) => docs.get(id),
    createIfNotExists: async (doc: Doc) => {
      if (!docs.has(doc._id)) docs.set(doc._id, structuredClone(doc))
      return docs.get(doc._id)
    },
    createOrReplace: async () => {
      throw new Error('seed must never overwrite')
    },
    patch: (id: string) => {
      const ops: ((d: Doc) => void)[] = []
      const chain = {
        set(v: Record<string, unknown>) {
          ops.push((d) => Object.assign(d, v))
          return chain
        },
        setIfMissing(v: Record<string, unknown>) {
          ops.push((d) => {
            for (const [k, val] of Object.entries(v)) if (d[k] === undefined) d[k] = val
          })
          return chain
        },
        commit: async () => {
          const d = docs.get(id)
          if (!d) throw new Error(`no ${id}`)
          ops.forEach((op) => op(d))
          return d
        },
      }
      return chain
    },
    fetch: async (_q: string, params: { type: string; filename: string }) =>
      assets.find((a) => a._type === params.type && a.originalFilename === params.filename)?._id ??
      null,
    assets: {
      upload: async (kind: 'image' | 'file', _body: unknown, opts: { filename: string }) => {
        const _type = kind === 'image' ? 'sanity.imageAsset' : 'sanity.fileAsset'
        const asset = { _id: `asset-${assets.length + 1}`, _type, originalFilename: opts.filename }
        assets.push(asset)
        return asset
      },
    },
  }
  return { client: client as unknown as SanityClient, docs, assets }
}

const file = (filename: string, contentType: string) => ({ filename, contentType, path: filename })

const content: SeedContent = {
  jobs: [
    {
      slug: 'carta',
      fields: {
        company: 'Carta',
        shortName: 'Carta',
        role: 'Software Engineering Intern',
        start: '2026-01',
        end: '2026-08',
        summary: 'Published summary.',
      },
      picture: { file: file('carta.png', 'image/png'), alt: 'A picture' },
      draft: { summary: 'Unapproved summary.', stack: ['Docker'] },
    },
    {
      slug: 'jitto',
      fields: {
        company: 'Jitto',
        shortName: 'Jitto',
        role: 'Full Stack Engineering Intern',
        start: '2024-07',
        end: '2025-06',
        summary: 'Another.',
      },
    },
  ],
  projects: [
    {
      slug: 'intro-hub',
      fields: {
        name: 'Intro Hub',
        shortName: 'Intro Hub',
        year: 2026,
        summary: 'A site.',
        stack: ['Next.js'],
        links: [{ label: 'Live site', url: 'https://example.com/' }],
      },
    },
  ],
  site: {
    fields: { name: 'Justin Abuyuan', phrases: ['one', 'two'], email: 'a@b.c' },
    resume: file('resume.pdf', 'application/pdf'),
  },
  more: {
    fields: {
      stats: [{ value: '3', label: 'hackathons' }],
      stack: [{ group: 'Web', items: ['React'] }],
      showCommits: false,
      showSpotify: false,
    },
    draft: { blurb: 'Draft blurb.' },
  },
  openItems: ['Jitto: load time line.'],
}

const read = async () => Buffer.from('x')

describe('seed', () => {
  it('creates jobs, projects, site and more with fixed ids', async () => {
    const { client, docs } = fakeClient()
    const first = await seed(client, content, read)
    expect(first.created).toEqual(
      expect.arrayContaining(['job-carta', 'job-jitto', 'project-intro-hub', 'site', 'more']),
    )
    expect(docs.get('job-carta')?.slug).toEqual({ _type: 'slug', current: 'carta' })
    expect(docs.get('job-carta')?.picture).toMatchObject({
      alt: 'A picture',
      asset: { _ref: expect.any(String) },
    })
    expect(docs.get('site')?.resume).toMatchObject({ asset: { _ref: expect.any(String) } })
  })

  it('is idempotent and never overwrites Justin’s edits', async () => {
    const { client, docs, assets } = fakeClient()
    await seed(client, content, read)
    const uploaded = assets.length
    await client.patch('job-carta').set({ summary: 'My edit.' }).commit()
    const second = await seed(client, content, read)
    expect(second.created).toEqual([])
    expect(second.filled).toEqual([])
    expect(docs.get('job-carta')?.summary).toBe('My edit.')
    expect(assets).toHaveLength(uploaded)
  })

  it('saves unapproved text under drafts. ids, not published', async () => {
    const { client, docs } = fakeClient()
    const result = await seed(client, content, read)
    expect(docs.get('job-carta')?.summary).toBe('Published summary.')
    expect(docs.get('drafts.job-carta')).toMatchObject({
      summary: 'Unapproved summary.',
      stack: ['Docker'],
      company: 'Carta',
    })
    expect(docs.get('more')?.blurb).toBeUndefined()
    expect(docs.get('drafts.more')?.blurb).toBe('Draft blurb.')
    expect(result.created).toEqual(expect.arrayContaining(['drafts.job-carta', 'drafts.more']))
    expect(docs.has('drafts.job-jitto')).toBe(false)
  })

  it('fills site and more only while their main field is empty', async () => {
    const { client, docs } = fakeClient()
    await client.createIfNotExists({ _id: 'site', _type: 'site', name: 'Edited name' })
    await client.createIfNotExists({ _id: 'more', _type: 'more' })
    const result = await seed(client, content, read)
    expect(docs.get('site')).toEqual({ _id: 'site', _type: 'site', name: 'Edited name' })
    expect(result.skipped).toContain('site')
    expect(docs.get('more')?.stats).toEqual([{ value: '3', label: 'hackathons' }])
    expect(result.filled).toContain('more')
    expect(result.created).not.toContain('more')
  })

  it('does not refill an emptied field once the main field is set', async () => {
    const { client, docs } = fakeClient()
    await client.createIfNotExists({ _id: 'more', _type: 'more', blurb: 'Mine.' })
    await seed(client, content, read)
    expect(docs.get('more')).toEqual({ _id: 'more', _type: 'more', blurb: 'Mine.' })
  })

  it('does not upload a file whose name was already seeded', async () => {
    const { client, assets } = fakeClient()
    await client.assets.upload('file', Buffer.from('x'), { filename: 'resume.pdf' })
    await seed(client, content, read)
    expect(assets.filter((a) => a.originalFilename === 'resume.pdf')).toHaveLength(1)
  })
})

describe('checkTarget', () => {
  it('requires the --dataset flag', () => {
    expect(checkTarget({ argv: [], envDataset: 'development' })).toMatchObject({ ok: false })
  })
  it('refuses a dataset different from the one in the environment', () => {
    const r = checkTarget({
      argv: ['--dataset', 'production', '--yes-production'],
      envDataset: 'development',
    })
    expect(r).toMatchObject({ ok: false })
  })
  it('accepts development when it matches', () => {
    expect(checkTarget({ argv: ['--dataset', 'development'], envDataset: 'development' })).toEqual({
      ok: true,
      dataset: 'development',
    })
  })
  it('also accepts --dataset=development', () => {
    expect(checkTarget({ argv: ['--dataset=development'], envDataset: 'development' })).toEqual({
      ok: true,
      dataset: 'development',
    })
  })
  it('refuses production without --yes-production', () => {
    const r = checkTarget({ argv: ['--dataset', 'production'], envDataset: 'production' })
    expect(r).toMatchObject({ ok: false })
  })
  it('allows production with --yes-production', () => {
    expect(
      checkTarget({
        argv: ['--dataset', 'production', '--yes-production'],
        envDataset: 'production',
      }),
    ).toEqual({ ok: true, dataset: 'production' })
  })
  it('refuses an unknown dataset name', () => {
    expect(checkTarget({ argv: ['--dataset', 'staging'], envDataset: 'staging' })).toMatchObject({
      ok: false,
    })
  })
})

describe('the real seed content', () => {
  it('stays inside the Studio limits, except the items listed as open', async () => {
    const { seedContent } = await import('../../scripts/seed/content')
    const { JOB_SUMMARY_MAX, PROJECT_SUMMARY_MAX, SHORT_NAME_MAX, validateMonth } = await import(
      '../../src/sanity/validate'
    )
    for (const job of seedContent.jobs) {
      expect(job.fields.summary.length).toBeLessThanOrEqual(JOB_SUMMARY_MAX)
      expect(job.fields.shortName.length).toBeLessThanOrEqual(SHORT_NAME_MAX)
      expect(validateMonth(job.fields.start)).toBe(true)
      expect(validateMonth(job.fields.end)).toBe(true)
    }
    for (const project of seedContent.projects) {
      expect(project.fields.summary.length).toBeLessThanOrEqual(PROJECT_SUMMARY_MAX)
      // "Black Magic II" is 14 characters: listed as an open item for Justin.
      if (project.slug !== 'black-magic-ii') {
        expect(project.fields.shortName.length).toBeLessThanOrEqual(SHORT_NAME_MAX)
      }
    }
    expect(seedContent.openItems.some((i) => i.includes('Black Magic II'))).toBe(true)
  })
})
