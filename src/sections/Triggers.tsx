'use client'

import { useEffect } from 'react'
import { prefersReducedMotion } from '@/lib/motion'
import {
  canFlip,
  clampDelay,
  clampThreshold,
  dropFromGroups,
  emitReveal,
  emitScrub,
  FRAME_MS,
  nextIn,
  nextVelocity,
  pinnedProgressOf,
  progressOf,
  readThenWrite,
  scrubKind,
  scrubProps,
} from '@/lib/triggers'

type Reveal = { applied: boolean; want: boolean; at: number; ms: number; timer?: number; delayTimer?: number }

const SELECTOR = '[data-reveal],[data-scrub]'
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20)

/** Is enough of the element on screen (`visible` px of `height`, on a screen `screen` px tall) for its threshold? Tall elements count as shown once nearly a screenful is. */
const fits = (intersecting: boolean, visible: number, height: number, screen: number, threshold: number) =>
  intersecting && visible >= Math.min(threshold * height, 0.9 * screen) - 1

/**
 * The one place that watches the scroll (one scroll listener, one resize listener, one
 * IntersectionObserver, one MutationObserver). It reads the markup contract (data-reveal, data-scrub,
 * data-scrub-quiet; see docs/HANDOFF.md) so no section needs its own observer or scroll listener. Renders nothing.
 * Once an element is revealed it runs to the end: data-in only changes again after the last change finished.
 */
