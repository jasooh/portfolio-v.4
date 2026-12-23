'use client'

import { useEffect, useRef } from 'react'
import { isPhone, prefersReducedMotion } from '@/lib/motion'
import { subscribeScrub } from '@/lib/triggers'

type Drawing = { update: (visible: boolean) => void; stop: () => void }

/**
 * The canvas behind Contact's words. Decoration only: hidden from screen readers and the pointer.
 * On desktop with motion allowed, its drawing code (ContactTattoo) loads once the page is idle, so it
 * is not in the first JavaScript, and draws while the section is on screen. "On screen" comes from
 * Triggers through subscribeScrub (the section carries data-scrub): no observer or scroll listener here.
 */
export function ContactInk() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = canvas.current!
    const section = cv.closest('section')
    if (!section || prefersReducedMotion() || isPhone()) return
    let alive = true
    let drawing: Drawing | null = null
    let visible = false
    const unsubscribe = subscribeScrub(section, (_p, v) => {
      visible = v
      drawing?.update(v)
    })
    const load = () =>
      import('./ContactTattoo')
        .then(({ startContactTattoo }) => {
          if (!alive) return
          drawing = startContactTattoo(cv, section)
          drawing.update(visible)
        })
        .catch((err) => console.error(err)) // the section is complete without it
    // Safari has no requestIdleCallback; a short wait does the same job there.
    let idle = 0
    let timer = 0
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(load, { timeout: 2000 })
    else timer = window.setTimeout(load, 300)
    return () => {
      alive = false
      if (idle) cancelIdleCallback(idle)
      clearTimeout(timer)
      unsubscribe()
      drawing?.stop()
    }
  }, [])

  return (
    <canvas
      ref={canvas}
      data-ink
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full max-[800px]:hidden"
    />
  )
}
