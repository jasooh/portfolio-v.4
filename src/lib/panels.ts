import type { Month } from './dates'

/** How much wider than a closed panel the open one grows (flex-grow): more jobs, wider, so it still holds its words. */
export function wideOpen(count: number): number {
  return count > 6 ? 8.8 : 7.4
}

/**
 * A closed panel's flex-grow: 1, or .42 for panels more than two away from the open one when there
 * are more than 6 jobs (the mockup's "far" panels). The open panel is 1 here; its width is wideOpen.
 */
export function panelGrow(index: number, open: number, count: number): number {
  return count > 6 && open >= 0 && index !== open && Math.abs(index - open) > 2 ? 0.42 : 1
}

export type PanelVars = {
  /** flex-grow on wide screens, and the sum of the grows before this panel */
  g: number
  b: number
  /** the same on phones, where panels stack: the open one 9 (6 above 6 jobs), the rest 1 */
  gp: number
  bp: number
}

/**
 * Where every panel sits with panel `open` open, as shares of the stage: the numbers the CSS turns
 * into each panel's offset and size (shapes.css, .work-back and .work-item). Panels move by transform
 * and clip-path only, so opening another one never shifts the page's layout.
 */
export function panelLayout(count: number, open: number) {
  const wide = wideOpen(count)
  const widep = count > 6 ? 6 : 9
  const panels: PanelVars[] = []
  let b = 0,
    bp = 0
  for (let k = 0; k < count; k++) {
    const g = k === open ? wide : panelGrow(k, open, count)
    const gp = k === open ? widep : 1
    panels.push({ g, b, gp, bp })
    b += g
    bp += gp
  }
  return { sum: b, wide, sump: bp, widep, panels }
}

/** The section's CSS variables for a layout. The `T` copies are not animated: words that must not reflow while panels slide use them. */
export function stageVars(l: ReturnType<typeof panelLayout>): Record<string, number> {
  return { '--sum': l.sum, '--sumT': l.sum, '--wide': l.wide, '--sump': l.sump, '--sumpT': l.sump, '--widep': l.widep }
}

/** One panel's CSS variables (animated: registered in globals.css). */
export function panelVars(p: PanelVars): Record<string, number> {
  return { '--g': p.g, '--b': p.b, '--gp': p.gp, '--bp': p.bp }
}

/** Which panel is open at `progress` (0 to 1) through the pinned stage: equal shares, newest first. -1 with no jobs. */
export function openIndexAtScroll(progress: number, count: number): number {
  if (count <= 0) return -1
  const p = Number.isFinite(progress) ? Math.min(0.9999, Math.max(0, progress)) : 0
  return Math.floor(p * count)
}

/** The scroll position that opens panel `index`: the middle of its share of the stage's pinned run. */
export function scrollTopForPanel(
  index: number,
  count: number,
  stageTop: number,
  stageHeight: number,
  viewportHeight: number,
): number {
  const run = Math.max(0, stageHeight - viewportHeight)
  return stageTop + ((index + 0.5) / Math.max(1, count)) * run
}

/** The years under a closed panel's name: "2026", "2024–25", or "2023–now" for a current job. */
export function shortYears(start: Month, end: Month | null): string {
  const a = start.slice(0, 4)
  if (end === null) return `${a}–now`
  const b = end.slice(0, 4)
  return a === b ? a : `${a}–${b.slice(2)}`
}
