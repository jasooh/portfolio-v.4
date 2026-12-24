import { describe, expect, it } from 'vitest'
import {
  fetchText,
  hasCommitsMarker,
  runServiceCheck,
  songProblem,
  switchesUrl,
  type Fetch,
} from '../../scripts/service-check'

const SITE = 'https://example.test'
// As a real build renders it (checked against .next/server/app/index.html of a fixture build).
const HOME_WITH_COMMITS =
  '<html><body><section id="more"><div data-commits="true"><h3>Commits</h3></div></section></body></html>'
const HOME_WITHOUT_COMMITS =
  '<html><body><section id="more"><p data-blurb="">hi</p></section></body></html>'
const SONG = JSON.stringify({ current: { title: 'A', artist: 'B' }, before: [] })
const NO_SONG = JSON.stringify({ current: null, before: [] })

type Answer = { status?: number; body: string } | Error

/** A fake fetch that answers by address and remembers every address it was asked for. */
function fakeFetch(answers: Record<string, Answer | Answer[]>) {
  const asked: string[] = []
  const fetch: Fetch = async (input) => {
    const url = String(input)
    asked.push(url)
    const key = Object.keys(answers).find((k) => url.startsWith(k))
    if (!key) throw new Error(`unexpected request to ${url}`)
    const entry = answers[key]
    const answer = Array.isArray(entry) ? (entry.length > 1 ? entry.shift()! : entry[0]) : entry
    if (answer instanceof Error) throw answer
    return new Response(answer.body, { status: answer.status ?? 200 })
  }
  return { fetch, asked }
}

const sanity = (result: unknown): Answer => ({ body: JSON.stringify({ result }) })
const SWITCHES = 'https://abc123.apicdn.sanity.io/'
const env = { SITE_URL: SITE, SANITY_PROJECT_ID: 'abc123', SANITY_DATASET: 'production' }
const noWait = async () => {}

describe('hasCommitsMarker', () => {
  it('finds the commits block as React renders it', () => {
    expect(hasCommitsMarker(HOME_WITH_COMMITS)).toBe(true)
    expect(hasCommitsMarker('<div class="x" data-commits>')).toBe(true)
  })

  it('does not take other attributes or plain words for it', () => {
    expect(hasCommitsMarker(HOME_WITHOUT_COMMITS)).toBe(false)
    expect(hasCommitsMarker('<div data-commits-old="">')).toBe(false)
    expect(hasCommitsMarker('<p>the data-commits attribute</p>')).toBe(false)
  })
})

describe('songProblem', () => {
  it('is fine with a current song', () => {
    expect(songProblem(SONG)).toBeNull()
  })

  it('names a missing song, a wrong shape and text that is not JSON', () => {
    expect(songProblem(NO_SONG)).toMatch(/no current song/)
    expect(songProblem('{"before":[]}')).toMatch(/no current song/)
    expect(songProblem('[]')).toMatch(/no current song/)
    expect(songProblem('<html>oops</html>')).toMatch(/not JSON/)
  })
})

describe('switchesUrl', () => {
  it('asks the public CDN for the published More switches, with no token', () => {
    const url = switchesUrl('abc123', 'production')
    expect(url.host).toBe('abc123.apicdn.sanity.io')
    expect(url.pathname).toBe('/v2026-12-22/data/query/production')
    expect(url.searchParams.get('query')).toBe(
      '*[_type == "more" && _id == "more"][0]{showCommits, showSpotify}',
    )
  })
})

describe('fetchText', () => {
  it('tries again after a failure and returns the first good answer', async () => {
    const { fetch, asked } = fakeFetch({
      [SITE]: [new Error('timed out'), { status: 502, body: 'bad' }, { body: 'ok' }],
    })
    expect(await fetchText(SITE, { fetch, wait: noWait })).toBe('ok')
    expect(asked).toHaveLength(3)
  })

  it('gives up after three tries with the last reason', async () => {
    const { fetch, asked } = fakeFetch({ [SITE]: { status: 500, body: 'down' } })
    await expect(fetchText(SITE, { fetch, wait: noWait })).rejects.toThrow(/HTTP 500/)
    expect(asked).toHaveLength(3)
  })
})

