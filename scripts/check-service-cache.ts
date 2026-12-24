import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/*
 * Proves how `cachedService` (src/lib/service.ts) behaves inside a real `next build` + `next start`.
 * Run by hand before upgrading Next (`npm run check:service-cache`, about two minutes); it is not part
 * of the default test suites. It:
 *  - starts a tiny fake outside service on 127.0.0.1 (in this process),
 *  - writes a temporary page and route into src/app that read it through `cachedService` (both answer
 *    404 unless CONTENT_SOURCE=fixture and SERVICE_CHECK_UPSTREAM are set; the folders are in
 *    .gitignore and removed again, also at the start of a run in case a run was killed),
 *  - builds into its own folder (.next-service-check) with the service down, starts that build,
 *  - prints PASS or FAIL for: (b) a service down at build time gives null and the page still builds
 *    and renders; (a) after one good load, refreshes that fail keep serving the old value; and that
 *    the first good refresh afterwards replaces it,
 *  - stops only the server it started (by pid) and its own fake service, and removes what it wrote.
 * Nothing leaves this computer.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = '.next-service-check'
const PAGE_DIR = path.join(root, 'src/app/(site)/%5F%5Fservice-cache-check')
const ROUTE_DIR = path.join(root, 'src/app/api/service-cache-check')
const SECONDS = 3

const loader = `import { cachedService } from '@/lib/service'

// Temporary, written and removed by scripts/check-service-cache.ts. Never committed.
export const enabled = () => process.env.CONTENT_SOURCE === 'fixture' && !!process.env.SERVICE_CHECK_UPSTREAM

export const read = cachedService(
  'service-cache-check',
  async () => {
    const res = await fetch(\`\${process.env.SERVICE_CHECK_UPSTREAM}/data\`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw new Error(\`upstream \${res.status}\`)
    return ((await res.json()) as { value: string }).value
  },
  ${SECONDS},
  { isValid: (v): v is string => typeof v === 'string' },
)
`
const route = `import { enabled, read } from './load'

// Temporary, written and removed by scripts/check-service-cache.ts. Never committed.
export const dynamic = 'force-dynamic'
export async function GET() {
  if (!enabled()) return new Response('not found', { status: 404 })
  return Response.json({ value: await read() })
}
`
const page = `import { notFound } from 'next/navigation'
import { enabled, read } from '@/app/api/service-cache-check/load'

// Temporary, written and removed by scripts/check-service-cache.ts. Never committed.
export const revalidate = ${SECONDS}
export const metadata = { robots: { index: false, follow: false } }

export default async function ServiceCacheCheck() {
  if (!enabled()) notFound()
  const value = await read()
  return <p id="service-check">{value === null ? 'VALUE:NULL' : \`VALUE:\${value}\`}</p>
}
`

type Upstream = { url: string; hits: () => number; set: (mode: 'ok' | 'fail', value?: string) => void; close: () => Promise<void> }

async function startUpstream(): Promise<Upstream> {
  let mode: 'ok' | 'fail' = 'fail'
  let value = ''
  let hits = 0
  const server = http.createServer((_req, res) => {
    hits++
    if (mode === 'fail') {
      res.statusCode = 500
      res.end('down')
      return
    }
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ value }))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as net.AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    hits: () => hits,
    set: (m, v) => {
      mode = m
      if (v !== undefined) value = v
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  }
}

async function freePort(): Promise<number> {
  const s = net.createServer()
  await new Promise<void>((resolve) => s.listen(0, '127.0.0.1', resolve))
  const { port } = s.address() as net.AddressInfo
  await new Promise((resolve) => s.close(resolve))
  return port
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const nextBin = path.join(root, 'node_modules/next/dist/bin/next')

function run(args: string[], env: NodeJS.ProcessEnv, log: string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [nextBin, ...args], { cwd: root, env, stdio: 'pipe' })
    child.stdout.on('data', (d) => log.push(String(d)))
    child.stderr.on('data', (d) => log.push(String(d)))
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

async function stop(child: ChildProcess) {
  if (child.exitCode !== null || !child.pid) return
  const exited = new Promise((resolve) => child.once('exit', resolve))
  process.kill(child.pid, 'SIGTERM')
  await Promise.race([exited, sleep(5000)])
  if (child.exitCode === null) process.kill(child.pid, 'SIGKILL')
}

async function cleanup() {
  await rm(PAGE_DIR, { recursive: true, force: true })
  await rm(ROUTE_DIR, { recursive: true, force: true })
  await rm(path.join(root, DIST), { recursive: true, force: true })
}

const results: { name: string; ok: boolean; detail: string }[] = []
function check(name: string, ok: boolean, detail: string) {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`)
}

async function main(): Promise<number> {
  const tsconfigPath = path.join(root, 'tsconfig.json')
  const tsconfig = await readFile(tsconfigPath, 'utf8') // next build adds its folder; put it back after
  await cleanup()
  const upstream = await startUpstream()
  let server: ChildProcess | undefined
  const serverLog: string[] = []
  try {
    await mkdir(PAGE_DIR, { recursive: true })
    await mkdir(ROUTE_DIR, { recursive: true })
    await writeFile(path.join(ROUTE_DIR, 'load.ts'), loader)
    await writeFile(path.join(ROUTE_DIR, 'route.ts'), route)
    await writeFile(path.join(PAGE_DIR, 'page.tsx'), page)

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      CONTENT_SOURCE: 'fixture',
      NEXT_PUBLIC_SANITY_PROJECT_ID: 'e2edummy',
      NEXT_PUBLIC_SANITY_DATASET: 'development',
      SANITY_WEBHOOK_SECRET: 'service-check-dummy',
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_DIST_DIR: DIST,
      SERVICE_CHECK_UPSTREAM: upstream.url,
      NODE_OPTIONS: '--no-deprecation --max-old-space-size=8000',
    }

    // (b) The service is down for the whole build.
    console.log('building with the service down…')
    const buildLog: string[] = []
    const built = await run(['build'], env, buildLog)
    const html = path.join(root, DIST, 'server/app/__service-cache-check.html')
    const prerendered = existsSync(html) ? await readFile(html, 'utf8') : ''
    check('(b) the page builds with the service down', built === 0 && prerendered.includes('VALUE:NULL'),
      built === 0 ? (prerendered ? 'prerendered with null' : 'no prerendered page found') : `build exited ${built}`)
    if (built !== 0) {
      console.error(buildLog.join('').slice(-4000))
      return 1
    }

    const port = await freePort()
    const base = `http://127.0.0.1:${port}`
    server = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], { cwd: root, env, stdio: 'pipe' })
    server.stdout?.on('data', (d) => serverLog.push(String(d)))
    server.stderr?.on('data', (d) => serverLog.push(String(d)))
    for (let i = 0; i < 100; i++) {
      try {
        await fetch(base)
        break
      } catch {
        await sleep(200)
      }
    }
    const routeValue = async () => ((await (await fetch(`${base}/api/service-cache-check`)).json()) as { value: string | null }).value
    const pageValue = async () => {
      const res = await fetch(`${base}/__service-cache-check`)
      const m = (await res.text()).match(/VALUE:([^<]*)/)
      return { status: res.status, value: m ? m[1] : undefined }
    }

    const first = await pageValue()
    const firstRoute = await routeValue()
    check('(b) with nothing cached the read gives null and the page renders', first.status === 200 && first.value === 'NULL' && firstRoute === null,
      `page ${first.status} ${first.value}, route ${firstRoute}`)

    // One good load.
    upstream.set('ok', 'GOOD1')
    const good = await routeValue()
    let pageGood = await pageValue()
    for (let i = 0; i < 20 && pageGood.value !== 'GOOD1'; i++) {
      await sleep(1000)
      pageGood = await pageValue()
    }
    check('good load is served', good === 'GOOD1' && pageGood.value === 'GOOD1', `route ${good}, page ${pageGood.value}`)

    // (a) The service goes down; read through several stale windows.
    upstream.set('fail')
    const hitsBefore = upstream.hits()
    const seen: string[] = []
    for (let i = 0; i < 4; i++) {
      await sleep((SECONDS + 1) * 1000)
      seen.push(`route ${await routeValue()}`, `page ${(await pageValue()).value}`)
    }
    const retried = upstream.hits() - hitsBefore
    const kept = seen.every((s) => s.endsWith('GOOD1'))
    check('(a) refreshes that fail keep serving the old value', kept && retried > 0,
      `${retried} failed refreshes; ${kept ? 'all reads GOOD1' : seen.join(', ')}`)

    // The service comes back.
    upstream.set('ok', 'GOOD2')
    let back = await routeValue()
    for (let i = 0; i < 10 && back !== 'GOOD2'; i++) {
      await sleep(500)
      back = await routeValue()
    }
    check('the first good refresh replaces the old value', back === 'GOOD2', `route ${back}`)
  } finally {
    if (server) await stop(server)
    await upstream.close()
    await cleanup()
    await writeFile(tsconfigPath, tsconfig)
  }
  const failed = results.filter((r) => !r.ok)
  if (failed.length) {
    console.error(serverLog.join('').slice(-4000))
    console.log(`FAIL: ${failed.length} of ${results.length} checks failed`)
    return 1
  }
  console.log(`PASS: all ${results.length} checks`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(error)
      process.exit(1)
    },
  )
}
