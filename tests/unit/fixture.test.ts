import { afterEach, describe, expect, it, vi } from 'vitest'
import { isFixtureBuild } from '@/lib/fixture'

describe('isFixtureBuild (the guard of the test-only pages)', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is true only for the fixture content source', () => {
    expect(isFixtureBuild('fixture')).toBe(true)
    expect(isFixtureBuild(undefined)).toBe(false)
    expect(isFixtureBuild('')).toBe(false)
    expect(isFixtureBuild('sanity')).toBe(false)
    expect(isFixtureBuild('Fixture')).toBe(false)
  })

  it('reads CONTENT_SOURCE when called, so a normal server gets the 404', () => {
    vi.stubEnv('CONTENT_SOURCE', '')
    expect(isFixtureBuild()).toBe(false)
    vi.stubEnv('CONTENT_SOURCE', 'fixture')
    expect(isFixtureBuild()).toBe(true)
  })
})
