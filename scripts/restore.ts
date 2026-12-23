import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export type RestoreArgs = { file: string; dataset: string; identity: string }

const USAGE = 'usage: npm run restore -- <encrypted-file> <target dataset> --identity <key file>'

/** Sanity's built-in `system.*` documents always exist, so they do not count as content. */
function isSystemType(type: string): boolean {
  return type.startsWith('system.')
}

/**
 * `true` when the dataset has no content, otherwise a message saying why not.
 * Picture and file records (`sanity.imageAsset`) count as content.
 */
export function canRestoreInto(counts: Record<string, number>): true | string {
  const filled = Object.entries(counts).filter(([type, n]) => !isSystemType(type) && n > 0)
  if (filled.length === 0) return true
  const list = filled.map(([type, n]) => `${type}: ${n}`).join(', ')
  return `The target dataset is not empty (${list}). Restore only into an empty dataset.`
}

/** Pure argument checking. Throws a readable message when the arguments are wrong. */
export function parseRestoreArgs(argv: string[]): RestoreArgs {
  const positional: string[] = []
  let identity: string | undefined
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--identity') {
      identity = argv[++i]
    } else {
      positional.push(argv[i])
    }
  }
  if (positional.length !== 2) throw new Error(USAGE)
  if (!identity) throw new Error(`Missing --identity <key file>. ${USAGE}`)
  const [file, dataset] = positional
  if (dataset === 'production') {
    throw new Error('Refusing to restore into production. Restore into an empty test dataset.')
  }
  return { file, dataset, identity }
}

const API_VERSION = 'v2026-12-22'

/** Counts documents (drafts included) by type through the Sanity API. */
async function countByType(projectId: string, dataset: string, token: string) {
  const url = new URL(`https://${projectId}.api.sanity.io/${API_VERSION}/data/query/${dataset}`)
  url.searchParams.set('query', '*[]{_type}')
  url.searchParams.set('perspective', 'raw')
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`Sanity answered ${res.status} when counting documents in "${dataset}".`)
  const { result } = (await res.json()) as { result: { _type: string }[] }
  const counts: Record<string, number> = {}
  for (const { _type } of result) counts[_type] = (counts[_type] ?? 0) + 1
  return counts
}

async function main(argv: string[]): Promise<number> {
  const { file, dataset, identity } = parseRestoreArgs(argv)
  const token = process.env.SANITY_AUTH_TOKEN
  const projectId = process.env.SANITY_PROJECT_ID ?? process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
  if (!token) throw new Error('Set SANITY_AUTH_TOKEN to a token with write rights.')
  if (!projectId) throw new Error('Set SANITY_PROJECT_ID (or NEXT_PUBLIC_SANITY_PROJECT_ID).')

  const counts = await countByType(projectId, dataset, token)
  const verdict = canRestoreInto(counts)
  if (verdict !== true) {
    console.error(verdict)
    return 1
  }

  const dir = mkdtempSync(join(tmpdir(), 'restore-'))
  try {
    const plain = join(dir, 'backup.tar.gz')
    execFileSync('age', ['--decrypt', '--identity', identity, '--output', plain, file], { stdio: 'inherit' })
    execFileSync(
      'npx',
      ['--no-install', 'sanity', 'datasets', 'import', plain, '--project', projectId, '--dataset', dataset],
      { stdio: 'inherit', env: { ...process.env, SANITY_IMPORT_TOKEN: token } },
    )
  } finally {
    // The decrypted copy must not outlive this run.
    rmSync(dir, { recursive: true, force: true })
  }
  console.log(`Restored into "${dataset}". Now compare document counts by type with the original.`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : err)
      process.exit(2)
    },
  )
}
