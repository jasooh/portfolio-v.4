/**
 * The lens cursor's shapes and where each one goes (mockup lines 240 to 258 and 573 to 585). Used by
 * Cursor only, so it rides in the cursor's own chunk. Where the lens is, for the canvases, lives in
 * ./lensPoint (re-exported here), kept apart because the hero's drawing is in the first JavaScript.
 */

export { inLens, lensHit, lensPoint } from './lensPoint'

/** The seven places the lens tells apart; each has its own shape. */
export type LensKey = 'home' | 'work' | 'end' | 'band' | 'flip' | 'link' | 'open'
/** Width and height in px, corner radius in px, skew in degrees (negative leans right, as the slants do). */
export type LensShape = { w: number; h: number; r: number; skew: number }

const BLOB: LensShape = { w: 58, h: 58, r: 29, skew: 0 }
const SHAPES: Record<LensKey, LensShape> = {
  home: BLOB,
  work: { w: 22, h: 96, r: 0, skew: -11 },
  open: { w: 26, h: 26, r: 0, skew: -11 },
  end: { w: 44, h: 44, r: 0, skew: 0 },
  link: { w: 78, h: 36, r: 0, skew: -11 },
  band: { w: 112, h: 24, r: 0, skew: -24 },
  flip: { w: 24, h: 54, r: 0, skew: -11 },
}

/** The lens's shape over `section`; anything unknown gets the round blob. */
export function lensShapeAt(section: LensKey): LensShape {
  return { ...(Object.hasOwn(SHAPES, section) ? SHAPES[section] : BLOB) }
}

/** Just what is needed of an element, so the mapping can be tested without a browser. */
export type ElementLike = { closest(selectors: string): unknown }

/**
 * Our markup to the mockup's keys, first match wins (the mockup's whereAmI order):
 *  - flip: the details' black buttons (Close, Previous, Next: `.sheet-btn` inside `[data-details]`);
 *  - link: any link or button, except a closed work panel's own button (`[data-hit]`);
 *  - open: the open work panel (`[data-job][data-on]`), the project slides (`[data-projects]`), More
 *    (`#more`) and the details' paper (`[data-details]`);
 *  - work: the rest of the work section (`[data-work]`, the closed panels);
 *  - band: the bands between sections (`[data-band]`);
 *  - end: Contact (`#contact`);
 *  - home: everything else (the name).
 */
const RULES: readonly (readonly [string, LensKey])[] = [
  ['[data-details] .sheet-btn', 'flip'],
  ['a, button:not([data-hit])', 'link'],
  ['[data-job][data-on], [data-projects], #more, [data-details]', 'open'],
  ['[data-work]', 'work'],
  ['[data-band]', 'band'],
  ['#contact', 'end'],
]

/** Which lens shape belongs over `el` (the element under the pointer). */
export function sectionKeyOf(el: ElementLike | null): LensKey {
  if (!el) return 'home'
  for (const [selector, key] of RULES) if (el.closest(selector)) return key
  return 'home'
}

/** Form fields and editable text keep the system cursor (an I-beam shows where text goes). */
const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable=false])'

/** True when the system cursor should show instead of the lens over `el`. */
export function systemCursorAt(el: ElementLike | null): boolean {
  return !!el?.closest(FIELD)
}
