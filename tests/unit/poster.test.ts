import { describe, expect, it } from 'vitest'
import { CUT_EMS, lineEms, posterLines, statEms, textEms } from '@/lib/poster'

const s = (value: string, label = 'things') => ({ value, label })

describe('posterLines (the stats poster: one or two stats a line)', () => {
  it('gives no lines for no stats', () => {
    expect(posterLines([])).toEqual([])
  })

  it('puts two stats on each line, in order', () => {
    const stats = [s('1'), s('2'), s('3'), s('4')]
    expect(posterLines(stats)).toEqual([
      [s('1'), s('2')],
      [s('3'), s('4')],
    ])
  })

  it('leaves the last stat alone on its line when the count is odd', () => {
    expect(posterLines([s('1')])).toEqual([[s('1')]])
    expect(posterLines([s('1'), s('2'), s('3')])).toEqual([[s('1'), s('2')], [s('3')]])
    const seven = posterLines(Array.from({ length: 7 }, (_, i) => s(String(i))))
    expect(seven.map((l) => l.length)).toEqual([2, 2, 2, 1])
  })

  it('never holds more than two stats a line and loses none', () => {
    for (let n = 0; n <= 8; n++) {
      const stats = Array.from({ length: n }, (_, i) => s(String(i)))
      const lines = posterLines(stats)
      expect(lines.every((l) => l.length >= 1 && l.length <= 2)).toBe(true)
      expect(lines.flat()).toEqual(stats)
    }
  })
})

describe('textEms (how wide a line is in the tall font, in em)', () => {
  it('is 0 for nothing and grows with every character', () => {
    expect(textEms('')).toBe(0)
    expect(textEms('ab')).toBeGreaterThan(textEms('a'))
  })

  it('reads the letters as capitals, as the CSS shows them', () => {
    expect(textEms('red bulls')).toBe(textEms('RED BULLS'))
  })

  it('knows wide and narrow letters apart', () => {
    expect(textEms('W')).toBeGreaterThan(textEms('I'))
    expect(textEms('MMMM')).toBeGreaterThan(textEms('1111'))
  })

  it('guesses wide for letters it does not know, so a line never ends up too big', () => {
    expect(textEms('é')).toBeGreaterThanOrEqual(textEms('E'))
    expect(textEms('漢')).toBeGreaterThanOrEqual(0.9)
  })

  it('matches the tall font: "100+ RED BULLS" is about 4.5 em wide', () => {
    expect(textEms('100+ red bulls')).toBeGreaterThan(4.4)
    expect(textEms('100+ red bulls')).toBeLessThan(4.8)
  })
})

describe('statEms and lineEms', () => {
  it('a stat is its value, a space and its label', () => {
    expect(statEms(s('100+', 'red bulls'))).toBeCloseTo(textEms('100+ red bulls'), 5)
  })

  it('a line of two adds the red cut between them', () => {
    const a = s('100+', 'red bulls')
    const b = s('3', 'hackathons')
    expect(lineEms([a])).toBeCloseTo(statEms(a), 5)
    expect(lineEms([a, b])).toBeCloseTo(statEms(a) + CUT_EMS + statEms(b), 5)
  })
})
