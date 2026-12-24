// Makes a new Spotify login for the last played song: `npm run spotify:login`, on Justin's computer only.
// It prints the refresh token once in the terminal and saves it nowhere: this file imports no file API
// (tests/unit/spotify-login.test.ts checks that). Nothing here ever prints the client secret, the
// one-time code or anything Spotify sends back except the refresh token itself.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { pathToFileURL } from 'node:url'

/** Loopback only: never 0.0.0.0, and never `localhost`, which Spotify refuses as a redirect. */
export const HOST = '127.0.0.1'
export const PORT = 8888
export const REDIRECT_URI = `http://${HOST}:${PORT}/callback`
export const SCOPE = 'user-read-recently-played'
export const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
/** Same as SPOTIFY_TOKEN_URL in src/lib/spotify.ts (a test keeps them equal). Not imported from there,
 * because that file pulls in Next's cache, which a plain Node script does not need. */
export const TOKEN_URL = 'https://accounts.spotify.com/api/token'
export const LOGIN_TIMEOUT_MS = 5 * 60 * 1000
const EXCHANGE_TIMEOUT_MS = 10_000
const CALLBACK_PATH = '/callback'

/** The address Justin opens to let the app read his recently played songs. */
export function buildAuthorizeUrl(
  clientId: string,
  state: string,
  redirectUri = REDIRECT_URI,
): string {
  const url = new URL(AUTHORIZE_URL)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', SCOPE)
  url.searchParams.set('state', state)
  return url.toString()
}

/** Constant-time comparison (hashing first makes both sides the same length). */
export function statesMatch(received: string, expected: string): boolean {
  const a = createHash('sha256').update(received).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b) && received.length > 0 && expected.length > 0
}

export type CallbackResult =
  | { ok: true; code: string }
  | { ok: false; status: number; message: string }

/**
 * Checks one request's address (path and query, as Node gives it). Pure. The messages are fixed words:
 * they never carry the code, the state or Spotify's error text.
 */
export function parseCallback(url: string, expectedState: string): CallbackResult {
  const parsed = new URL(url, `http://${HOST}`)
  if (parsed.pathname !== CALLBACK_PATH) {
    return {
      ok: false,
      status: 404,
      message: 'The login server got a request for an unknown address.',
    }
  }
  if (parsed.searchParams.has('error')) {
    return {
      ok: false,
      status: 400,
      message: 'Spotify did not give permission (the login was cancelled or refused).',
    }
  }
  if (!statesMatch(parsed.searchParams.get('state') ?? '', expectedState)) {
    return {
      ok: false,
      status: 400,
      message: 'The answer did not carry this run’s check value (state), so it was refused.',
    }
  }
  const code = parsed.searchParams.get('code')
  if (!code) return { ok: false, status: 400, message: 'Spotify’s answer had no code in it.' }
  return { ok: true, code }
}

/** The form that swaps the one-time code for tokens. */
export function exchangeBody(code: string, redirectUri = REDIRECT_URI): string {
  return new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  }).toString()
}

export function basicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
}

/** Reads the two names from the environment. The error names what is missing, never a value. */
export function readCredentials(env: Record<string, string | undefined>): {
  clientId: string
  clientSecret: string
} {
  const missing = (['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET'] as const).filter(
    (name) => !env[name],
  )
  if (missing.length > 0) {
    throw new Error(
      `${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not set. ` +
        'Add them to .env.local (from your app at developer.spotify.com) and run npm run spotify:login again.',
    )
  }
  return { clientId: env.SPOTIFY_CLIENT_ID!, clientSecret: env.SPOTIFY_CLIENT_SECRET! }
}

/** Swaps the code for a refresh token. Throws with fixed words and a status number only. */
async function exchangeCode(
  code: string,
  redirectUri: string,
  opts: { clientId: string; clientSecret: string; tokenUrl: string; fetchImpl: typeof fetch },
): Promise<string> {
  let res: Response
  try {
    res = await opts.fetchImpl(opts.tokenUrl, {
      method: 'POST',
      headers: {
        Authorization: basicAuthHeader(opts.clientId, opts.clientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: exchangeBody(code, redirectUri),
      signal: AbortSignal.timeout(EXCHANGE_TIMEOUT_MS),
    })
  } catch (error) {
    const kind = error instanceof Error ? error.name : 'unknown'
    throw new Error(
      `Could not reach Spotify to finish the login (${kind}). Check the internet connection.`,
    )
  }
  if (res.status !== 200) {
    await res.body?.cancel().catch(() => {})
    throw new Error(
      `Spotify refused to finish the login (it answered ${res.status}). ` +
        'Check the client id and secret in .env.local, and that the redirect address is saved in the app.',
    )
  }
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new Error('Spotify’s answer could not be read.')
  }
  const token =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>).refresh_token
      : null
  if (typeof token !== 'string' || token === '')
    throw new Error('Spotify’s answer had no refresh token.')
  return token
}

/** What Justin reads after a good login. The only place the token is ever shown. */
function successLines(token: string): string[] {
  return [
    '',
    'Done. Your Spotify refresh token (shown only this once, saved nowhere):',
    '',
    `  ${token}`,
    '',
    'Next:',
    '  1. In Vercel, open the portfolio project, then Settings, then Environment Variables.',
    '  2. Add SPOTIFY_REFRESH_TOKEN with the value above, for the Production environment only, and save.',
    '  3. Redeploy production (Deployments, the latest one, Redeploy) so the site starts using it.',
    'Only if you want real songs on your own computer too: type it into .env.local yourself as',
    'SPOTIFY_REFRESH_TOKEN=... (that file is never committed).',
    'Then clear this terminal so the token does not stay on screen.',
  ]
}