export function Triggers() {
  useEffect(() => {
    const calm = prefersReducedMotion()
    const seen = new Set<Element>()
    const reveals = new Map<Element, Reveal>()
    const scrubs = new Map<Element, HTMLElement[]>()
    const visible = new Set<Element>()
    const observers = new Map<string, IntersectionObserver>()
    let listening = false
    let frame = 0
    let v = 0
    let lastY = scrollY
    let lastT = 0

    // --p: across the screen. --pin (sticky only): through the .stage's pinned part. --v: smoothed scroll speed.
    // Measuring and writing are separate steps so a frame measures every target first, then writes (one layout).
    const measure = (target: Element) => {
      const r = target.getBoundingClientRect()
      return { p: progressOf(r, innerHeight), pin: pinnedProgressOf(r, innerHeight) }
    }
    const write = (target: Element, { p, pin }: { p: number; pin: number }) => {
      const on = visible.has(target)
      let sticky = false
      for (const el of scrubs.get(target) ?? []) {
        const kind = scrubKind(el.dataset)
        sticky ||= kind.sticky
        // Quiet elements (data-scrub-quiet) get no variables: only subscribers hear their progress.
        for (const [name, value] of scrubProps(kind, p, pin, on ? v : 0)) el.style.setProperty(name, value)
      }
      // The same number for code that subscribed with subscribeScrub (see triggers.ts).
      emitScrub(target, sticky ? pin : p, on)
    }
    const update = (targets: Iterable<Element>) => readThenWrite(targets, measure, write)
    // One frame per scroll or resize event; keeps going by itself until the speed has settled to 0. The time
    // since the last frame keeps --v the same on 60 and 120 Hz screens; the first frame after a rest counts as one.
    const tick = (now: number) => {
      frame = 0
      v = nextVelocity(v, scrollY - lastY, lastT ? now - lastT : FRAME_MS)
      lastY = scrollY
      lastT = v ? now : 0
      update(visible)
      if (v) frame = requestAnimationFrame(tick)
    }
    // A resize or a phone turning moves every target without a scroll event, so it runs the same frame.
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    // Changes data-in to what the screen wants now, then locks further changes until it has finished playing.
    const flip = (el: HTMLElement, s: Reveal) => {
      clearTimeout(s.timer)
      clearTimeout(s.delayTimer)
      const delay = s.want && !calm ? clampDelay(el.dataset.delay) : 0
      const play = calm ? 0 : Number.parseFloat(getComputedStyle(el).getPropertyValue('--reveal-ms')) || 600
      s.applied = s.want
      s.at = performance.now()
      s.ms = delay + play
      // Each change is also passed to code that subscribed with subscribeReveal (see triggers.ts).
      if (delay)
        s.delayTimer = window.setTimeout(() => {
          el.dataset.in = 'true'
          emitReveal(el, true)
        }, delay)
      else {
        el.dataset.in = String(s.want)
        emitReveal(el, s.want)
      }
      // The timer is also the hard stop: a lock can never outlive delay + duration.
      s.timer = window.setTimeout(() => {
        if (s.want !== s.applied) flip(el, s)
      }, s.ms)
    }
    const request = (el: HTMLElement, s: Reveal, want: boolean) => {
      s.want = nextIn(s.applied, want, el.dataset.revealRepeat !== undefined)
      if (s.want !== s.applied && canFlip(s.at, performance.now(), s.ms)) flip(el, s)
    }

    const onEntries: IntersectionObserverCallback = (entries) => {
      const moved = new Set<Element>()
      for (const e of entries) {
        const el = e.target as HTMLElement
        if (scrubs.has(el)) {
          if (e.isIntersecting) visible.add(el)
          else visible.delete(el)
          moved.add(el)
        }
        const s = reveals.get(el)
        if (s) {
          const screen = e.rootBounds?.height ?? innerHeight
          const ok = fits(e.isIntersecting, e.intersectionRect.height, e.boundingClientRect.height, screen, clampThreshold(el.dataset.threshold))
          request(el, s, ok)
        }
      }
      update(moved)
    }
    // One observer for everything; a second exists only if an element asks for its own root margin.
    const watch = (el: Element, margin = '') => {
      let o = observers.get(margin)
      if (!o) {
        o = new IntersectionObserver(onEntries, { threshold: STEPS, rootMargin: margin || undefined })
        observers.set(margin, o)
      }
      o.observe(el)
    }

    const register = (el: Element) => {
      if (!(el instanceof HTMLElement) || seen.has(el)) return
      seen.add(el)
      if (el.dataset.reveal !== undefined) {
        const r = el.getBoundingClientRect()
        const vh = innerHeight
        const on = fits(r.bottom > 0 && r.top < vh, Math.min(r.bottom, vh) - Math.max(r.top, 0), r.height, vh, clampThreshold(el.dataset.threshold))
        el.dataset.in = String(on)
        emitReveal(el, on)
        reveals.set(el, { applied: on, want: on, at: 0, ms: 0 })
        watch(el, el.dataset.revealRootMargin)
      }
      if (el.dataset.scrub !== undefined && !calm) {
        const target = (el.dataset.scrub === 'sticky' && el.closest('.stage')) || el
        const list = scrubs.get(target)
        if (list) list.push(el)
        else {
          scrubs.set(target, [el])
          if (!reveals.has(target)) watch(target)
          if (!listening) {
            listening = true
            addEventListener('scroll', schedule, { passive: true })
            addEventListener('resize', schedule, { passive: true })
          }
        }
        update([target])
      }
    }
    const forget = (el: Element) => {
      observers.forEach((o) => o.unobserve(el))
      const s = reveals.get(el)
      if (s) {
        clearTimeout(s.timer)
        clearTimeout(s.delayTimer)
      }
      reveals.delete(el)
      // A sticky scrub's group is keyed by its .stage: once the group is empty, stop watching the stage too.
      for (const target of dropFromGroups(scrubs, el as HTMLElement)) {
        if (!reveals.has(target)) observers.forEach((o) => o.unobserve(target))
        visible.delete(target)
      }
      seen.delete(el)
      visible.delete(el)
    }
    const each = (root: Element, fn: (el: Element) => void) => {
      if (root.matches(SELECTOR)) fn(root)
      root.querySelectorAll(SELECTOR).forEach(fn)
    }

    // Details pages and refreshed content come and go while this layout stays (#scroll and the details
    // are both inside <body>), so one watcher on <body> picks up everything added or removed.
    const mutations = new MutationObserver((records) => {
      for (const m of records) {
        m.removedNodes.forEach((n) => n instanceof Element && each(n, forget))
        m.addedNodes.forEach((n) => n instanceof Element && each(n, register))
      }
    })
    mutations.observe(document.body, { childList: true, subtree: true })
    document.querySelectorAll(SELECTOR).forEach(register)

    return () => {
      mutations.disconnect()
      observers.forEach((o) => o.disconnect())
      reveals.forEach((s) => {
        clearTimeout(s.timer)
        clearTimeout(s.delayTimer)
      })
      if (listening) {
        removeEventListener('scroll', schedule)
        removeEventListener('resize', schedule)
      }
      cancelAnimationFrame(frame)
    }
  }, [])

  return null
}