describe('runServiceCheck', () => {
  const run = (
    answers: Record<string, Answer | Answer[]>,
    e: Record<string, string | undefined> = env,
  ) => {
    const { fetch, asked } = fakeFetch(answers)
    return runServiceCheck(e, { fetch, wait: noWait }).then((r) => ({ ...r, asked }))
  }

  it('skips, and passes, while SITE_URL is not set', async () => {
    const r = await run({}, { SITE_URL: '' })
    expect(r.ok).toBe(true)
    expect(r.lines.join('\n')).toMatch(/SITE_URL is not set/)
    expect(r.asked).toEqual([])
  })

  it('passes when both blocks are on and working', async () => {
    const r = await run({
      [SWITCHES]: sanity({ showCommits: true, showSpotify: true }),
      [`${SITE}/api/song`]: { body: SONG },
      [`${SITE}/`]: { body: HOME_WITH_COMMITS },
    })
    expect(r.ok).toBe(true)
  })

  it('fails when the Spotify block is on and there is no current song', async () => {
    const r = await run({
      [SWITCHES]: sanity({ showCommits: true, showSpotify: true }),
      [`${SITE}/api/song`]: { body: NO_SONG },
      [`${SITE}/`]: { body: HOME_WITH_COMMITS },
    })
    expect(r.ok).toBe(false)
    expect(r.lines.join('\n')).toMatch(/FAIL.*song/i)
  })

  it('fails when the commits block is on and missing from the home page', async () => {
    const r = await run({
      [SWITCHES]: sanity({ showCommits: true, showSpotify: true }),
      [`${SITE}/api/song`]: { body: SONG },
      [`${SITE}/`]: { body: HOME_WITHOUT_COMMITS },
    })
    expect(r.ok).toBe(false)
    expect(r.lines.join('\n')).toMatch(/FAIL.*commits/i)
  })

  it('skips each block that is switched off in the Studio, and never asks for the song then', async () => {
    const r = await run({
      [SWITCHES]: sanity({ showCommits: false, showSpotify: false }),
      [`${SITE}/`]: { body: HOME_WITHOUT_COMMITS },
    })
    expect(r.ok).toBe(true)
    expect(r.lines.join('\n')).toMatch(/commits.*switched off/i)
    expect(r.lines.join('\n')).toMatch(/spotify.*switched off/i)
    expect(r.asked.some((u) => u.includes('/api/song'))).toBe(false)
  })

  it('treats a missing More document as both switched off, as the site does', async () => {
    const r = await run({ [SWITCHES]: sanity(null), [`${SITE}/`]: { body: HOME_WITHOUT_COMMITS } })
    expect(r.ok).toBe(true)
  })

  it('fails when the home page does not answer', async () => {
    const r = await run({
      [SWITCHES]: sanity({ showCommits: false, showSpotify: false }),
      [`${SITE}/`]: { status: 503, body: 'down' },
    })
    expect(r.ok).toBe(false)
    expect(r.lines.join('\n')).toMatch(/FAIL.*home page.*HTTP 503/i)
  })

  it('fails when the switches cannot be read, or the Sanity names are missing', async () => {
    const down = await run({
      [SWITCHES]: { status: 500, body: 'x' },
      [`${SITE}/`]: { body: HOME_WITH_COMMITS },
    })
    expect(down.ok).toBe(false)
    expect(down.lines.join('\n')).toMatch(/FAIL.*switches/i)
    const unset = await run({}, { SITE_URL: SITE })
    expect(unset.ok).toBe(false)
    expect(unset.lines.join('\n')).toMatch(/SANITY_PROJECT_ID/)
  })

  it('accepts a SITE_URL with a trailing slash', async () => {
    const r = await run(
      {
        [SWITCHES]: sanity({ showCommits: true, showSpotify: false }),
        [`${SITE}/`]: { body: HOME_WITH_COMMITS },
      },
      { ...env, SITE_URL: `${SITE}/` },
    )
    expect(r.ok).toBe(true)
    expect(r.asked).toContain(`${SITE}/`)
  })
})
