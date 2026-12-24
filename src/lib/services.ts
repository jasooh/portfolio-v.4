import { isCommits, toCommits } from './contributions'
import { isFixtureBuild } from './fixture'
import { fetchCalendar } from './github'
import { sampleCommits } from './sample'
import { cachedService } from './service'
import type { Commits, SERVICE_TAGS } from './services-types'

// Outside services as plain data for the sections (plan 3). Each reader picks, per call:
// fixture data in fixture builds, sample data outside production when its key is not set, nothing
// (null, the block hides) in production when its key is not set, else the cached live answer.

export type { Commits } from './services-types'

const loadFixture = () => import('../../tests/fixtures/content')

const isProduction = () => process.env.VERCEL_ENV === 'production'

/** Six hours, as the home page refreshes. */
const COMMITS_SECONDS = 21_600
const COMMITS_TAG: (typeof SERVICE_TAGS)[number] = 'commits'

const readGithub = cachedService<Commits>(
  COMMITS_TAG,
  async () => {
    // Only env and fetch in here (it runs inside the data cache).
    const commits = toCommits(await fetchCalendar(process.env.GITHUB_TOKEN ?? '', fetch))
    // An empty year counts as a failure: the last good copy stays, or the block hides.
    if (!commits) throw new Error('github calendar has no contributions')
    return commits
  },
  COMMITS_SECONDS,
  { isValid: isCommits },
)

/** Weekly GitHub contributions, or null when the block should hide. Never throws. */
export async function getCommits(): Promise<Commits | null> {
  if (isFixtureBuild()) return (await loadFixture()).commits
  if (!process.env.GITHUB_TOKEN) return isProduction() ? null : sampleCommits
  return readGithub()
}
