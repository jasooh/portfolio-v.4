import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AUTHORIZE_URL,
  HOST,
  LOGIN_TIMEOUT_MS,
  PORT,
  REDIRECT_URI,
  SCOPE,
  TOKEN_URL,
  basicAuthHeader,
  buildAuthorizeUrl,
  exchangeBody,
  parseCallback,
  readCredentials,
  startLogin,
  statesMatch,
} from '../../scripts/spotify-login'
import { SPOTIFY_TOKEN_URL } from '../../src/lib/spotify'

const CLIENT_ID = 'client-id-abc'
const CLIENT_SECRET = 'very-secret-value-123'
const CODE = 'one-time-code-xyz'
const REFRESH = 'refresh-token-qwerty-789'

describe('fixed values', () => {
  it('uses the values Spotify and the plan expect', () => {
    expect(HOST).toBe('127.0.0.1')
    expect(PORT).toBe(8888)
    expect(REDIRECT_URI).toBe('http://127.0.0.1:8888/callback')
    expect(SCOPE).toBe('user-read-recently-played')
    expect(AUTHORIZE_URL).toBe('https://accounts.spotify.com/authorize')
    expect(LOGIN_TIMEOUT_MS).toBe(5 * 60 * 1000)
  })

  it('swaps codes at the same token address the site uses', () => {
    expect(TOKEN_URL).toBe(SPOTIFY_TOKEN_URL)
  })
})

describe('buildAuthorizeUrl', () => {
  it('carries the client id, scope, redirect, state and asks for a code', () => {
    const url = new URL(buildAuthorizeUrl(CLIENT_ID, 'state-1'))
    expect(`${url.origin}${url.pathname}`).toBe(AUTHORIZE_URL)
    expect(url.searchParams.get('client_id')).toBe(CLIENT_ID)
    expect(url.searchParams.get('response_type')).toBe('code')
    expect(url.searchParams.get('scope')).toBe('user-read-recently-played')
    expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:8888/callback')
    expect(url.searchParams.get('state')).toBe('state-1')
  })

  it('never mentions localhost', () => {
    expect(buildAuthorizeUrl(CLIENT_ID, 's')).not.toMatch(/localhost/)
  })
})

describe('statesMatch', () => {
  it('is true only for the same text', () => {
    expect(statesMatch('abc', 'abc')).toBe(true)
    expect(statesMatch('abc', 'abd')).toBe(false)
    expect(statesMatch('abc', 'abcd')).toBe(false)
    expect(statesMatch('', 'abc')).toBe(false)
  })
})

describe('parseCallback', () => {
  it('gives the code when the path and state are right', () => {
    expect(parseCallback(`/callback?code=${CODE}&state=s1`, 's1')).toEqual({ ok: true, code: CODE })
  })

  it('refuses a mismatched state', () => {
    const r = parseCallback(`/callback?code=${CODE}&state=other`, 's1')
    expect(r.ok).toBe(false)
  })

  it('refuses a missing state', () => {
    expect(parseCallback(`/callback?code=${CODE}`, 's1').ok).toBe(false)
  })

  it('refuses an error from Spotify', () => {
    const r = parseCallback('/callback?error=access_denied&state=s1', 's1')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toMatch(/spotify/i)
  })

  it('refuses a missing code', () => {
    expect(parseCallback('/callback?state=s1', 's1').ok).toBe(false)
  })

  it('refuses any other path', () => {
    expect(parseCallback(`/?code=${CODE}&state=s1`, 's1').ok).toBe(false)
    expect(parseCallback(`/favicon.ico`, 's1').ok).toBe(false)
    expect(parseCallback(`/callback/x?code=${CODE}&state=s1`, 's1').ok).toBe(false)
  })

  it('never puts the code or the error text in its message', () => {
    for (const url of [
      `/callback?code=${CODE}&state=bad`,
      `/elsewhere?code=${CODE}&state=s1`,
      `/callback?error=${CODE}&state=s1`,
    ]) {
      const r = parseCallback(url, 's1')
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.message).not.toContain(CODE)
    }
  })
})

describe('exchangeBody and basicAuthHeader', () => {
  it('builds the authorization-code form', () => {
    const body = new URLSearchParams(exchangeBody(CODE))
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code')).toBe(CODE)
    expect(body.get('redirect_uri')).toBe(REDIRECT_URI)
    expect([...body.keys()].sort()).toEqual(['code', 'grant_type', 'redirect_uri'])
  })

  it('builds Basic auth from id and secret', () => {
    const header = basicAuthHeader(CLIENT_ID, CLIENT_SECRET)
    expect(header.startsWith('Basic ')).toBe(true)
    expect(Buffer.from(header.slice(6), 'base64').toString()).toBe(`${CLIENT_ID}:${CLIENT_SECRET}`)
  })
})

