import { pathToFileURL } from 'node:url'
import { readEnv } from '../src/sanity/env'

/** Ids of documents whose id starts with `drafts.` (unpublished drafts). */
export function findVisibleDrafts(documents: { _id: string }[]): string[] {
  return documents.map((doc) => doc._id).filter((id) => id.startsWith('drafts.'))
}

/**
 * The anonymous request: plain API host (not the CDN), no token.
 * `perspective=raw` is required: since API 2025-02-19 the default is `published`,
 * which hides drafts and would make the check pass falsely.
 */
export function buildQueryUrl(projectId: string, dataset: string): URL {
  const url = new URL(`https://${projectId}.api.sanity.io/v2026-12-22/data/query/${dataset}`)
  url.searchParams.set('query', '*[]{_id}')
  url.searchParams.set('perspective', 'raw')
  return url
}

async function main(): Promise<number> {
  const { projectId, dataset } = readEnv(process.env)
  const url = buildQueryUrl(projectId, dataset)
  const res = await fetch(url)
  if (!res.ok) {
    console.error(`Sanity answered ${res.status} to an anonymous request:`, await res.text())
    return 2
  }
  const { result } = (await res.json()) as { result: { _id: string }[] }
  const drafts = findVisibleDrafts(result)
  if (drafts.length === 0) {
    console.log('no drafts visible')
    return 0
  }
  console.error(`Anonymous requests can read ${drafts.length} draft(s):`)
  for (const id of drafts) console.error(`  ${id}`)
  return 1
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
