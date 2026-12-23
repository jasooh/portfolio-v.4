'use client'

import { lazy, Suspense, useSyncExternalStore } from 'react'
import { isPhone, prefersReducedMotion } from '@/lib/motion'

// The lens's code is its own chunk, asked for only when the gate below opens: never on touch
// screens, with reduced motion or on phone-sized windows. React's lazy (a dynamic import) rather
// than next/dynamic: the same separate chunk, without next/dynamic's loader in the first JavaScript.
const Cursor = lazy(() => import('./Cursor'))

const FINE = '(pointer: fine) and (hover: hover)'
// The queries behind the three conditions, watched so the lens comes and goes with them.
const WATCH = [FINE, '(prefers-reduced-motion: reduce)', '(max-width:800px)']

function subscribe(change: () => void) {
  const queries = WATCH.map((q) => matchMedia(q))
  for (const q of queries) q.addEventListener('change', change)
  return () => {
    for (const q of queries) q.removeEventListener('change', change)
  }
}
// The lens is drawn with backdrop-filter; where a browser has none it would be invisible while the
// system cursor is hidden, so there the lens is never loaded (shapes.css has the same @supports).
const LENS_DRAWS = '(backdrop-filter: invert(1)) or (-webkit-backdrop-filter: invert(1))'
const wanted = () =>
  matchMedia(FINE).matches && !prefersReducedMotion() && !isPhone() && CSS.supports(LENS_DRAWS)
// The server cannot know the visitor's mouse: no lens in the server's HTML, so nothing to mismatch,
// and the chunk is never asked for while the page hydrates.
const never = () => false

/** Loads the lens cursor on computers with a mouse, motion allowed, wider than a phone, in a browser with backdrop-filter. */
export function CursorGate() {
  const on = useSyncExternalStore(subscribe, wanted, never)
  return on ? (
    <Suspense fallback={null}>
      <Cursor />
    </Suspense>
  ) : null
}
