import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'

import type { Payload } from 'payload'

type EmbeddedPostgresInstance = {
  initialise(): Promise<void>
  start(): Promise<void>
  createDatabase(name: string): Promise<void>
  stop(): Promise<void>
}

let server: EmbeddedPostgresInstance | undefined
let dataDir: string | undefined

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      const port = typeof address === 'object' && address ? address.port : 0
      probe.close(() => resolve(port))
    })
  })
}

/** Vitest global setup: a throwaway Postgres, migrated from scratch on every run. */
export async function setup(): Promise<void> {
  const { default: EmbeddedPostgres } = await import('embedded-postgres')
  const port = await freePort()
  const password = randomBytes(12).toString('hex')
  dataDir = await mkdtemp(path.join(tmpdir(), 'portfolio-test-db-'))

  server = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password,
    port,
    persistent: false,
    onLog: () => {},
    onError: () => {},
  })
  await server.initialise()
  await server.start()
  await server.createDatabase('portfolio_test')

  process.env.DATABASE_URL = `postgres://postgres:${password}@127.0.0.1:${port}/portfolio_test`
  process.env.PAYLOAD_SECRET = randomBytes(32).toString('hex')

  // Running the real migrations proves them on every test run.
  try {
    execFileSync('npx', ['payload', 'migrate'], {
      env: { ...process.env, NODE_ENV: 'test', NODE_OPTIONS: '--no-deprecation' },
      stdio: 'pipe',
    })
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer }
    throw new Error(`payload migrate failed:\n${stdout?.toString() ?? ''}\n${stderr?.toString() ?? ''}`)
  }
}

export async function teardown(): Promise<void> {
  await server?.stop()
  if (dataDir) await rm(dataDir, { recursive: true, force: true })
}

let cached: Promise<Payload> | undefined

/** Payload connected to the test database. Used by the tests, not by the global setup. */
export function getTestPayload(): Promise<Payload> {
  cached ??= (async () => {
    // Loaded late, so the config sees the DATABASE_URL and PAYLOAD_SECRET set above.
    const { getPayload } = await import('payload')
    const { default: config } = await import('@payload-config')
    return getPayload({ config })
  })()
  return cached
}
