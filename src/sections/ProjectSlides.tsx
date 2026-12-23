'use client'

import { useEffect, useRef } from 'react'

/**
 * The project slides' behaviour, added to the markup Projects renders. The sticking and the red
 * edge are CSS and the name bar's slide-in is a data-reveal (Triggers), so this only does two things:
 *  - keyboard: a slide that sticks can sit under the next one; when focus lands inside a covered
 *    slide, the page scrolls to that slide's own place so the focused link is on top;
 *  - draws the initials of projects without a picture. That code loads after the page is idle, so
 *    it is not part of the home page's first JavaScript.
 * No scroll listener and no observer of the scroll here (see docs/HANDOFF.md).
 */
export function ProjectSlides() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => enhance(ref.current!.closest<HTMLElement>('[data-projects]')!), [])
  return <span ref={ref} hidden />
}

function enhance(section: HTMLElement) {
  const onFocus = (e: FocusEvent) => {
    const el = e.target as HTMLElement
    const slide = el.closest<HTMLElement>('[data-project]')
    if (!slide || getComputedStyle(slide).position !== 'sticky') return
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    if (r.top >= 0 && r.bottom <= innerHeight && hit?.closest('[data-project]') === slide) return
    // A slide's own place: its list's top (the list never sticks) plus the slides before it, past its red edge.
    let top = slide.parentElement!.getBoundingClientRect().top + scrollY
    for (let s = slide.previousElementSibling; s; s = s.previousElementSibling)
      top += (s as HTMLElement).offsetHeight
    top += parseFloat(getComputedStyle(slide).paddingTop) || 0
    scrollTo({ top, behavior: 'instant' })
  }
  section.addEventListener('focusin', onFocus)

  let alive = true
  let stopDrawing = () => {}
  let idle = 0
  let timer = 0
  const canvases = [...section.querySelectorAll<HTMLCanvasElement>('canvas[data-initials]')]
  if (canvases.length > 0) {
    const load = () =>
      import('./ProjectInitials')
        .then(({ drawInitials }) => {
          if (alive) stopDrawing = drawInitials(canvases)
        })
        .catch((err) => console.error(err)) // the initials in the tall font stay
    // Safari has no requestIdleCallback; a short wait does the same job there.
    if (typeof requestIdleCallback === 'function')
      idle = requestIdleCallback(load, { timeout: 2000 })
    else timer = window.setTimeout(load, 300)
  }
  section.dataset.enhanced = ''

  return () => {
    alive = false
    if (idle) cancelIdleCallback(idle)
    clearTimeout(timer)
    stopDrawing()
    section.removeEventListener('focusin', onFocus)
    delete section.dataset.enhanced
  }
}
