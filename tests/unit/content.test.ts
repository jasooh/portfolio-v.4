import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown> & { _id: string; _type: string }
type Call = {
  query: string
  params: Record<string, unknown>
  options: Record<string, unknown>
  who: string
}

const state = vi.hoisted(() => ({
  docs: [] as Doc[],
  calls: [] as Call[],
  tokenAsked: 0,
}))

// A tiny stand-in for Sanity: it understands the perspective, the document type and the slug.
function makeFake(who: string, defaultPerspective: string) {
  return {
    config: () => ({ projectId: 'proj', dataset: 'development' }),
    fetch: async (
      query: string,
      params: Record<string, unknown> = {},
      options: Record<string, unknown> = {},
    ) => {
      state.calls.push({ query, params, options, who })
      const perspective = (options.perspective as string | undefined) ?? defaultPerspective
      const byBase = new Map<string, Doc>()
      for (const d of state.docs) {
        const isDraft = d._id.startsWith('drafts.')
        if (isDraft && perspective === 'published') continue
        const base = d._id.replace(/^drafts\./, '')
        if (!byBase.has(base) || isDraft) byBase.set(base, { ...d, _id: base })
      }
      // The sitemap's one query: published jobs and projects, and the site and more update times.
      if (query.includes('"docs":')) {
        const all = [...byBase.values()]
        return {
          docs: all.filter((d) => d._type === 'job' || d._type === 'project').sort((a, b) => String(a.orderRank).localeCompare(String(b.orderRank))),
          home: all.filter((d) => d._id === 'site' || d._id === 'more').map((d) => d._updatedAt ?? null),
        }
      }
      const type = /_type == "(\w+)"/.exec(query)?.[1]
      let rows = [...byBase.values()].filter((d) => d._type === type)
      if (query.includes('$slug')) rows = rows.filter((d) => d.slug === params.slug)
      if (query.includes('order(orderRank)')) {
        rows.sort((a, b) => String(a.orderRank).localeCompare(String(b.orderRank)))
      }
      return query.includes('[0]') ? (rows[0] ?? null) : rows
    },
  }
}

vi.mock('@/sanity/client', () => ({
  client: makeFake('public', 'published'),
  getDraftClient: () => {
    state.tokenAsked += 1
    return makeFake('draft', 'drafts')
  },
}))

const content = await import('@/lib/content')

const asset = {
  _id: 'image-abc123-800x600-jpg',
  metadata: { dimensions: { width: 800, height: 600 } },
}
const job = (over: Partial<Doc> = {}): Doc => ({
  _id: 'job-a',
  _type: 'job',
  slug: 'a',
  company: 'Acme',
  shortName: 'Acme',
  role: 'Dev',
  start: '2020-01',
  end: '2021-01',
  summary: 's',
  stack: ['TS'],
  picture: { alt: 'A picture', hotspot: { x: 0.25, y: 0.75 }, asset },
  body: [{ _type: 'block', _key: 'k', children: [] }],
  ...over,
})

beforeEach(() => {
  state.docs = []
  state.calls = []
  state.tokenAsked = 0
  delete process.env.CONTENT_SOURCE
})

describe('getJobs', () => {
  it('returns published jobs only, newest first', async () => {
    state.docs = [
      job({ _id: 'job-old', slug: 'old', start: '2018-01', end: '2019-01' }),
      job({ _id: 'job-new', slug: 'new', start: '2023-01', end: null }),
      job({ _id: 'drafts.job-secret', slug: 'secret', start: '2025-01' }),
    ]
    const jobs = await content.getJobs()
    expect(jobs.map((j) => j.slug)).toEqual(['new', 'old'])
  })

  it('breaks start-month ties with the job that has no end first', async () => {
    state.docs = [
      job({ _id: 'job-1', slug: 'ended', start: '2022-01', end: '2022-06' }),
      job({ _id: 'job-2', slug: 'current', start: '2022-01', end: null }),
    ]
    expect((await content.getJobs()).map((j) => j.slug)).toEqual(['current', 'ended'])
  })

  it('turns the picture into a url with size, text and hotspot', async () => {
    state.docs = [job()]
    const [j] = await content.getJobs()
    expect(j.picture).toMatchObject({
      width: 800,
      height: 600,
      alt: 'A picture',
      hotspotX: 0.25,
      hotspotY: 0.75,
    })
    expect(j.picture!.url).toContain('cdn.sanity.io/images/proj/development/abc123-800x600.jpg')
  })

  it('returns picture: null when the picture or its asset is missing, and still returns the job', async () => {
    state.docs = [
      job({ _id: 'job-none', slug: 'none', picture: null }),
      job({
        _id: 'job-dangling',
        slug: 'dangling',
        picture: { alt: 'x', hotspot: null, asset: null },
      }),
    ]
    const jobs = await content.getJobs()
    expect(jobs).toHaveLength(2)
    expect(jobs.every((j) => j.picture === null)).toBe(true)
  })

  it('defaults a missing hotspot to the centre and a missing stack to empty', async () => {
    state.docs = [job({ stack: null, picture: { alt: 'x', hotspot: null, asset } })]
    const [j] = await content.getJobs()
    expect(j.stack).toEqual([])
    expect(j.picture).toMatchObject({ hotspotX: 0.5, hotspotY: 0.5 })
  })
})

