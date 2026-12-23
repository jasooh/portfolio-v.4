import { encodeSignatureHeader } from '@sanity/webhook'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', () => ({ revalidateTag }))

const { POST } = await import('@/app/api/revalidate/route')
const { ALL_TAGS } = await import('@/lib/tags')

const SECRET = 'test-secret-not-real'

async function signed(payload: unknown, secret = SECRET) {
  const body = JSON.stringify(payload)
  const signature = await encodeSignatureHeader(body, Date.now(), secret)
  return new Request('http://localhost/api/revalidate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'sanity-webhook-signature': signature },
    body,
  })
}

// parseBody waits 3 seconds for Sanity to settle, so use a fake clock for valid requests.
async function send(req: Request) {
  let done = false
  const pending = POST(req as never).finally(() => (done = true))
  // Signature checking takes real turns of the event loop, so keep nudging the fake clock.
  while (!done) {
    await vi.advanceTimersByTimeAsync(1000)
    await new Promise((resolve) => setImmediate(resolve))
  }
  return pending
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.stubEnv('SANITY_WEBHOOK_SECRET', SECRET)
  revalidateTag.mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('POST /api/revalidate', () => {
  it('rejects a request with a bad signature, with 401', async () => {
    const res = await send(await signed({ _type: 'job' }, 'a-different-secret'))
    expect(res.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('rejects a request with no signature, with 401', async () => {
    const res = await send(
      new Request('http://localhost/api/revalidate', { method: 'POST', body: '{"_type":"job"}' }),
    )
    expect(res.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('rejects everything when no secret is configured', async () => {
    vi.stubEnv('SANITY_WEBHOOK_SECRET', '')
    const res = await send(await signed({ _type: 'job' }))
    expect(res.status).toBe(500)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('revalidates the tags for the changed type after publish, unpublish or delete', async () => {
    for (const type of ['job', 'project'] as const) {
      revalidateTag.mockClear()
      const res = await send(await signed({ _type: type, slug: 'x' }))
      expect(res.status).toBe(200)
      expect(revalidateTag.mock.calls.map((c) => c[0])).toEqual([type])
      expect(revalidateTag.mock.calls[0][1]).toEqual({ expire: 0 })
    }
  })

  it('revalidates every tag when a setting changes', async () => {
    for (const type of ['site', 'more']) {
      revalidateTag.mockClear()
      const res = await send(await signed({ _type: type }))
      expect(res.status).toBe(200)
      expect(revalidateTag.mock.calls.map((c) => c[0]).sort()).toEqual([...ALL_TAGS].sort())
    }
  })

  it('ignores a type it does not know, with 400 and no revalidation', async () => {
    const res = await send(await signed({ _type: 'sanity.imageAsset' }))
    expect(res.status).toBe(400)
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})
