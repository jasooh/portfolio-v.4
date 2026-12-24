/** The fraction of an element that must show before it reveals: 0 to 1, default 0.3. */
export function clampThreshold(value: string | undefined): number {
  const n = value === undefined || value.trim() === '' ? NaN : Number(value)
  return Number.isNaN(n) ? 0.3 : Math.min(1, Math.max(0, n))
}

/** A reveal's delay in milliseconds: 0 to 2000, anything unreadable is 0. */
export function clampDelay(value: string | undefined): number {
  const n = Number(value)
  return Number.isNaN(n) ? 0 : Math.min(2000, Math.max(0, n))
}

/** How far an element has crossed the screen: 0 when its top reaches the bottom edge, 1 when its bottom leaves the top. */
export function progressOf(rect: { top: number; height: number }, viewportHeight: number): number {
  if (rect.height <= 0) return rect.top < viewportHeight ? 1 : 0
  return Math.min(1, Math.max(0, (viewportHeight - rect.top) / (viewportHeight + rect.height)))
}

/** Whether a revealed element is "in" next. Once mode never goes back to false; repeat mode follows the screen. */
export function nextIn(current: boolean, intersecting: boolean, repeat: boolean): boolean {
  return repeat ? intersecting : current || intersecting
}

/** Whether a reveal may change state now: false while its last change (started at `startedAt`) is still playing, so a reveal always runs to the end. */
export function canFlip(startedAt: number, now: number, durationMs: number): boolean {
  return now >= startedAt + durationMs
}

/** How far through its pinned part a tall element is: 0 when its top reaches the top edge, 1 when its bottom reaches the bottom edge. */
export function pinnedProgressOf(rect: { top: number; height: number }, viewportHeight: number): number {
  const run = rect.height - viewportHeight
  if (run <= 0) return rect.top < 0 ? 1 : 0
  return Math.min(1, Math.max(0, -rect.top / run))
}

/** One frame at 60 Hz, in ms: the mockup's speed is per frame at this rate. */
export const FRAME_MS = 16.7

/**
 * Smoothed scroll speed in px per 60 Hz frame: moves 14% per 60 Hz frame towards the latest step `dy`
 * (as in the mockup), and snaps to 0 when tiny. `dt` (ms since the last frame, at most 50) makes it the
 * same on every screen rate: at 120 Hz each step counts double and the 14% is spread over two frames.
 */
export function nextVelocity(v: number, dy: number, dt = FRAME_MS): number {
  const f = Math.min(Math.max(dt, 1), 50) / FRAME_MS
  const next = v + (dy / f - v) * (1 - 0.86 ** f)
  return Math.abs(next) < 0.05 ? 0 : next
}

/** How one data-scrub element is driven: `sticky` (data-scrub="sticky") follows its .stage; `quiet` (data-scrub-quiet) gets no CSS variables. */
export type ScrubKind = { sticky: boolean; quiet: boolean }

/** Reads a data-scrub element's kind from its dataset. */
export function scrubKind(dataset: { scrub?: string; scrubQuiet?: string }): ScrubKind {
  return { sticky: dataset.scrub === 'sticky', quiet: dataset.scrubQuiet !== undefined }
}

/**
 * The CSS variables Triggers writes on one data-scrub element: --p, --pin (sticky only) and --v.
 * None for a quiet one: it is there only so code can read its progress through subscribeScrub, and a
 * changed inherited variable would restyle its whole subtree on every scroll frame for nothing.
 */
export function scrubProps(kind: ScrubKind, p: number, pin: number, v: number): [string, string][] {
  if (kind.quiet) return []
  const props: [string, string][] = [['--p', String(p)]]
  if (kind.sticky) props.push(['--pin', String(pin)])
  props.push(['--v', String(v)])
  return props
}

/**
 * Measures every item before writing to any: a style write followed by a measurement makes the
 * browser lay the page out again, so alternating them would cost one layout per item a frame.
 */
export function readThenWrite<T, R>(items: Iterable<T>, read: (item: T) => R, write: (item: T, value: R) => void): void {
  const measured = [...items].map((item) => [item, read(item)] as const)
  for (const [item, value] of measured) write(item, value)
}

