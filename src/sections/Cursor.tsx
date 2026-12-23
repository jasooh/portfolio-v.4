'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { lensShapeAt, sectionKeyOf, systemCursorAt, type LensKey, type LensShape } from '@/lib/lens'
import { lensPoint } from '@/lib/lensPoint'

/**
 * The lens cursor (mockup lines 240 to 258 and 573 to 585): a blob that follows the mouse, inverts
 * what is under it and changes shape by section (src/lib/lens.ts). Loaded only by CursorGate. It
 * sits outside #scroll, so open details (which make #scroll inert) do not hide it; it is never
 * focusable and lets every click through (pointer-events: none in shapes.css).
 */
export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => follow(ref.current!), [])
  return (
    <div ref={ref} aria-hidden="true" data-at="home" className="cur">
      <div className="cur-blob" style={shapeStyle(lensShapeAt('home'))} />
    </div>
  )
}

// The blob is a 100px box (shapes.css) scaled and skewed into each shape, so changing shape never
// lays anything out; the corner radius is divided by the scale so it ends up the mockup's px.
function shapeStyle(s: LensShape): CSSProperties {
  return {
    transform: `skewX(${s.skew}deg) scale(${s.w / 100}, ${s.h / 100})`,
    borderRadius: `${(s.r * 100) / s.w}px / ${(s.r * 100) / s.h}px`,
  }
}

// Frames between looks at what is under a still pointer: the page can scroll under it, and the
// lens watches the pointer only (no scroll listener).
const STILL_CHECK = 8

/** Starts following the mouse. Returns a function that stops and gives the system cursor back. */
function follow(el: HTMLElement): () => void {
  const blob = el.firstElementChild as HTMLElement
  const html = document.documentElement
  let x = 0,
    y = 0,
    moved = false,
    shown = false,
    held = false,
    still = 0,
    raf = 0,
    at: LensKey = 'home'

  function hide() {
    cancelAnimationFrame(raf)
    raf = 0
    shown = false
    lensPoint.on = false
    el.removeAttribute('data-in')
    el.removeAttribute('data-down')
    delete html.dataset.cursor
  }

  // One frame: what is under the pointer (at most once a frame), then the position.
  function frame() {
    raf = 0
    if (moved || ++still >= STILL_CHECK) {
      still = 0
      const under = document.elementFromPoint(x, y)
      // Form fields keep their I-beam; a drag that selects text shows the system cursor too.
      if (systemCursorAt(under) || (held && getSelection()?.isCollapsed === false)) return hide()
      const key = sectionKeyOf(under)
      if (key !== at) {
        at = key
        el.dataset.at = key
        Object.assign(blob.style, shapeStyle(lensShapeAt(key)))
      }
      lensPoint.at = key
    }
    if (moved) {
      moved = false
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`
      lensPoint.x = x
      lensPoint.y = y
    }
    // The system cursor hides only now, when the lens is in place to take over.
    if (!shown) {
      shown = true
      el.dataset.in = ''
      html.dataset.cursor = 'lens'
      lensPoint.on = true
    }
    raf = requestAnimationFrame(frame)
  }

  // The only pointermove listener: it stores the position, the frame does the rest.
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return hide()
    x = e.clientX
    y = e.clientY
    held = e.buttons !== 0
    moved = true
    if (!raf) raf = requestAnimationFrame(frame)
  }
  const onPress = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    held = e.type === 'pointerdown'
    el.toggleAttribute('data-down', held && shown)
  }
  const onOut = (e: MouseEvent) => {
    if (!e.relatedTarget) hide()
  }
  const onVisibility = () => {
    if (document.hidden) hide()
  }

  const passive = { passive: true }
  addEventListener('pointermove', onMove, passive)
  addEventListener('pointerdown', onPress, passive)
  addEventListener('pointerup', onPress, passive)
  html.addEventListener('pointerleave', hide)
  document.addEventListener('mouseout', onOut)
  addEventListener('blur', hide)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    hide()
    removeEventListener('pointermove', onMove)
    removeEventListener('pointerdown', onPress)
    removeEventListener('pointerup', onPress)
    html.removeEventListener('pointerleave', hide)
    document.removeEventListener('mouseout', onOut)
    removeEventListener('blur', hide)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
