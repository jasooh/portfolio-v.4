import type { LensKey } from './lens'

/**
 * Where the lens cursor is, for the canvases that draw in characters (the hero, the work tattoo,
 * Contact's drawing). Cursor writes `lensPoint` once a frame; each canvas reads it in its own drawing
 * loop through `inLens` to light the characters under the lens. No listeners, no loop of its own.
 * Tiny on purpose: the hero imports it, so it is part of the home page's first JavaScript.
 */

/**
 * Is a point (relative to the pointer) inside the lens? Only the shapes that sit over a drawing
 * reveal characters: the blob over the name (a circle), the blade over the work tattoo, the square
 * over Contact's drawing. Mockup line 579.
 */
export function lensHit(key: LensKey, dx: number, dy: number): boolean {
  if (key === 'home') return dx * dx + dy * dy < 900
  if (key === 'work') return Math.abs(dx + dy * 0.194) < 12 && Math.abs(dy) < 49
  if (key === 'end') return Math.abs(dx) < 23 && Math.abs(dy) < 23
  return false
}

/** Where the lens is (viewport px), which shape it has and whether it shows. Written by Cursor only. */
export const lensPoint: { x: number; y: number; at: LensKey; on: boolean } = {
  x: 0,
  y: 0,
  at: 'home',
  on: false,
}

const NEVER = () => false

/**
 * For a canvas drawing in `key`'s section: a test of canvas points (CSS px from its top left) against
 * the lens. Call once per frame; it reads the canvas's position once.
 */
export function inLens(
  canvas: { getBoundingClientRect(): { left: number; top: number } },
  key: LensKey,
): (x: number, y: number) => boolean {
  if (!lensPoint.on || lensPoint.at !== key) return NEVER
  const b = canvas.getBoundingClientRect()
  const X = lensPoint.x - b.left,
    Y = lensPoint.y - b.top
  return (x, y) => lensHit(key, x - X, y - Y)
}
