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
