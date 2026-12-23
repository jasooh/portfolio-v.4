/** True when the visitor asked their system for less motion. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** True on a phone-sized screen. */
export function isPhone(): boolean {
  return window.matchMedia('(max-width:800px)').matches
}

/** Calls `cb` with the frame time on every animation frame. Returns a function that stops it. */
export function rafLoop(cb: (t: number) => void): () => void {
  let on = true
  let id = 0
  const tick = (t: number) => {
    if (!on) return
    cb(t)
    if (on) id = requestAnimationFrame(tick)
  }
  id = requestAnimationFrame(tick)
  return () => {
    on = false
    cancelAnimationFrame(id)
  }
}

/** Calls `cb` whenever `el` enters or leaves the screen. Returns a function that stops watching. */
export function onVisible(el: Element, cb: (visible: boolean) => void): () => void {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) cb(entry.isIntersecting)
  })
  observer.observe(el)
  return () => observer.disconnect()
}
