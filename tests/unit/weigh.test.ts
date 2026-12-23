import { describe, expect, it } from 'vitest'
import { weighScript } from '../e2e/weigh'

describe('weighScript (the JavaScript budget never quietly drops a script)', () => {
  it('weighs a readable body with gzip -9', () => {
    const w = weighScript('a.js', Buffer.from('let x = 1;'.repeat(200)), null)
    expect(w.gzip).toBeGreaterThan(0)
    expect(w.gzip).toBeLessThan(2000)
  })
  it('falls back to the transferred size when the body cannot be read', () => {
    expect(weighScript('b.js', null, 1234)).toEqual({ url: 'b.js', gzip: 1234, brotli: 1234 })
  })
  it('fails, naming the script, when neither is known', () => {
    expect(() => weighScript('https://x/c.js', null, null)).toThrow('https://x/c.js')
    expect(() => weighScript('https://x/c.js', null, 0)).toThrow('https://x/c.js')
  })
})
