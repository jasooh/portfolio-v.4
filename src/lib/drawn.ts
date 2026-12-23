/**
 * Pure parts of the drawn initials (a project without a picture: its initials in the tattoo's
 * characters, mockup drawn()). The drawing itself is in src/sections/ProjectInitials.ts.
 */

/** Repeatable random numbers from 0 to 1 (Park-Miller, as in the mockup), so a project's drawing is the same on every visit. */
export function seeded(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) % 2147483646 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** One character's box in CSS px for a picture `width` wide: about 95 across, 6 to 10 px wide, 1.42 times as tall. */
export function cellSize(width: number): { w: number; h: number } {
  const w = Math.round(Math.min(10, Math.max(6, width / 95)))
  return { w, h: w * 1.42 }
}

/**
 * Tone levels for glyphGrid, row by row: '2' (heavy) where the letters are, light noise ('0' or '1')
 * around them as often as the `wave` (0 to 1) says, else empty.
 */
export function drawnLevels({
  cols,
  rows,
  on,
  wave,
  rand,
}: {
  cols: number
  rows: number
  on: (i: number, j: number) => boolean
  wave: (i: number, j: number) => number
  rand: () => number
}): string {
  let out = ''
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (on(i, j)) out += '2'
      else if (rand() < wave(i, j) * 0.75) out += rand() < 0.5 ? '0' : '1'
      else out += ' '
    }
  return out
}
