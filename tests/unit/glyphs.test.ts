import { describe, expect, it } from 'vitest'
import { glyphGrid, initialsOf, lilyLevels } from '@/lib/glyphs'

const TONE_SET = /^[/:+=xz01{}#%&@8B ]*$/

describe('initialsOf', () => {
  it('takes the first letter of each word', () => {
    expect(initialsOf('Justin Abuyuan')).toBe('JA')
    expect(initialsOf('Intro Hub')).toBe('IH')
  })

  it('gives nothing for an empty name', () => {
    expect(initialsOf('')).toBe('')
    expect(initialsOf('   ')).toBe('')
  })

  it('stops at max and skips punctuation between words', () => {
    expect(initialsOf('Black Magic II: Phantom’s Causatum', 2)).toBe('BM')
  })

  it('gives the first letter of a single word', () => {
    expect(initialsOf('portfolio')).toBe('P')
  })

  it('keeps emoji and accented letters whole', () => {
    expect(initialsOf('Émile Zola')).toBe('ÉZ')
    expect(initialsOf('🦊 Fox')).toBe('🦊F')
    expect(initialsOf('👩‍💻 Lab')).toBe('👩‍💻L')
  })
})

describe('glyphGrid', () => {
  it('gives no rows for empty text', () => {
    expect(glyphGrid('', 10)).toEqual([])
  })

  it('makes a one-row result exactly cols characters wide', () => {
    const rows = glyphGrid('abc', 8)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveLength(8)
  })

  it('wraps longer text into rows of cols characters', () => {
    const rows = glyphGrid('a'.repeat(25), 10)
    expect(rows.map((r) => r.length)).toEqual([10, 10, 10])
  })

  it('uses only the tone characters and spaces, keeping spaces where the text has them', () => {
    const rows = glyphGrid('Hi there! 012 ünïcode 🦊', 6)
    for (const row of rows) expect(row).toMatch(TONE_SET)
    expect(rows[0][2]).toBe(' ')
  })

  it('draws 0, 1 and 2 from the light, middle and heavy tones', () => {
    const [row] = glyphGrid('000111222', 9)
    for (const ch of row.slice(0, 3)) expect('/:+=').toContain(ch)
    for (const ch of row.slice(3, 6)) expect('xz01{}/').toContain(ch)
    for (const ch of row.slice(6)) expect('#%&@8B').toContain(ch)
  })
})

describe('lilyLevels', () => {
  // One RGBA pixel per cell, as the canvas gives them.
  const px = (r: number, a: number) => [r, 0, 0, a]

  it('marks faint pixels empty and picks the tone from the red channel', () => {
    const data = new Uint8ClampedArray([
      ...px(255, 20),
      ...px(200, 255),
      ...px(150, 255),
      ...px(90, 255),
    ])
    expect(lilyLevels(data)).toBe(' 012')
  })
})