describe('getProjects', () => {
  it('returns projects in dragged order (by orderRank)', async () => {
    state.docs = [
      { _id: 'p-b', _type: 'project', slug: 'b', name: 'B', orderRank: '0|b', year: 2022 },
      { _id: 'p-a', _type: 'project', slug: 'a', name: 'A', orderRank: '0|a', year: 2021 },
    ]
    expect((await content.getProjects()).map((p) => p.slug)).toEqual(['a', 'b'])
  })

  it('drops links without an address and defaults missing lists', async () => {
    state.docs = [
      {
        _id: 'p',
        _type: 'project',
        slug: 'a',
        name: 'A',
        orderRank: '0|a',
        year: 2021,
        links: [
          { label: 'Site', url: 'https://x.dev' },
          { label: 'Bad', url: null },
        ],
        stack: null,
      },
    ]
    const [p] = await content.getProjects()
    expect(p.links).toEqual([{ label: 'Site', url: 'https://x.dev' }])
    expect(p.stack).toEqual([])
  })
})

describe('details', () => {
  it('returns null for an unknown slug', async () => {
    state.docs = [job()]
    expect(await content.getJobDetails('nope', false)).toBeNull()
    expect(await content.getProjectDetails('nope', false)).toBeNull()
  })

  it('returns null for a draft unless draft is true', async () => {
    state.docs = [job({ _id: 'drafts.job-x', slug: 'x' })]
    expect(await content.getJobDetails('x', false)).toBeNull()
    const found = await content.getJobDetails('x', true)
    expect(found?.job.slug).toBe('x')
    expect(found?.body).toHaveLength(1)
  })

  it('turns pictures in details into plain data and drops ones whose file is gone', async () => {
    state.docs = [
      job({
        body: [
          { _type: 'block', _key: 'k', children: [] },
          { _type: 'picture', _key: 'p1', alt: 'Seen', image: { asset } },
          { _type: 'picture', _key: 'p2', alt: 'Gone', image: { asset: null } },
          { _type: 'picturePair', _key: 'p3', left: { alt: 'L', asset: null }, right: { alt: 'R', asset: null } },
          { _type: 'picturePair', _key: 'p4', left: { alt: 'L', asset }, right: { alt: 'R', asset: null } },
        ],
      }),
    ]
    const body = (await content.getJobDetails('a', false))?.body as unknown as { _key: string; picture: object; left: object; right: object | null }[]
    expect(body.map((b) => b._key)).toEqual(['k', 'p1', 'p4'])
    expect(body[1].picture).toMatchObject({ alt: 'Seen', width: 800, height: 600 })
    expect(body[2].left).toMatchObject({ alt: 'L' })
    expect(body[2].right).toBeNull()
  })

  it('returns body null when every block was a missing picture', async () => {
    state.docs = [job({ body: [{ _type: 'picture', _key: 'p', image: { asset: null } }] })]
    expect((await content.getJobDetails('a', false))?.body).toBeNull()
  })

  it('returns body null when there are no details', async () => {
    state.docs = [job({ body: null })]
    expect((await content.getJobDetails('a', false))?.body).toBeNull()
  })
})

describe('getSite', () => {
  it('returns usable defaults when nothing has been filled in', async () => {
    const site = await content.getSite()
    expect(site).toMatchObject({
      name: '',
      phrases: [],
      status: null,
      currently: null,
      hasResume: false,
      searchTitle: '',
      searchDescription: '',
    })
    const more = await content.getMore()
    expect(more).toEqual({
      blurb: null,
      stats: [],
      stack: [],
      showCommits: false,
      showSpotify: false,
    })
  })

  it('leaves out blank phrases', async () => {
    state.docs = [
      { _id: 'site', _type: 'site', name: 'J', phrases: ['Dev', '', '  ', null, 'Maker'] },
    ]
    expect((await content.getSite()).phrases).toEqual(['Dev', 'Maker'])
  })

  it('works out the currently line from the current job when none is typed', async () => {
    state.docs = [
      { _id: 'site', _type: 'site', name: 'J' },
      job({ _id: 'job-now', slug: 'now', shortName: 'Nowco', start: '2000-01', end: null }),
    ]
    expect((await content.getSite()).currently).toBe('Currently at Nowco.')
  })

  it('keeps a typed currently line and reports the resume', async () => {
    state.docs = [
      {
        _id: 'site',
        _type: 'site',
        name: 'J',
        currently: 'Building things.',
        resumeUrl: 'https://cdn.sanity.io/files/r.pdf',
      },
    ]
    const site = await content.getSite()
    expect(site.currently).toBe('Building things.')
    expect(site.hasResume).toBe(true)
    expect(await content.getResumeUrl()).toBe('https://cdn.sanity.io/files/r.pdf')
  })

  it('has no resume url when none is uploaded', async () => {
    state.docs = [{ _id: 'site', _type: 'site', name: 'J' }]
    expect(await content.getResumeUrl()).toBeNull()
  })
})

