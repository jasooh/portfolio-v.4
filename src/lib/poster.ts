/**
 * The stats poster (More): each line holds one or two stats and is set to the full width. CSS sets the
 * size (shapes.css .poster: the width divided by the line's width in em), so it needs each line's width
 * in em, worked out here from the tall font's letter widths. No measuring in the browser.
 */

export type Stat = { value: string; label: string }

/** Two stats a line, in order; an odd count leaves the last alone. */
export function posterLines(stats: Stat[]): Stat[][] {
  const lines: Stat[][] = []
  for (let i = 0; i < stats.length; i += 2) lines.push(stats.slice(i, i + 2))
  return lines
}

// League Gothic (wdth 100) advance widths in em, capitals, digits and signs, measured in Chromium from
// the font next/font serves. The poster shows everything in capitals (CSS), so lowercase reads as these.
// To regenerate (if the font changes): `npm run build`, then `node --import=tsx/esm scripts/poster-widths.ts`.
const WIDTHS: Record<string, number> = {
  ' ': 0.154, '!': 0.177, '"': 0.26, '#': 0.614, $: 0.306, '%': 0.5, '&': 0.423, "'": 0.151,
  '(': 0.274, ')': 0.274, '*': 0.331, '+': 0.518, ',': 0.151, '-': 0.217, '.': 0.157, '/': 0.352,
  '0': 0.354, '1': 0.24, '2': 0.363, '3': 0.352, '4': 0.351, '5': 0.342, '6': 0.342, '7': 0.307,
  '8': 0.34, '9': 0.342, ':': 0.177, ';': 0.177, '<': 0.517, '=': 0.517, '>': 0.517, '?': 0.343,
  '@': 0.426, A: 0.389, B: 0.364, C: 0.358, D: 0.372, E: 0.327, F: 0.301, G: 0.363, H: 0.38,
  I: 0.188, J: 0.212, K: 0.375, L: 0.295, M: 0.484, N: 0.395, O: 0.358, P: 0.352, Q: 0.358,
  R: 0.357, S: 0.338, T: 0.332, U: 0.368, V: 0.362, W: 0.512, X: 0.374, Y: 0.358, Z: 0.316,
  '[': 0.263, '\\': 0.387, ']': 0.263, '^': 0.538, _: 0.591, '`': 0.5, '{': 0.336, '|': 0.174,
  '}': 0.336, '~': 0.603, '‘': 0.151, '’': 0.151, '“': 0.305, '”': 0.305, '–': 0.394, '—': 0.475,
  '…': 0.471, '€': 0.397, '£': 0.423, '×': 0.43, '°': 0.229,
}
/** A letter the table does not have: wider than any capital, so the line comes out small, never too big. */
const UNKNOWN = 0.5
/** East Asian letters and emoji come from a fallback font, a full em wide. */
const FULL = 1
/** .tall's letter spacing, added after every letter. */
const SPACING = 0.012

/** How wide `text` is in the tall font, in em, as the CSS shows it (capitals, letter spacing). */
export function textEms(text: string): number {
  let w = 0
  for (const ch of text.toUpperCase()) {
    w += (WIDTHS[ch] ?? ((ch.codePointAt(0) ?? 0) >= 0x2e80 ? FULL : UNKNOWN)) + SPACING
  }
  return w
}

/** The red cut between two stats on a line: .07em wide with .26em either side. */
export const CUT_EMS = 0.07 + 2 * 0.26

/** A stat as shown: its value, a space, its label. */
export const statEms = (s: Stat) => textEms(`${s.value} ${s.label}`)

/** A whole line: its stats, with the cut between two. */
export const lineEms = (line: Stat[]) =>
  line.reduce((w, s, i) => w + statEms(s) + (i > 0 ? CUT_EMS : 0), 0)
