import { createSchema, validateDocument } from 'sanity'
import { describe, expect, it } from 'vitest'
import { schemaTypes } from '@/sanity/schema'
import { singletonActions, withoutSingletons } from '@/sanity/structure'
import {
  JOB_SUMMARY_MAX,
  LINKS_MAX,
  PROJECT_SUMMARY_MAX,
  SHORT_NAME_MAX,
  STATS_MAX,
} from '@/sanity/validate'

const schema = createSchema({ name: 'test', types: schemaTypes })

// A stand-in client: slug uniqueness asks the dataset, and here nothing else exists.
// Uploaded files are looked up by id, as the Studio does; slug checks find no clash.
const assets = new Map<string, { mimeType: string; size: number }>()
const client = {
  fetch: async (query: string, params: { id?: string }) =>
    query.includes('mimeType') ? (assets.get(params.id ?? '') ?? null) : true,
  withConfig: () => client,
}
const workspace = { schema, getClient: () => client, i18n: undefined } as never

type Doc = Record<string, unknown>
// The compiled schema is loosely typed; this view is enough to look inside it.
type Compiled = {
  name: string
  description?: string
  type: Compiled
  of: Compiled[]
  options: { list: { value: string }[] }
  decorators: { value: string }[]
  fields: Compiled[]
}
const typeOf = (name: string) => schema.get(name) as unknown as Compiled
const text = (n: number) => 'a'.repeat(n)
const image = (alt?: string, mimeType = 'image/png', size = 1000) => {
  const id = `image-${mimeType.replace('/', '')}${size}-10x10-png`
  assets.set(id, { mimeType, size })
  return { _type: 'image', alt, asset: { _type: 'reference', _ref: id } }
}

const job = (over: Doc = {}): Doc => ({
  _id: 'job1',
  _type: 'job',
  company: 'Acme',
  shortName: 'Acme',
  slug: { _type: 'slug', current: 'acme' },
  role: 'Engineer',
  start: '2025-01',
  summary: 'Built things.',
  ...over,
})
const project = (over: Doc = {}): Doc => ({
  _id: 'project1',
  _type: 'project',
  name: 'Thing',
  shortName: 'Thing',
  slug: { _type: 'slug', current: 'thing' },
  year: 2026,
  summary: 'A thing.',
  ...over,
})

async function problems(document: Doc) {
  const markers = await validateDocument({
    document: document as never,
    workspace,
    getDocumentExists: async () => true,
    customValidation: true,
  })
  return markers.filter((m) => m.level === 'error')
}
const messages = async (d: Doc) => (await problems(d)).map((m) => m.message)

