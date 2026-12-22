import { describe, expect, it } from 'vitest'
import { readEnv } from '@/sanity/env'

describe('readEnv', () => {
  it('returns the project id and dataset', () => {
    expect(
      readEnv({ NEXT_PUBLIC_SANITY_PROJECT_ID: 'abcd1234', NEXT_PUBLIC_SANITY_DATASET: 'production' }),
    ).toEqual({ projectId: 'abcd1234', dataset: 'production' })
  })

  it('throws naming NEXT_PUBLIC_SANITY_PROJECT_ID when it is missing', () => {
    expect(() => readEnv({ NEXT_PUBLIC_SANITY_DATASET: 'development' })).toThrow(
      /NEXT_PUBLIC_SANITY_PROJECT_ID/,
    )
  })

  it('refuses a dataset other than development or production', () => {
    expect(() =>
      readEnv({ NEXT_PUBLIC_SANITY_PROJECT_ID: 'abcd1234', NEXT_PUBLIC_SANITY_DATASET: 'staging' }),
    ).toThrow(/NEXT_PUBLIC_SANITY_DATASET/)
  })
})