describe('getMore', () => {
  it('leaves out empty stack groups and stats missing a value or label', async () => {
    state.docs = [
      {
        _id: 'more',
        _type: 'more',
        blurb: 'hi',
        showCommits: true,
        stats: [
          { value: '1', label: 'a' },
          { value: '', label: 'b' },
        ],
        stack: [
          { group: 'Web', items: ['TS', ''] },
          { group: 'Empty', items: [] },
          { group: 'None', items: null },
        ],
      },
    ]
    const more = await content.getMore()
    expect(more.stack).toEqual([{ group: 'Web', items: ['TS'] }])
    expect(more.stats).toEqual([{ value: '1', label: 'a' }])
    expect(more.showCommits).toBe(true)
  })
})

describe('getSitemapEntries', () => {
  it('lists home, then published jobs newest first, then projects in order, with update times', async () => {
    state.docs = [
      job({ _id: 'old', slug: 'old', start: '2019-01', _updatedAt: '2026-01-05T10:00:00Z' }),
      job({ _id: 'new', slug: 'new', start: '2024-01', end: null, _updatedAt: '2026-03-01T10:00:00Z' }),
      job({ _id: 'drafts.hidden', slug: 'hidden', _updatedAt: '2026-12-01T00:00:00Z' }),
      job({ _id: 'noslug', slug: undefined, _updatedAt: '2026-12-02T00:00:00Z' }),
      { _id: 'p2', _type: 'project', slug: 'second', orderRank: 'b', _updatedAt: 'not a date' },
      { _id: 'p1', _type: 'project', slug: 'first', orderRank: 'a', _updatedAt: '2026-02-01T00:00:00Z' },
      { _id: 'site', _type: 'site', _updatedAt: '2026-04-01T00:00:00Z' },
      { _id: 'more', _type: 'more', _updatedAt: '2025-01-01T00:00:00Z' },
    ]
    expect(await content.getSitemapEntries()).toEqual([
      { path: '/', updatedAt: '2026-04-01T00:00:00.000Z' },
      { path: '/work/new', updatedAt: '2026-03-01T10:00:00.000Z' },
      { path: '/work/old', updatedAt: '2026-01-05T10:00:00.000Z' },
      { path: '/projects/first', updatedAt: '2026-02-01T00:00:00.000Z' },
      { path: '/projects/second', updatedAt: null },
    ])
    expect(state.calls.at(-1)!.options).toMatchObject({ perspective: 'published', next: { tags: content.ALL_TAGS } })
  })

  it('still lists home with nothing published', async () => {
    expect(await content.getSitemapEntries()).toEqual([{ path: '/', updatedAt: null }])
  })
})

describe('which copy of the data is read', () => {
  it('never asks for drafts unless draft is true', async () => {
    state.docs = [
      job(),
      { _id: 'site', _type: 'site', name: 'J' },
      { _id: 'more', _type: 'more' },
      { _id: 'p', _type: 'project', slug: 'p', orderRank: 'a' },
    ]
    await content.getJobs()
    await content.getProjects()
    await content.getSite()
    await content.getMore()
    await content.getResumeUrl()
    await content.getJobDetails('a', false)
    await content.getProjectDetails('p', false)
    expect(state.calls.length).toBeGreaterThan(0)
    for (const c of state.calls) {
      expect(c.who).toBe('public')
      expect(c.options.perspective).toBe('published')
    }
    expect(state.tokenAsked).toBe(0)
  })

  it('uses the drafts client only when draft is true', async () => {
    state.docs = [job()]
    await content.getJobDetails('a', true)
    expect(state.tokenAsked).toBe(1)
    expect(state.calls.at(-1)).toMatchObject({ who: 'draft' })
    expect(state.calls.at(-1)!.options.perspective).toBe('drafts')
  })

  it('tags every public read so a publish can refresh it', async () => {
    state.docs = [job()]
    await content.getJobs()
    await content.getSite()
    const tagsOf = (i: number) => (state.calls[i].options.next as { tags: string[] }).tags
    expect(tagsOf(0)).toEqual(content.tagsFor('job'))
    expect(tagsOf(1)).toEqual(expect.arrayContaining(content.tagsFor('site')))
  })

  it('reads the fixture instead of Sanity when CONTENT_SOURCE is fixture', async () => {
    process.env.CONTENT_SOURCE = 'fixture'
    const jobs = await content.getJobs()
    expect(jobs.length).toBeGreaterThan(0)
    expect(state.calls).toHaveLength(0)
    expect(await content.getJobDetails('draft-job', false)).toBeNull()
    expect((await content.getJobDetails('draft-job', true))?.job.slug).toBe('draft-job')
  })
})

describe('tagsFor', () => {
  it('gives stable tags, and the site depends on jobs for its currently line', () => {
    expect(content.tagsFor('job')).toEqual(['job'])
    expect(content.tagsFor('project')).toEqual(['project'])
    expect(content.tagsFor('more')).toEqual(['more'])
    expect(content.tagsFor('site')).toEqual(['site', 'job'])
  })
})
