import { describe, expect, it } from 'vitest'
import { openIndexAtScroll, panelGrow, panelLayout, scrollTopForPanel, shortYears, wideOpen } from '@/lib/panels'

describe('wideOpen', () => {
  it('is 7.4 for up to 6 jobs and 8.8 above', () => {
    expect(wideOpen(1)).toBe(7.4)
    expect(wideOpen(6)).toBe(7.4)
    expect(wideOpen(7)).toBe(8.8)
    expect(wideOpen(11)).toBe(8.8)
  })
})

describe('panelGrow', () => {
  it('is 1 for the open panel and for every panel when there are 6 jobs or fewer', () => {
    expect(panelGrow(0, 0, 5)).toBe(1)
    for (let k = 0; k < 6; k++) expect(panelGrow(k, 0, 6)).toBe(1)
    expect(panelGrow(5, 0, 6)).toBe(1)
  })
  it('shrinks panels more than two away from the open one to .42 above 6 jobs', () => {
    expect(panelGrow(0, 0, 7)).toBe(1)
    expect(panelGrow(1, 0, 7)).toBe(1)
    expect(panelGrow(2, 0, 7)).toBe(1)
    expect(panelGrow(3, 0, 7)).toBe(0.42)
    expect(panelGrow(10, 0, 11)).toBe(0.42)
    expect(panelGrow(2, 5, 11)).toBe(0.42)
    expect(panelGrow(3, 5, 11)).toBe(1)
    expect(panelGrow(7, 5, 11)).toBe(1)
    expect(panelGrow(8, 5, 11)).toBe(0.42)
  })
  it('shrinks nothing while no panel is open', () => {
    expect(panelGrow(9, -1, 11)).toBe(1)
  })
})

describe('openIndexAtScroll', () => {
  it('is 0 at the start and the last panel at the end', () => {
    expect(openIndexAtScroll(0, 5)).toBe(0)
    expect(openIndexAtScroll(1, 5)).toBe(4)
  })
  it('splits the run into equal parts', () => {
    expect(openIndexAtScroll(0.19, 5)).toBe(0)
    expect(openIndexAtScroll(0.2, 5)).toBe(1)
    expect(openIndexAtScroll(0.5, 2)).toBe(1)
    expect(openIndexAtScroll(0.49, 2)).toBe(0)
  })
  it('clamps out-of-range and unreadable progress', () => {
    expect(openIndexAtScroll(-3, 5)).toBe(0)
    expect(openIndexAtScroll(7, 5)).toBe(4)
    expect(openIndexAtScroll(Number.NaN, 5)).toBe(0)
  })
  it('is -1 with no jobs and 0 with one', () => {
    expect(openIndexAtScroll(0.5, 0)).toBe(-1)
    expect(openIndexAtScroll(1, 1)).toBe(0)
  })
})

describe('scrollTopForPanel', () => {
  it('lands in the middle of the panel’s share of the pinned run', () => {
    // A stage at 1000px, 3000px tall, on an 800px screen: the run is 2200px.
    expect(scrollTopForPanel(0, 2, 1000, 3000, 800)).toBe(1000 + 0.25 * 2200)
    expect(scrollTopForPanel(1, 2, 1000, 3000, 800)).toBe(1000 + 0.75 * 2200)
  })
  it('agrees with openIndexAtScroll for every panel', () => {
    for (const n of [1, 2, 5, 7, 11])
      for (let i = 0; i < n; i++) {
        const top = scrollTopForPanel(i, n, 500, 5000, 820)
        expect(openIndexAtScroll((top - 500) / (5000 - 820), n)).toBe(i)
      }
  })
  it('is the stage top when the stage is no taller than the screen', () => {
    expect(scrollTopForPanel(3, 5, 400, 700, 800)).toBe(400)
  })
})

describe('shortYears', () => {
  it('shows one year when a job starts and ends in the same year', () => {
    expect(shortYears('2026-01', '2026-08')).toBe('2026')
  })
  it('shows the first year and the last two digits of the end year', () => {
    expect(shortYears('2024-07', '2025-06')).toBe('2024–25')
  })
  it('says now for a job without an end', () => {
    expect(shortYears('2023-03', null)).toBe('2023–now')
  })
})

describe('panelLayout', () => {
  it('gives each panel its grow and the grows before it, for wide screens and phones', () => {
    const { sum, wide, sump, widep, panels } = panelLayout(3, 1)
    expect(wide).toBe(7.4)
    expect(widep).toBe(9)
    expect(panels.map((p) => p.g)).toEqual([1, 7.4, 1])
    expect(panels.map((p) => p.b)).toEqual([0, 1, 8.4])
    expect(sum).toBeCloseTo(9.4)
    expect(panels.map((p) => p.gp)).toEqual([1, 9, 1])
    expect(panels.map((p) => p.bp)).toEqual([0, 1, 10])
    expect(sump).toBe(11)
  })
  it('shrinks the far panels on wide screens only, and opens less on phones, above 6 jobs', () => {
    const { sum, wide, widep, panels } = panelLayout(11, 0)
    expect(wide).toBe(8.8)
    expect(widep).toBe(6)
    expect(panels.map((p) => p.g)).toEqual([8.8, 1, 1, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42])
    expect(sum).toBeCloseTo(8.8 + 2 + 8 * 0.42)
    expect(panels.map((p) => p.gp)).toEqual([6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    expect(panels[10].b).toBeCloseTo(8.8 + 2 + 7 * 0.42)
  })
  it('is one open panel for one job, and empty for none', () => {
    expect(panelLayout(1, 0).panels).toEqual([{ g: 7.4, b: 0, gp: 9, bp: 0 }])
    expect(panelLayout(0, -1).panels).toEqual([])
  })
})
