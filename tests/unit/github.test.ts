import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleCommits } from '@/lib/sample'

// The data cache is a pass-through here: service.test.ts covers its behaviour. Nothing in this
// file reaches GitHub; every request goes to a fake fetch.
vi.mock('next/cache', () => ({
  unstable_cache: (fn: () => Promise<unknown>) => fn,
}))

const { fetchCalendar, GITHUB_GRAPHQL } = await import('@/lib/github')
const { getCommits } = await import('@/lib/services')
const fixture = await import('../fixtures/content')

const TOKEN = 'ghp_SECRETtoken1234567890'

const goodCalendar = {
  totalContributions: 12,
  weeks: [
    {
      firstDay: '2026-12-13',
      contributionDays: [
        { date: '2026-12-13', contributionCount: 0 },
        { date: '2026-12-14', contributionCount: 5 },
      ],
    },
    {
      firstDay: '2026-12-20',
      contributionDays: [{ date: '2026-12-21', contributionCount: 7 }],
    },
  ],
}
const goodBody = { data: { viewer: { contributionsCollection: { contributionCalendar: goodCalendar } } } }

const answer = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

/** A fake fetch that records its calls and answers with `respond`. */
function fakeFetch(respond: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = []
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} })
    return respond()
  }) as typeof fetch
  return { impl, calls }
}

async function failure(respond: () => Response | Promise<Response>): Promise<Error> {
  const { impl } = fakeFetch(respond)
  const error = await fetchCalendar(TOKEN, impl).then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(Error)
  return error as Error
}

describe('fetchCalendar', () => {
  it('posts the contribution calendar query with the token and a 5 s timeout', async () => {
    const { impl, calls } = fakeFetch(() => answer(200, goodBody))
    expect(await fetchCalendar(TOKEN, impl)).toEqual(goodCalendar)
    expect(calls).toHaveLength(1)
    const [{ url, init }] = calls
    expect(url).toBe('https://api.github.com/graphql')
    expect(GITHUB_GRAPHQL).toBe(url)
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${TOKEN}`)
    expect(init.signal).toBeInstanceOf(AbortSignal)
    const { query } = JSON.parse(String(init.body)) as { query: string }
    expect(query.replace(/\s+/g, ' ')).toContain(
      'viewer { contributionsCollection { contributionCalendar { totalContributions weeks { firstDay contributionDays { date contributionCount } } } } }',
    )
  })

  it('throws on 401 without the token or the body in the message', async () => {
    const e = await failure(() => answer(401, { message: `Bad credentials for ${TOKEN}` }))
    expect(e.message).toMatch(/401/)
    expect(e.message).not.toContain(TOKEN)
    expect(e.message).not.toContain('Bad credentials')
  })

  it('throws on 403 with a rate-limit body', async () => {
    const e = await failure(() =>
      answer(403, { message: 'API rate limit exceeded', documentation_url: 'https://docs.github.com' }),
    )
    expect(e.message).toMatch(/403/)
    expect(e.message).not.toContain(TOKEN)
    expect(e.message).not.toContain('rate limit exceeded')
  })

  it('throws on a GraphQL errors array (even with data beside it)', async () => {
    const e = await failure(() =>
      answer(200, { ...goodBody, errors: [{ type: 'INSUFFICIENT_SCOPES', message: `token ${TOKEN} lacks read:user` }] }),
    )
    expect(e.message).toMatch(/error/)
    expect(e.message).not.toContain(TOKEN)
  })

  it('throws on a timeout (the request is cancelled)', async () => {
    const e = await failure(() => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    })
    expect(e.message).toMatch(/TimeoutError/)
    expect(e.message).not.toContain(TOKEN)
  })

  it('throws on a network failure whose message names the token', async () => {
    const e = await failure(() => {
      throw new TypeError(`fetch failed: Authorization Bearer ${TOKEN}`)
    })
    expect(e.message).not.toContain(TOKEN)
  })

  it('throws on a body with no viewer, a calendar in the wrong shape, or no JSON', async () => {
    for (const body of [
      { data: {} },
      { data: { viewer: null } },
      { data: { viewer: { contributionsCollection: { contributionCalendar: { totalContributions: '12', weeks: [] } } } } },
      { data: { viewer: { contributionsCollection: { contributionCalendar: { totalContributions: 1, weeks: [{ firstDay: '2026-12-20' }] } } } } },
      `<html>${TOKEN}</html>`,
    ]) {
      const e = await failure(() => answer(200, body))
      expect(e.message).not.toContain(TOKEN)
    }
  })
})

describe('getCommits', () => {
  const realFetch = globalThis.fetch
  let calls: { url: string; init: RequestInit }[]

  beforeEach(() => {
    vi.stubEnv('CONTENT_SOURCE', '')
    vi.stubEnv('VERCEL_ENV', '')
    vi.stubEnv('GITHUB_TOKEN', '')
    const fake = fakeFetch(() => answer(200, goodBody))
    calls = fake.calls
    vi.stubGlobal('fetch', fake.impl)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    expect(globalThis.fetch).toBe(realFetch)
  })

  it('serves the fixture commits in fixture builds, without asking GitHub', async () => {
    vi.stubEnv('CONTENT_SOURCE', 'fixture')
    vi.stubEnv('GITHUB_TOKEN', TOKEN)
    expect(await getCommits()).toEqual(fixture.commits)
    expect(calls).toHaveLength(0)
  })

  it('serves the sample outside production when there is no token', async () => {
    expect(await getCommits()).toEqual(sampleCommits)
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect(await getCommits()).toEqual(sampleCommits)
    expect(calls).toHaveLength(0)
  })

  it('hides the block (null) in production when there is no token', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    expect(await getCommits()).toBeNull()
    expect(calls).toHaveLength(0)
  })

  it('reads GitHub when the token is set and turns the answer into Commits', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('GITHUB_TOKEN', TOKEN)
    const commits = await getCommits()
    expect(calls).toHaveLength(1)
    expect(commits).toMatchObject({
      total: 12,
      weeks: [
        { start: '2026-12-13', total: 5 },
        { start: '2026-12-20', total: 7 },
      ],
    })
    expect(commits!.months).toHaveLength(12)
  })

  it('returns null, never throws, when GitHub fails or the year is empty', async () => {
    vi.stubEnv('GITHUB_TOKEN', TOKEN)
    vi.stubGlobal('fetch', fakeFetch(() => answer(401, {})).impl)
    await expect(getCommits()).resolves.toBeNull()
    const empty = { ...goodCalendar, totalContributions: 0, weeks: [] }
    vi.stubGlobal(
      'fetch',
      fakeFetch(() => answer(200, { data: { viewer: { contributionsCollection: { contributionCalendar: empty } } } })).impl,
    )
    await expect(getCommits()).resolves.toBeNull()
  })
})

describe('fixture commits', () => {
  it('have enough weeks for 26 and one clear busiest week', () => {
    const { weeks, months, total, sentence } = fixture.commits
    expect(weeks.length).toBeGreaterThanOrEqual(26)
    const top = Math.max(...weeks.map((w) => w.total))
    expect(weeks.filter((w) => w.total === top)).toHaveLength(1)
    expect(months).toHaveLength(12)
    expect(weeks.reduce((s, w) => s + w.total, 0)).toBe(total)
    expect(months.reduce((s, m) => s + m.total, 0)).toBe(total)
    expect(sentence.endsWith('.')).toBe(true)
  })
})
