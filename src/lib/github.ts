import type { GithubCalendar } from './contributions'
import { SERVICE_TIMEOUT_MS } from './service'

export const GITHUB_GRAPHQL = 'https://api.github.com/graphql'

const QUERY = `query {
  viewer { contributionsCollection { contributionCalendar { totalContributions weeks { firstDay contributionDays { date contributionCount } } } } }
}`

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function isCalendar(v: unknown): v is GithubCalendar {
  return (
    isObject(v) &&
    typeof v.totalContributions === 'number' &&
    Array.isArray(v.weeks) &&
    v.weeks.every(
      (w) =>
        isObject(w) &&
        typeof w.firstDay === 'string' &&
        Array.isArray(w.contributionDays) &&
        w.contributionDays.every(
          (d) => isObject(d) && typeof d.date === 'string' && typeof d.contributionCount === 'number',
        ),
    )
  )
}

/**
 * Asks GitHub's GraphQL API for the token owner's contribution calendar (token scope `read:user`).
 * Throws on a failed request, a non-200 answer, a GraphQL `errors` array or a body without the
 * calendar. Error messages never carry the token or GitHub's answer (Next logs them), only the
 * status or the kind of failure.
 */
export async function fetchCalendar(token: string, fetchImpl: typeof fetch = fetch): Promise<GithubCalendar> {
  let res: Response
  try {
    res = await fetchImpl(GITHUB_GRAPHQL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'portfolio-v4',
      },
      body: JSON.stringify({ query: QUERY }),
      signal: AbortSignal.timeout(SERVICE_TIMEOUT_MS),
    })
  } catch (error) {
    // Only the error's kind (TimeoutError, TypeError…), never its message.
    const kind = error instanceof Error ? error.name : 'unknown'
    throw new Error(`github request failed (${kind})`)
  }
  if (res.status !== 200) throw new Error(`github answered ${res.status}`)
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new Error('github answered without JSON')
  }
  if (!isObject(body)) throw new Error('github answered without JSON')
  if (Array.isArray(body.errors) && body.errors.length > 0) {
    throw new Error(`github answered with ${body.errors.length} GraphQL error(s)`)
  }
  const data = isObject(body.data) ? body.data : null
  const viewer = data && isObject(data.viewer) ? data.viewer : null
  const collection = viewer && isObject(viewer.contributionsCollection) ? viewer.contributionsCollection : null
  const calendar = collection?.contributionCalendar
  if (!isCalendar(calendar)) throw new Error('github answered without a contribution calendar')
  return calendar
}