describe('readCredentials', () => {
  it('reads both names', () => {
    expect(readCredentials({ SPOTIFY_CLIENT_ID: 'a', SPOTIFY_CLIENT_SECRET: 'b' })).toEqual({
      clientId: 'a',
      clientSecret: 'b',
    })
  })

  it('names what is missing without printing any value', () => {
    expect(() => readCredentials({ SPOTIFY_CLIENT_SECRET: CLIENT_SECRET })).toThrow(
      /SPOTIFY_CLIENT_ID/,
    )
    expect(() => readCredentials({ SPOTIFY_CLIENT_ID: CLIENT_ID })).toThrow(/SPOTIFY_CLIENT_SECRET/)
    try {
      readCredentials({ SPOTIFY_CLIENT_ID: CLIENT_ID, SPOTIFY_CLIENT_SECRET: '' })
    } catch (error) {
      expect(String(error)).not.toContain(CLIENT_ID)
    }
  })
})

describe('the script never writes files', () => {
  it('imports no file API and calls no write function', () => {
    const source = readFileSync(new URL('../../scripts/spotify-login.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/from ['"](node:)?fs(\/promises)?['"]/)
    expect(source).not.toMatch(/require\(/)
    expect(source).not.toMatch(/\bimport\(/)
    expect(source).not.toMatch(/writeFile|appendFile|createWriteStream|openSync/)
  })
})

// End to end: the real server on an ephemeral port (never 8888), a fake token endpoint on another.

type TokenAnswer = { status: number; body: string }
type FakeToken = {
  url: string
  calls: { auth?: string; body: string }[]
  close: () => Promise<void>
}

async function fakeTokenEndpoint(answer: TokenAnswer): Promise<FakeToken> {
  const calls: FakeToken['calls'] = []
  const server: Server = createServer((req: IncomingMessage, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      calls.push({ auth: req.headers.authorization, body })
      res.writeHead(answer.status, { 'Content-Type': 'application/json' })
      res.end(answer.body)
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/api/token`,
    calls,
    close: () => new Promise((r) => server.close(() => r())),
  }
}

const cleanups: (() => Promise<void>)[] = []
afterEach(async () => {
  vi.restoreAllMocks()
  while (cleanups.length) await cleanups.pop()!()
})

async function run(answer: TokenAnswer, timeoutMs = 10_000) {
  const token = await fakeTokenEndpoint(answer)
  cleanups.push(token.close)
  const lines: string[] = []
  // Every write must go through the injected out function: the console and stdio fail the test.
  for (const spy of [
    vi.spyOn(console, 'log'),
    vi.spyOn(console, 'error'),
    vi.spyOn(console, 'warn'),
    vi.spyOn(console, 'info'),
  ]) {
    spy.mockImplementation(() => {
      throw new Error('the script wrote to the console directly')
    })
  }
  const login = await startLogin({
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    port: 0,
    timeoutMs,
    tokenUrl: token.url,
    fetchImpl: fetch,
    out: (line) => lines.push(line),
  })
  const authorize = new URL(lines.find((l) => l.includes(AUTHORIZE_URL))!.trim())
  const state = authorize.searchParams.get('state')!
  const base = `http://127.0.0.1:${login.port}`
  const allText = () => lines.join('\n')
  return { login, token, lines, state, base, allText }
}

function expectNoLeaks(text: string) {
  expect(text).not.toContain(CLIENT_SECRET)
  expect(text).not.toContain(CODE)
  expect(text).not.toContain(Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64'))
}

const goodAnswer = {
  status: 200,
  body: JSON.stringify({ access_token: 'acc', refresh_token: REFRESH }),
}

describe('startLogin', () => {
  it('listens on 127.0.0.1 only and prints a random state', async () => {
    const a = await run(goodAnswer, 100)
    expect(a.login.host).toBe('127.0.0.1')
    expect(a.state).toMatch(/^[0-9a-f]{32}$/)
    await a.login.done
    const b = await run(goodAnswer, 100)
    expect(b.state).not.toBe(a.state)
    await b.login.done
  })

  it('prints the token exactly once with the Vercel steps, then exits 0', async () => {
    const r = await run(goodAnswer)
    const res = await fetch(`${r.base}/callback?code=${CODE}&state=${r.state}`)
    const page = await res.text()
    expect(res.status).toBe(200)
    expect(await r.login.done).toBe(0)

    const text = r.allText()
    expect(text.split(REFRESH).length - 1).toBe(1)
    expect(text).toMatch(/Vercel/)
    expect(text).toMatch(/Production/)
    expect(text).toMatch(/SPOTIFY_REFRESH_TOKEN/)
    expect(text).toMatch(/redeploy/i)
    expect(text).toMatch(/\.env\.local/)
    expectNoLeaks(text)
    expect(page).not.toContain(REFRESH)
    expectNoLeaks(page)

    expect(r.token.calls).toHaveLength(1)
    expect(r.token.calls[0].auth).toBe(basicAuthHeader(CLIENT_ID, CLIENT_SECRET))
    const sent = new URLSearchParams(r.token.calls[0].body)
    expect(sent.get('code')).toBe(CODE)
    expect(sent.get('grant_type')).toBe('authorization_code')
  })

  it('shuts the server down after one login', async () => {
    const r = await run(goodAnswer)
    await fetch(`${r.base}/callback?code=${CODE}&state=${r.state}`)
    await r.login.done
    await expect(fetch(`${r.base}/callback?code=${CODE}&state=${r.state}`)).rejects.toThrow()
  })

  it('refuses a mismatched state without asking Spotify', async () => {
    const r = await run(goodAnswer)
    const res = await fetch(`${r.base}/callback?code=${CODE}&state=wrong`)
    expect(res.status).toBe(400)
    expectNoLeaks(await res.text())
    expect(await r.login.done).toBe(1)
    expect(r.token.calls).toHaveLength(0)
    expect(r.allText()).not.toContain(REFRESH)
    expectNoLeaks(r.allText())
  })

  it('refuses an error from Spotify', async () => {
    const r = await run(goodAnswer)
    const res = await fetch(`${r.base}/callback?error=access_denied&state=${r.state}`)
    expect(res.status).toBe(400)
    expect(await r.login.done).toBe(1)
    expect(r.token.calls).toHaveLength(0)
    expect(r.allText()).not.toContain('access_denied')
  })

  it('refuses any other path', async () => {
    const r = await run(goodAnswer)
    const res = await fetch(`${r.base}/?code=${CODE}&state=${r.state}`)
    expect(res.status).toBe(404)
    expect(await r.login.done).toBe(1)
    expect(r.token.calls).toHaveLength(0)
    expectNoLeaks(r.allText())
  })

  it('fails when Spotify refuses the code, without echoing its answer', async () => {
    const r = await run({
      status: 400,
      body: JSON.stringify({ error: 'invalid_grant', echo: CLIENT_SECRET }),
    })
    const res = await fetch(`${r.base}/callback?code=${CODE}&state=${r.state}`)
    expect(res.status).toBe(502)
    expect(await r.login.done).toBe(1)
    expect(r.allText()).not.toContain('invalid_grant')
    expect(r.allText()).toMatch(/400/)
    expectNoLeaks(r.allText())
  })

  it('fails when the answer has no refresh token', async () => {
    const r = await run({ status: 200, body: JSON.stringify({ access_token: 'acc' }) })
    await fetch(`${r.base}/callback?code=${CODE}&state=${r.state}`)
    expect(await r.login.done).toBe(1)
    expectNoLeaks(r.allText())
  })

  it('fails when the answer is not JSON', async () => {
    const r = await run({ status: 200, body: `not json ${CLIENT_SECRET}` })
    await fetch(`${r.base}/callback?code=${CODE}&state=${r.state}`)
    expect(await r.login.done).toBe(1)
    expectNoLeaks(r.allText())
  })

  it('fails when the token address cannot be reached', async () => {
    const lines: string[] = []
    const login = await startLogin({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      port: 0,
      timeoutMs: 10_000,
      tokenUrl: 'http://127.0.0.1:9/api/token',
      fetchImpl: () => Promise.reject(new TypeError(`fetch failed ${CLIENT_SECRET}`)),
      out: (line) => lines.push(line),
    })
    const state = new URL(lines.find((l) => l.includes(AUTHORIZE_URL))!.trim()).searchParams.get(
      'state',
    )!
    await fetch(`http://127.0.0.1:${login.port}/callback?code=${CODE}&state=${state}`)
    expect(await login.done).toBe(1)
    expectNoLeaks(lines.join('\n'))
  })

  it('fails on a second request that arrives before the first finishes', async () => {
    let release!: () => void
    const held = new Promise<void>((r) => (release = r))
    const lines: string[] = []
    const login = await startLogin({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      port: 0,
      timeoutMs: 10_000,
      fetchImpl: async () => {
        await held
        return new Response(JSON.stringify({ refresh_token: REFRESH }), { status: 200 })
      },
      out: (line) => lines.push(line),
    })
    const state = new URL(lines.find((l) => l.includes(AUTHORIZE_URL))!.trim()).searchParams.get(
      'state',
    )!
    const base = `http://127.0.0.1:${login.port}`
    const first = fetch(`${base}/callback?code=${CODE}&state=${state}`).catch(() => null)
    await new Promise((r) => setTimeout(r, 50))
    const second = await fetch(`${base}/callback?code=${CODE}&state=${state}`).catch(() => null)
    expect(second?.status).toBe(409)
    release()
    await first
    expect(await login.done).toBe(1)
    expect(lines.join('\n')).not.toContain(REFRESH)
    expectNoLeaks(lines.join('\n'))
  })

  it('gives up after the timeout', async () => {
    const r = await run(goodAnswer, 100)
    expect(await r.login.done).toBe(1)
    expect(r.allText()).toMatch(/minute|time/i)
    expect(r.token.calls).toHaveLength(0)
  })

  it('reports a busy port in plain words', async () => {
    const blocker = createServer()
    await new Promise<void>((r) => blocker.listen(0, '127.0.0.1', r))
    cleanups.push(() => new Promise((r) => blocker.close(() => r())))
    const { port } = blocker.address() as AddressInfo
    await expect(
      startLogin({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, port, out: () => {} }),
    ).rejects.toThrow(new RegExp(`${port}`))
  })
})
