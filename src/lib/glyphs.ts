/** The drawing's characters, light to heavy: how much ink a cell has picks the set. */
export const TONES = ['/:+=', 'xz01{}/', '#%&@8B'] as const

/** What a character flickers through while it changes. */
export const NOISE = '/\\#+=*%01xz[]{}|'

/** One random character of `set`. */
export const pick = (set: string, rand: () => number = Math.random) =>
  set[(rand() * set.length) | 0]

const graphemes = (s: string) => Array.from(new Intl.Segmenter().segment(s), (g) => g.segment)

/** Up to `max` first letters of the words in `name`, in capitals. Emoji and accented letters stay whole. */
export function initialsOf(name: string, max = 3): string {
  return name
    .split(/[\s:]+/)
    .filter(Boolean)
    .slice(0, max)
    .map((word) => graphemes(word)[0].toUpperCase())
    .join('')
}

/**
 * Lays `text` out in rows `cols` wide, every character turned into a drawing character:
 * spaces stay spaces, 0, 1 and 2 pick the light, middle or heavy tone, anything else is heavy.
 * The last row is padded with spaces.
 */
export function glyphGrid(text: string, cols: number, rand: () => number = Math.random): string[] {
  const cells = graphemes(text)
  const rows: string[] = []
  for (let at = 0; at < cells.length; at += cols) {
    const row = cells
      .slice(at, at + cols)
      .map((c) => (c === ' ' ? ' ' : pick(TONES[c === '0' ? 0 : c === '1' ? 1 : 2], rand)))
    rows.push(row.join('').padEnd(cols))
  }
  return rows
}

/**
 * Reads canvas pixels (one per cell) as tone levels for glyphGrid: faint pixels are empty,
 * and the red channel picks the tone, so the lily's darker petals get heavier characters.
 */
export function lilyLevels(data: Uint8ClampedArray): string {
  let out = ''
  for (let k = 0; k < data.length; k += 4) {
    out += data[k + 3] < 90 ? ' ' : data[k] > 172 ? '0' : data[k] > 130 ? '1' : '2'
  }
  return out
}
