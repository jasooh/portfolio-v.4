import { describe, expect, it } from 'vitest'
import { canRestoreInto, parseRestoreArgs } from '../../scripts/restore'

describe('canRestoreInto', () => {
  it('accepts an empty dataset', () => {
    expect(canRestoreInto({})).toBe(true)
  })

  it('refuses a dataset that has documents', () => {
    expect(canRestoreInto({ job: 2 })).toMatch(/not empty/i)
  })

  it('refuses a dataset that only has picture files', () => {
    expect(canRestoreInto({ 'sanity.imageAsset': 1 })).toMatch(/not empty/i)
  })

  it('ignores built-in system documents, which always exist', () => {
    expect(canRestoreInto({ 'system.group': 1, 'system.retention': 2 })).toBe(true)
  })

  it('still refuses when real content sits next to system documents', () => {
    expect(canRestoreInto({ 'system.group': 1, project: 3 })).toMatch(/not empty/i)
  })

  it('treats zero counts as empty', () => {
    expect(canRestoreInto({ job: 0 })).toBe(true)
  })
})

describe('parseRestoreArgs', () => {
  it('reads file, dataset and identity', () => {
    expect(parseRestoreArgs(['a.age', 'restore-test', '--identity', 'key.txt'])).toEqual({
      file: 'a.age',
      dataset: 'restore-test',
      identity: 'key.txt',
    })
  })

  it('accepts the identity flag before the positionals', () => {
    expect(parseRestoreArgs(['--identity', 'key.txt', 'a.age', 'dev'])).toEqual({
      file: 'a.age',
      dataset: 'dev',
      identity: 'key.txt',
    })
  })

  it('refuses a missing identity', () => {
    expect(() => parseRestoreArgs(['a.age', 'dev'])).toThrow(/--identity/)
  })

  it('refuses a missing dataset', () => {
    expect(() => parseRestoreArgs(['a.age', '--identity', 'k'])).toThrow(/usage/i)
  })

  it('refuses extra arguments', () => {
    expect(() => parseRestoreArgs(['a.age', 'dev', 'x', '--identity', 'k'])).toThrow(/usage/i)
  })

  it('refuses to restore into production', () => {
    expect(() => parseRestoreArgs(['a.age', 'production', '--identity', 'k'])).toThrow(/production/i)
  })
})