describe('schema', () => {
  it('accepts a complete job and a complete project', async () => {
    expect(await messages(job())).toEqual([])
    expect(await messages(project())).toEqual([])
  })

  it('refuses publishing a job without a summary', async () => {
    const found = await problems(job({ summary: undefined }))
    expect(found.some((m) => m.path.join('.') === 'summary')).toBe(true)
  })

  it('refuses a missing company, role and start', async () => {
    const paths = (
      await problems(job({ company: undefined, role: undefined, start: undefined }))
    ).map((m) => m.path.join('.'))
    expect(paths).toEqual(expect.arrayContaining(['company', 'role', 'start']))
  })

  it('refuses a 13 character short name, a 141 character job summary and a 161 character project summary', async () => {
    expect(await messages(job({ shortName: text(SHORT_NAME_MAX) }))).toEqual([])
    expect(
      (await problems(job({ shortName: text(SHORT_NAME_MAX + 1) }))).map((m) => m.path.join('.')),
    ).toEqual(['shortName'])
    expect(await messages(job({ summary: text(JOB_SUMMARY_MAX) }))).toEqual([])
    expect(
      (await problems(job({ summary: text(JOB_SUMMARY_MAX + 1) }))).map((m) => m.path.join('.')),
    ).toEqual(['summary'])
    expect(await messages(project({ summary: text(PROJECT_SUMMARY_MAX) }))).toEqual([])
    expect(
      (await problems(project({ summary: text(PROJECT_SUMMARY_MAX + 1) }))).map((m) =>
        m.path.join('.'),
      ),
    ).toEqual(['summary'])
  })

  it('checks month text and that the end is not before the start', async () => {
    expect(await messages(job({ start: 'Jan 2026' }))).toContain('Write the month like 2026-01.')
    expect(await messages(job({ start: '2025-05', end: '2025-01' }))).toContain(
      "The end month can't be before the start month.",
    )
    expect(await messages(job({ start: '2025-05', end: '2025-06' }))).toEqual([])
  })

  it('refuses a fourth project link and a ninth fun stat', async () => {
    const link = (i: number) => ({ _key: `l${i}`, label: 'Site', url: 'https://example.com' })
    const stat = (i: number) => ({ _key: `s${i}`, value: '1', label: 'thing' })
    const links = (n: number) => Array.from({ length: n }, (_, i) => link(i))
    const stats = (n: number) => Array.from({ length: n }, (_, i) => stat(i))

    expect(await messages(project({ links: links(LINKS_MAX) }))).toEqual([])
    expect(
      (await problems(project({ links: links(LINKS_MAX + 1) }))).map((m) => m.path.join('.')),
    ).toEqual(['links'])
    const more = { _id: 'more', _type: 'more' }
    expect(await messages({ ...more, stats: stats(STATS_MAX) })).toEqual([])
    expect(
      (await problems({ ...more, stats: stats(STATS_MAX + 1) })).map((m) => m.path.join('.')),
    ).toEqual(['stats'])
  })

  it('refuses a project link that does not start with https://', async () => {
    const found = await messages(
      project({ links: [{ _key: 'a', label: 'Site', url: 'javascript:alert(1)' }] }),
    )
    expect(found).toContain('Start the address with https://')
  })

  it('exposes exactly the field names in the table', () => {
    const names = (type: string) =>
      typeOf(type)
        .fields.map((f) => f.name)
        .sort()
    expect(names('job')).toEqual(
      [
        'company',
        'shortName',
        'slug',
        'role',
        'start',
        'end',
        'summary',
        'stack',
        'picture',
        'details',
      ].sort(),
    )
    expect(names('project')).toEqual(
      [
        'name',
        'shortName',
        'slug',
        'year',
        'summary',
        'stack',
        'picture',
        'links',
        'details',
        'orderRank',
      ].sort(),
    )
    expect(names('site')).toEqual(
      [
        'name',
        'phrases',
        'status',
        'currently',
        'email',
        'github',
        'linkedin',
        'webring',
        'resume',
        'searchTitle',
        'searchDescription',
      ].sort(),
    )
    expect(names('more')).toEqual(['blurb', 'stats', 'stack', 'showCommits', 'showSpotify'].sort())
  })

  it('allows only h3 and h4, bold, italic, links, lists and the four blocks in details', () => {
    const details = typeOf('job').fields.find((f) => f.name === 'details')!.type
    const block = details.of.find((t) => t.name === 'block')!
    const field = (n: string) => block.fields.find((f) => f.name === n)!.type
    const values = (list: { value: string }[]) => list.map((i) => i.value)
    expect(values(field('style').options.list)).toEqual(['normal', 'h3', 'h4'])
    expect(values(field('listItem').options.list)).toEqual(['bullet', 'number'])
    const span = field('children').of[0]
    expect(values(span.decorators)).toEqual(['strong', 'em'])
    expect(field('markDefs').of.map((a) => a.name)).toEqual(['link'])
    expect(details.of.map((t) => t.name).sort()).toEqual(
      ['block', 'code', 'picture', 'picturePair', 'quote'].sort(),
    )
  })

  it('requires alt text on every picture, including those inside details', async () => {
    expect((await problems(job({ picture: image('A desk.') }))).length).toBe(0)
    const noAlt = await problems(job({ picture: image(undefined) }))
    expect(noAlt.some((m) => m.path.join('.') === 'picture.alt')).toBe(true)

    const block = (value: Doc) => ({ _key: 'k', ...value })
    const withDetails = (item: Doc) => job({ details: [block(item)] })

    const single = await problems(
      withDetails({ _type: 'picture', image: image('x'), alt: undefined }),
    )
    expect(single.some((m) => m.path.includes('alt'))).toBe(true)
    expect(
      await problems(withDetails({ _type: 'picture', image: image('x'), alt: 'A desk.' })),
    ).toEqual([])

    const pairNoAlt = await problems(
      withDetails({
        _type: 'picturePair',
        left: image('ok'),
        right: image(undefined),
      }),
    )
    expect(pairNoAlt.some((m) => m.path.includes('right') && m.path.includes('alt'))).toBe(true)
    expect(
      await problems(
        withDetails({ _type: 'picturePair', left: image('ok'), right: image('ok too') }),
      ),
    ).toEqual([])
  })

  it('refuses an svg or an 11 MB picture and a non-pdf resume, using checkAsset', async () => {
    expect(await messages(job({ picture: image('x', 'image/svg+xml') }))).toContain(
      'Pictures must be PNG, JPEG, WebP or AVIF.',
    )
    expect(await messages(job({ picture: image('x', 'image/png', 11 * 1024 * 1024) }))).toContain(
      'This file is over 10 MB. Make it smaller and try again.',
    )
    const file = (mimeType: string) => {
      const id = `file-${mimeType.replace('/', '')}-pdf`
      assets.set(id, { mimeType, size: 1000 })
      return { _type: 'file', asset: { _type: 'reference', _ref: id } }
    }
    const site = { _id: 'site', _type: 'site', name: 'Justin' }
    expect(await messages({ ...site, resume: file('application/zip') })).toContain(
      'The resume must be a PDF.',
    )
    expect(await messages({ ...site, resume: file('application/pdf') })).toEqual([])
  })

  it('has an explanation on every limit', () => {
    const field = (type: string, name: string) =>
      typeOf(type).fields.find((f) => f.name === name)!.type
    expect(field('job', 'shortName').description).toBe(
      '12 characters at most. Words over 10 letters may be cut on phones.',
    )
    for (const [t, n] of [
      ['job', 'summary'],
      ['project', 'summary'],
      ['project', 'links'],
      ['more', 'stats'],
    ]) {
      expect(field(t, n).description).toBeTruthy()
    }
  })

  it('keeps the settings out of "create new" and stops them being deleted or duplicated', () => {
    const templates = ['job', 'project', 'site', 'more'].map((templateId) => ({ templateId }))
    expect(withoutSingletons(templates).map((t) => t.templateId)).toEqual(['job', 'project'])
    const actions = ['publish', 'duplicate', 'delete', 'unpublish', 'restore'].map((action) => ({
      action,
    }))
    expect(singletonActions(actions, 'site').map((a) => a.action)).toEqual(['publish', 'restore'])
    expect(singletonActions(actions, 'job')).toEqual(actions)
  })
})
