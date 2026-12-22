import { describe, expect, it } from 'vitest'
import { findVisibleDrafts } from '../../scripts/check-dataset'

describe('findVisibleDrafts', () => {
  it('returns nothing when every document is published', () => {
    expect(findVisibleDrafts([{ _id: 'job-carta' }])).toEqual([])
  })

  it('returns the ids of drafts', () => {
    expect(findVisibleDrafts([{ _id: 'drafts.job-carta' }])).toEqual(['drafts.job-carta'])
  })

  it('picks drafts out of a mixed list', () => {
    expect(
      findVisibleDrafts([{ _id: 'a' }, { _id: 'drafts.b' }, { _id: 'versions.r1.c' }]),
    ).toEqual(['drafts.b'])
  })

  it('returns nothing for an empty dataset', () => {
    expect(findVisibleDrafts([])).toEqual([])
  })
})
