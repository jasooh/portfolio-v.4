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

/** Smoothed scroll speed in px per frame: moves 14% towards the latest step `dy` (as in the mockup), and snaps to 0 when tiny. */
export function nextVelocity(v: number, dy: number): number {
  const next = v + (dy - v) * 0.14
  return Math.abs(next) < 0.05 ? 0 : next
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
