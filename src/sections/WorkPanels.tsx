'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { isPhone, prefersReducedMotion } from '@/lib/motion'
import { openIndexAtScroll, panelLayout, panelVars, scrollTopForPanel, stageVars } from '@/lib/panels'
import { subscribeScrub } from '@/lib/triggers'

type Tattoo = { update: (p: number, visible: boolean) => void; stop: () => void }

/**
 * The work panels' behaviour, added to the markup Work renders (it builds nothing but the tattoo's
 * canvas). Scroll progress through the pinned stage picks the open panel (from Triggers, through
 * subscribeScrub: no scroll listener here); a closed panel's button scrolls the stage to it, or opens
 * it at once with reduced motion. An address like /#work-<slug> opens that panel. On desktop, with
 * motion allowed, the tattoo is loaded after the page is idle and drawn while the stage is on screen.
 */
export function WorkPanels({ slugs }: { slugs: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const fromHash = useRef<(() => void) | null>(null)
  const pathname = usePathname()
  const key = slugs.join('\n')

  useEffect(() => {
    const panels = enhance(canvas.current!, key.split('\n'))
    fromHash.current = panels.fromHash
    return () => {
      fromHash.current = null
      panels.stop()
    }
  }, [key])

  // Effects run children first, so this opens the panel an address points at (closing shared
  // details goes to /#work-<slug>) before Scroll puts focus back on that panel's link.
  useEffect(() => {
    if (pathname === '/') fromHash.current?.()
  }, [pathname])

  return <canvas ref={canvas} data-ink data-live="0" aria-hidden="true" className="work-ink hidden js:min-[801px]:block" />
}

function enhance(cv: HTMLCanvasElement, slugs: string[]) {
  const section = cv.closest<HTMLElement>('[data-work]')!
  const items = [...section.querySelectorAll<HTMLElement>('[data-job]')]
  const backs = [...section.querySelectorAll<HTMLElement>('[data-panel]')]
  const hits = items.map((li) => li.querySelector<HTMLButtonElement>('[data-hit]')!)
  const n = items.length
  const calm = prefersReducedMotion()
  let cur = Math.max(0, items.findIndex((li) => li.hasAttribute('data-on')))
  let tattoo: Tattoo | null = null
  let last = { p: 0, visible: false }
  let alive = true
  // A panel opened by its button while the smooth scroll travels to it: the panels it passes do not open.
  // The visitor taking over (wheel, touch, a scrolling key) ends it at once: scrolling then picks again.
  let heading = { k: -1, until: 0 }
  const TAKE_OVER = ['wheel', 'touchstart', 'keydown'] as const
  const SCROLL_KEYS = /^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/
  function endHeading() {
    heading = { k: -1, until: 0 }
    for (const type of TAKE_OVER) removeEventListener(type, onTakeOver)
  }
  function onTakeOver(e: Event) {
    if (e instanceof KeyboardEvent && !SCROLL_KEYS.test(e.key)) return
    endHeading()
  }

  const set = (el: HTMLElement, v: Record<string, number>) => {
    for (const [name, value] of Object.entries(v)) el.style.setProperty(name, String(value))
  }
  function pick(i: number) {
    if (i === cur || i < 0 || i >= n) return
    cur = i
    const layout = panelLayout(n, i)
    set(section, stageVars(layout))
    items.forEach((li, k) => {
      for (const el of [li, backs[k]]) {
        el.toggleAttribute('data-on', k === i)
        el.toggleAttribute('data-far', n > 6 && Math.abs(k - i) > 2)
        set(el, panelVars(layout.panels[k]))
      }
      hits[k].setAttribute('aria-expanded', String(k === i))
    })
  }

  // Panel i opens where its share of the pinned stage is; reduced motion has no tall stage, so it just opens.
  function go(i: number, smooth: boolean) {
    if (calm) return pick(i)
    const r = section.getBoundingClientRect()
    scrollTo({ top: scrollTopForPanel(i, n, r.top + scrollY, r.height, innerHeight), behavior: smooth ? 'smooth' : 'instant' })
    // Open it now, not when the scroll arrives, so aria-expanded and Tab to its link are right at once.
    endHeading()
    if (smooth) {
      heading = { k: i, until: performance.now() + 1500 }
      for (const type of TAKE_OVER) addEventListener(type, onTakeOver, { passive: true })
    }
    pick(i)
  }

  function fromHash() {
    const m = /^#work-(.+)$/.exec(location.hash)
    const k = m ? slugs.indexOf(decodeURIComponent(m[1])) : -1
    if (k >= 0) go(k, false)
  }

  const onClick = (e: MouseEvent) => {
    const k = hits.indexOf((e.target as Element).closest?.<HTMLButtonElement>('[data-hit]') as HTMLButtonElement)
    if (k >= 0) go(k, true)
  }
  // The background row lights up under the pointer (it is a separate layer, so :hover cannot reach it).
  const hot = (k: number) => backs.forEach((b, j) => b.toggleAttribute('data-hot', j === k))
  const onOver = (e: PointerEvent) => hot(hits.indexOf((e.target as Element).closest?.<HTMLButtonElement>('[data-hit]') as HTMLButtonElement))
  const onLeave = () => hot(-1)

  section.addEventListener('click', onClick)
  section.addEventListener('pointerover', onOver)
  section.addEventListener('pointerleave', onLeave)
  addEventListener('hashchange', fromHash)
  const unsubscribe = subscribeScrub(section, (p, visible) => {
    last = { p, visible }
    const k = openIndexAtScroll(p, n)
    if (heading.k >= 0 && (k === heading.k || performance.now() > heading.until)) endHeading()
    if (visible && heading.k < 0) pick(k)
    tattoo?.update(p, visible)
  })
  section.dataset.enhanced = ''

  // The tattoo is decoration: its code loads only on desktop with motion allowed, once the page is idle,
  // so it is not part of the home page's first JavaScript.
  let idle = 0
  let timer = 0
  if (!calm && !isPhone()) {
    const load = () =>
      import('./WorkTattoo')
        .then(({ startTattoo }) => {
          if (!alive) return
          tattoo = startTattoo(cv, section)
          tattoo.update(last.p, last.visible)
        })
        .catch((err) => console.error(err)) // the panels are complete without it
    // Safari has no requestIdleCallback; a short wait does the same job there.
    if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(load, { timeout: 2000 })
    else timer = window.setTimeout(load, 300)
  }

  return {
    fromHash,
    stop() {
      alive = false
      if (idle) cancelIdleCallback(idle)
      clearTimeout(timer)
      unsubscribe()
      endHeading()
      tattoo?.stop()
      section.removeEventListener('click', onClick)
      section.removeEventListener('pointerover', onOver)
      section.removeEventListener('pointerleave', onLeave)
      removeEventListener('hashchange', fromHash)
      delete section.dataset.enhanced
    },
  }
}
