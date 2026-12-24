import { describe, expect, it } from 'vitest'
import { SERVICE_TAGS } from '@/lib/services-types'
import { ALL_TAGS } from '@/lib/tags'

describe('service cache tags', () => {
  it('never share a name with the Sanity content tags', () => {
    expect(SERVICE_TAGS).toEqual(['commits', 'songs'])
    for (const tag of SERVICE_TAGS) expect(ALL_TAGS).not.toContain(tag)
  })
})