/** Removes `item` from every group; deletes and returns the keys whose groups are now empty. */
export function dropFromGroups<K, V>(groups: Map<K, V[]>, item: V): K[] {
  const emptied: K[] = []
  groups.forEach((list, key) => {
    const i = list.indexOf(item)
    if (i < 0) return
    list.splice(i, 1)
    if (list.length === 0) emptied.push(key)
  })
  for (const key of emptied) groups.delete(key)
  return emptied
}

/**
 * Progress for code that needs it as a number, not only as a CSS variable (the work panels pick the
 * open one from it). Triggers, the one scroll watcher, calls `emitScrub` for every element it tracks;
 * nothing here listens to the scroll itself. `p` is the pinned progress (--pin) for a .stage tracked
 * through a data-scrub="sticky" child, otherwise --p. Never called under reduced motion (Triggers
 * tracks no scrubs then).
 */
export type ScrubListener = (p: number, visible: boolean) => void

const scrubListeners = new Map<Element, Set<ScrubListener>>()
const scrubLatest = new WeakMap<Element, { p: number; visible: boolean }>()

/**
 * Calls `cb` with the progress of `el` on every update while it is on screen, and once more (with
 * `visible` false) when it leaves. A subscriber that joins while `el` is on screen gets the latest
 * value at once. Returns the unsubscribe function (safe to call twice, strict-mode safe).
 */
export function subscribeScrub(el: Element, cb: ScrubListener): () => void {
  let set = scrubListeners.get(el)
  if (!set) scrubListeners.set(el, (set = new Set()))
  set.add(cb)
  const last = scrubLatest.get(el)
  if (last?.visible) cb(last.p, true)
  return () => {
    const s = scrubListeners.get(el)
    if (!s) return
    s.delete(cb)
    if (s.size === 0) scrubListeners.delete(el)
  }
}

/** For Triggers only: the latest progress of `el`. Quiet while `el` stays off screen. */
export function emitScrub(el: Element, p: number, visible: boolean): void {
  const was = scrubLatest.get(el)
  scrubLatest.set(el, { p, visible })
  if (!visible && !was?.visible) return
  const set = scrubListeners.get(el)
  if (set) for (const cb of [...set]) cb(p, visible)
}

/** How many subscribers `el` has (for tests). */
export function scrubSubscribers(el: Element): number {
  return scrubListeners.get(el)?.size ?? 0
}

/**
 * Reveal state for code that needs it (the Spotify block refreshes when its marker is revealed).
 * Triggers calls `emitReveal` whenever it sets an element's data-in, on registering it too. Unlike
 * scrub progress this also runs under reduced motion (reveals are tracked then, only without the
 * movement), so code that waits for an element to come near the screen works for every visitor.
 */
export type RevealListener = (shown: boolean) => void

const revealListeners = new Map<Element, Set<RevealListener>>()
const revealLatest = new WeakMap<Element, boolean>()

/**
 * Calls `cb` whenever the reveal state (data-in) of `el` changes. A subscriber that joins while `el`
 * is revealed gets `true` at once. Returns the unsubscribe function (safe to call twice).
 */
export function subscribeReveal(el: Element, cb: RevealListener): () => void {
  let set = revealListeners.get(el)
  if (!set) revealListeners.set(el, (set = new Set()))
  set.add(cb)
  if (revealLatest.get(el)) cb(true)
  return () => {
    const s = revealListeners.get(el)
    if (!s) return
    s.delete(cb)
    if (s.size === 0) revealListeners.delete(el)
  }
}

/** For Triggers only: `el`'s data-in is now `shown`. Repeats of the same state are not passed on. */
export function emitReveal(el: Element, shown: boolean): void {
  const was = revealLatest.get(el)
  revealLatest.set(el, shown)
  if (was === shown) return
  const set = revealListeners.get(el)
  if (set) for (const cb of [...set]) cb(shown)
}

/** How many subscribers `el` has (for tests). */
export function revealSubscribers(el: Element): number {
  return revealListeners.get(el)?.size ?? 0
}
