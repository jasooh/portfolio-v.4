import { pathToFileURL } from 'node:url'
import { readEnv } from '../src/sanity/env'

/** Ids of documents that are drafts (or other unpublished versions of a document). */
export function findVisibleDrafts(documents: { _id: string }[]): string[] {
  return documents.map((doc) => doc._id).filter((id) => id.startsWith('drafts.'))
}

async function main(): Promise<number> {
  const { projectId, dataset } = readEnv(process.env)
  // The plain API host (not the CDN) and no token: this is exactly what a stranger gets.
  const url = new URL(`https://${projectId}.api.sanity.io/v2026-12-22/data/query/${dataset}`)
  url.searchParams.set('query', '*[]{_id}')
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
