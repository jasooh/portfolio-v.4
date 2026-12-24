/**
 * The weekly service check (.github/workflows/service-check.yml): asks the live site whether the
 * Spotify song and the GitHub commits chart still show, and exits with 1 when one that is switched on
 * does not, so the GitHub run fails and GitHub emails Justin.
 *
 * Run with plain Node 24 (it strips the types itself; no imports beyond Node, no `npm ci`):
 *   SITE_URL=https://justin-abuyuan.xyz SANITY_PROJECT_ID=... SANITY_DATASET=production node scripts/service-check.ts
 *
 * Why it reads the switches from Sanity: the home page cannot tell "switched off in the Studio" from
 * "GitHub or Spotify stopped answering"; both simply leave the block out. So the check reads the
 * published More document (showCommits, showSpotify) the same way the site does, from Sanity's public
 * CDN without a token, and checks only the blocks that are switched on.
 */
import { pathToFileURL } from 'node:url'

export type Fetch = (input: string | URL, init?: RequestInit) => Promise<Response>
type Tools = { fetch: Fetch; wait: (ms: number) => Promise<void> }

const TRIES = 3
const TIMEOUT_MS = 20_000
const WAIT_MS = 10_000

/** The commits block's own attribute (src/sections/Commits.tsx: `<div data-commits>`), inside a tag. */
const COMMITS_MARKER = /<[a-z][^<>]*\sdata-commits(?=[\s=>/])/i

export const hasCommitsMarker = (html: string) => COMMITS_MARKER.test(html)

/** Null when /api/song's answer has a current song, otherwise what is wrong with it. */
export function songProblem(body: string): string | null {
  let data: unknown
  try {
    data = JSON.parse(body)
  } catch {
    return 'the answer is not JSON'
  }
  const current = (data as { current?: unknown } | null)?.current
  if (current === null || typeof current !== 'object') return 'there is no current song'
  return null
}

/** The published More switches, from Sanity's public CDN (no token; the site reads it the same way). */
export function switchesUrl(projectId: string, dataset: string): URL {
  const url = new URL(`https://${projectId}.apicdn.sanity.io/v2026-12-22/data/query/${dataset}`)
  url.searchParams.set('query', '*[_type == "more" && _id == "more"][0]{showCommits, showSpotify}')
  return url
}

/** GET with a time limit, tried up to three times; throws the last reason when every try failed. */
export async function fetchText(url: string | URL, { fetch, wait }: Tools): Promise<string> {
  let reason = ''
  for (let i = 1; i <= TRIES; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'follow' })
      if (res.ok) return await res.text()
      reason = `HTTP ${res.status}`
    } catch (err) {
      reason = err instanceof Error ? err.message : String(err)
    }
    if (i < TRIES) await wait(WAIT_MS)
  }
  throw new Error(`${reason} (after ${TRIES} tries)`)
}

/** Runs every check and returns the lines to print; ok is false when the run should fail. */
export async function runServiceCheck(
  env: Record<string, string | undefined>,
  tools: Tools,
): Promise<{ ok: boolean; lines: string[] }> {
  const lines: string[] = []
  const site = (env.SITE_URL ?? '').trim().replace(/\/+$/, '')
  if (!site) {
    lines.push(
      'SKIP: SITE_URL is not set, so there is no live site to check yet. Set the SITE_URL repository variable after launch.',
    )
    return { ok: true, lines }
  }
  const projectId = env.SANITY_PROJECT_ID?.trim()
  const dataset = env.SANITY_DATASET?.trim()
  if (!projectId || !dataset) {
    lines.push(
      'FAIL: SANITY_PROJECT_ID and SANITY_DATASET repository variables are needed to read the Studio switches.',
    )
    return { ok: false, lines }
  }
  let ok = true
  const fail = (text: string) => {
    ok = false
    lines.push(`FAIL: ${text}`)
  }

  let switches: { showCommits: boolean; showSpotify: boolean }
  try {
    const { result } = JSON.parse(await fetchText(switchesUrl(projectId, dataset), tools)) as {
      result: { showCommits?: unknown; showSpotify?: unknown } | null
    }
    // As in src/lib/content.ts: only an explicit true switches a block on.
    switches = {
      showCommits: result?.showCommits === true,
      showSpotify: result?.showSpotify === true,
    }
  } catch (err) {
    fail(
      `could not read the Studio switches from Sanity: ${err instanceof Error ? err.message : err}`,
    )
    return { ok, lines }
  }

  try {
    const html = await fetchText(`${site}/`, tools)
    if (!switches.showCommits) lines.push('SKIP: the commits chart is switched off in the Studio.')
    else if (hasCommitsMarker(html)) lines.push('OK: the home page shows the commits chart.')
    else
      fail(
        'the commits chart is switched on, but the home page does not show it (GitHub data missing).',
      )
  } catch (err) {
    fail(`the home page did not answer: ${err instanceof Error ? err.message : err}`)
  }

  if (!switches.showSpotify) {
    lines.push('SKIP: the Spotify song is switched off in the Studio.')
  } else {
    try {
      const problem = songProblem(await fetchText(`${site}/api/song`, tools))
      if (problem) fail(`the Spotify song is switched on, but /api/song says ${problem}.`)
      else lines.push('OK: /api/song has a current song.')
    } catch (err) {
      fail(
        `/api/song (the Spotify song) did not answer: ${err instanceof Error ? err.message : err}`,
      )
    }
  }
  return { ok, lines }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
  runServiceCheck(process.env, { fetch, wait }).then(
    ({ ok, lines }) => {
      for (const line of lines) (line.startsWith('FAIL') ? console.error : console.log)(line)
      process.exit(ok ? 0 : 1)
    },
    (err) => {
      console.error(err instanceof Error ? err.message : err)
      process.exit(1)
    },
  )
}
