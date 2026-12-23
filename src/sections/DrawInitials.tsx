'use client'

import { useEffect, useRef } from 'react'

/**
 * Draws the Initials canvas beside it (details without a picture). The drawing code is loaded only
 * here, after the page is up, so it is not part of the details' first JavaScript.
 */
export function DrawInitials() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const canvas = ref.current?.parentElement?.querySelector<HTMLCanvasElement>('canvas[data-initials]')
    if (!canvas) return
    let alive = true
    let stop = () => {}
    import('./ProjectInitials')
      .then(({ drawInitials }) => {
        if (alive) stop = drawInitials([canvas])
      })
      .catch((err) => console.error(err)) // the initials in the tall font stay
    return () => {
      alive = false
      stop()
    }
  }, [])
  return <span ref={ref} hidden />
}
