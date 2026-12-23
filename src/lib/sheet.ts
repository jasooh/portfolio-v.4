import { formatRange, type Month } from './dates'

/**
 * The details sheet's open and close transition (Details.tsx sets the state as data-state; shapes.css
 * animates it). "closed" is the end: Details then leaves the page. Events that make no sense in a
 * state (a second close, a late "opened" while closing) leave it as it is.
 */
export type SheetState = 'closed' | 'opening' | 'open' | 'closing'
export type SheetEvent = 'open' | 'opened' | 'close' | 'closed'

const MOVES: Record<SheetState, Partial<Record<SheetEvent, SheetState>>> = {
  closed: { open: 'opening' },
  opening: { opened: 'open', close: 'closing' },
  open: { close: 'closing' },
  closing: { closed: 'closed' },
}

export const nextState = (state: SheetState, event: SheetEvent): SheetState =>
  MOVES[state][event] ?? state

/**
 * How the details came on screen, from the address before and the address now:
 * grow: opened from the scroll ("/"), so the sheet grows; move: from another details page (a
 * neighbour), so it is already open and a red slash crosses; load: a first load or a reload.
 */
export function howOpened(before: string | null, now: string): 'grow' | 'move' | 'load' {
  if (before === null || before === now) return 'load'
  return before === '/' ? 'grow' : 'move'
}

/** Which way the red slash crosses after a move: 1 after "next", -1 after "previous". */
export function cutDirection(
  before: string,
  previous: { href: string } | null,
  next: { href: string } | null,
): 1 | -1 {
  // Two items: the other one is both, so call it "next".
  if (next && before === next.href && before !== previous?.href) return -1
  return 1
}

/** A job's dates for the left column: the first year set large, the whole range under it. */
export function splitRange(start: Month, end: Month | null): { big: string; small: string } {
  return { big: start.slice(0, 4), small: `${formatRange(start, end)}.` }
}

// Syncopate Bold's capitals and figures in em, with the site's letter spacing, measured in the browser
// (a run of ten of each at 100px). Anything else counts as 1 em, wider than most, so it errs on the safe side.
const WIDTHS: Record<string, number> = {
  A: 0.87,
  B: 0.89,
  C: 0.86,
  D: 0.94,
  E: 0.82,
  F: 0.75,
  G: 0.94,
  H: 0.99,
  I: 0.35,
  J: 0.65,
  K: 0.89,
  L: 0.77,
  M: 1.2,
  N: 1,
  O: 0.99,
  P: 0.86,
  Q: 0.99,
  R: 0.88,
  S: 0.8,
  T: 0.74,
  U: 0.95,
  V: 0.86,
  W: 1.27,
  X: 0.84,
  Y: 0.83,
  Z: 0.79,
  '0': 0.86,
  '1': 0.43,
  '2': 0.76,
  '3': 0.75,
  '4': 0.77,
  '5': 0.77,
  '6': 0.81,
  '7': 0.68,
  '8': 0.81,
  '9': 0.81,
  '&': 0.91,
  '.': 0.24,
  ',': 0.2,
  '-': 0.5,
  ':': 0.26,
  '!': 0.33,
  '?': 0.6,
}
// The average, for fitAll's rough count of lines.
const CAP = 0.88
const widthOf = (word: string) =>
  Array.from(word.toUpperCase()).reduce((sum, c) => sum + (WIDTHS[c] ?? 1), 0)

/**
 * How wide the name's longest word is in em, in the wide font's capitals, plus the bar's padding
 * (0.84 em) and a little to spare (mockup fit()). The CSS divides the column's width by it, so a short
 * name is set large and a long one still fits without breaking a word.
 */
export function fitEm(name: string): number {
  const longest = Math.max(0, ...name.split(/\s+/).map(widthOf))
  return Math.round((Math.max(longest, 0.1) + 1) * 100) / 100
}

/**
 * A third of the whole name's width in em: the CSS divides the column's width by it too, so a long
 * name is set small enough to keep to about three lines (the bar leans further with every line).
 */
export function fitAll(name: string): number {
  return Math.round(((Array.from(name.trim()).length * CAP) / 3) * 100) / 100
}

/**
 * The opener's outline as CSS variables, so the sheet grows out of it and shrinks back into it:
 * position and size in pixels and --fk, how far its top edge leans right (0 for a plain box).
 * Nothing for an empty or missing box: the sheet then grows from the middle of the screen.
 */
export function fromVars(
  box: { left: number; top: number; width: number; height: number } | null,
  slant: number,
): Record<string, string> | null {
  if (!box || box.width < 1 || box.height < 1) return null
  const px = (v: number) => `${Math.round(v * 10) / 10}px`
  return {
    '--fx': px(box.left),
    '--fy': px(box.top),
    '--fw': px(box.width),
    '--fh': px(box.height),
    '--fk': px(slant),
  }
}
