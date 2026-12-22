import { describe, expect, it } from 'vitest'
import { checkAsset } from '@/sanity/assets'

const MB = 1024 * 1024

describe('checkAsset', () => {
  it('accepts png, jpeg, webp and avif pictures up to 10 MB', () => {
    for (const mimeType of ['image/png', 'image/jpeg', 'image/webp', 'image/avif']) {
      expect(checkAsset({ mimeType, size: 1 }, 'picture')).toBe(true)
      expect(checkAsset({ mimeType, size: 10 * MB }, 'picture')).toBe(true)
    }
  })

  it('refuses svg and gif pictures', () => {
    expect(typeof checkAsset({ mimeType: 'image/svg+xml', size: 1000 }, 'picture')).toBe('string')
    expect(typeof checkAsset({ mimeType: 'image/gif', size: 1000 }, 'picture')).toBe('string')
  })

  it('refuses a picture over 10 MB, and the message contains "10 MB"', () => {
    const result = checkAsset({ mimeType: 'image/png', size: 10 * MB + 1 }, 'picture')
    expect(typeof result).toBe('string')
    expect(result).toContain('10 MB')
  })

  it('accepts a pdf resume, refuses a pdf as a picture and a picture as the resume', () => {
    expect(checkAsset({ mimeType: 'application/pdf', size: 1000 }, 'resume')).toBe(true)
    expect(typeof checkAsset({ mimeType: 'application/pdf', size: 1000 }, 'picture')).toBe('string')
    expect(typeof checkAsset({ mimeType: 'image/png', size: 1000 }, 'resume')).toBe('string')
  })
})