export type LoginOptions = {
  clientId: string
  clientSecret: string
  /** 8888 for the real login (Spotify only accepts the saved redirect); 0 for an ephemeral port in tests. */
  port?: number
  timeoutMs?: number
  tokenUrl?: string
  fetchImpl?: typeof fetch
  /** Every line the script prints goes through here. */
  out?: (line: string) => void
}

export type Login = { host: string; port: number; done: Promise<number> }

/**
 * Starts the one-shot login server and prints the address to open. `done` gives the exit code: 0 after
 * the token was printed, 1 for anything else (wrong path, a refusal, a wrong state, a second request,
 * a failed exchange, the timeout). The server is closed either way. Rejects if the port is busy.
 */
export async function startLogin(opts: LoginOptions): Promise<Login> {
  const {
    clientId,
    clientSecret,
    port = PORT,
    timeoutMs = LOGIN_TIMEOUT_MS,
    tokenUrl = TOKEN_URL,
    fetchImpl = fetch,
    out = (line: string) => console.log(line),
  } = opts
  const state = randomBytes(16).toString('hex')
  let settled = false
  let busy = false
  let resolveDone!: (code: number) => void
  const done = new Promise<number>((resolve) => (resolveDone = resolve))
  let exitCode = 1
  let timer: ReturnType<typeof setTimeout> | undefined = undefined
  // Set once the server listens (the real run always uses REDIRECT_URI; tests use their ephemeral port).
  let redirectUri = REDIRECT_URI
  const minutes = `${Math.max(1, Math.round(timeoutMs / 60_000))} minute${Math.round(timeoutMs / 60_000) > 1 ? 's' : ''}`

  const server = createServer((req, res) => void handle(req, res))

  function settle(code: number, lines: string[]) {
    if (settled) return
    settled = true
    exitCode = code
    clearTimeout(timer)
    for (const line of lines) out(line)
  }

  let closing = false
  function shutdown() {
    if (closing) return
    closing = true
    server.close(() => resolveDone(exitCode))
    server.closeAllConnections()
  }

  function reply(res: ServerResponse, status: number, text: string, then?: () => void) {
    res.writeHead(status, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'close',
    })
    if (then) {
      res.once('finish', then)
      res.once('close', then)
    }
    res.end(`${text}\n`)
  }

  const failPage = 'The Spotify login did not work. Go back to the terminal to see why.'

  async function handle(req: IncomingMessage, res: ServerResponse) {
    if (settled || busy) {
      reply(res, 409, 'This login server already got its one request. Go back to the terminal.')
      if (!settled) {
        settle(1, [
          'A second request reached the login server before the first finished, so it stopped.',
          'Run npm run spotify:login again.',
        ])
        shutdown()
      }
      return
    }
    busy = true
    const result = req.method === 'GET' ? parseCallback(req.url ?? '/', state) : null
    if (!result || !result.ok) {
      const message = result ? result.message : 'The login server got a request it does not accept.'
      settle(1, [message, 'Nothing was saved. Run npm run spotify:login again.'])
      reply(res, result ? result.status : 405, failPage, shutdown)
      return
    }
    let token: string
    try {
      token = await exchangeCode(result.code, redirectUri, {
        clientId,
        clientSecret,
        tokenUrl,
        fetchImpl,
      })
    } catch (error) {
      settle(1, [
        error instanceof Error ? error.message : 'The login failed.',
        'Run npm run spotify:login again.',
      ])
      reply(res, 502, failPage, shutdown)
      return
    }
    if (settled) {
      // A second request or the timeout already ended the run: the token is not shown.
      reply(res, 409, failPage, shutdown)
      return
    }
    settle(0, successLines(token))
    reply(
      res,
      200,
      'Done. Go back to the terminal for the next steps. You can close this tab.',
      shutdown,
    )
  }

  await new Promise<void>((resolve, reject) => {
    const onError = (error: NodeJS.ErrnoException) => {
      reject(
        new Error(
          error.code === 'EADDRINUSE'
            ? `Port ${port} on ${HOST} is already in use. Close whatever uses it (or an earlier login still running) and try again.`
            : `The login server could not start on ${HOST}:${port} (${error.code ?? error.name}).`,
        ),
      )
    }
    server.once('error', onError)
    server.listen(port, HOST, () => {
      server.off('error', onError)
      resolve()
    })
  })

  const address = server.address() as AddressInfo
  if (port !== PORT) redirectUri = `http://${HOST}:${address.port}${CALLBACK_PATH}`

  timer = setTimeout(() => {
    settle(1, [
      `No answer from Spotify within ${minutes}, so the login server stopped.`,
      'Run npm run spotify:login again.',
    ])
    shutdown()
  }, timeoutMs)

  out('Open this address in your browser and allow access:')
  out('')
  out(buildAuthorizeUrl(clientId, state, redirectUri))
  out('')
  out(`Waiting for Spotify to send you back to ${redirectUri} (gives up after ${minutes})...`)

  return { host: address.address, port: address.port, done }
}

async function main(): Promise<number> {
  const { clientId, clientSecret } = readCredentials(process.env)
  const login = await startLogin({ clientId, clientSecret })
  return login.done
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(error instanceof Error ? error.message : 'The Spotify login failed.')
      process.exit(1)
    },
  )
}
