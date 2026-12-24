'use client'

import { useEffect, useRef } from 'react'

/**
 * The commits chart's hover tip (mockup .tip): "Week of Oct 18: 60 contributions" above the week under
 * the pointer. Decoration for pointer users only (hidden from screen readers, who get the table). The
 * box is in the server's markup, empty and transparent; the code that fills and places it
 * (CommitsTipMove) is its own chunk, fetched when the pointer first reaches the chart, so it is not in
 * the first JavaScript. Without scripts the box simply stays empty.
 */
export function CommitsTip() {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const tip = box.current!
    const plot = tip.parentElement!
    let alive = true
    let stop: (() => void) | undefined
    // The first pointer over the chart loads the code, then hands it that pointer's target so the
    // first hover shows its tip too.
    const first = (e: PointerEvent) => {
      plot.removeEventListener('pointerover', first)
      import('./CommitsTipMove')
        .then(({ startTip }) => {
          if (alive) stop = startTip(plot, tip, e.target)
        })
        .catch((err) => console.error(err)) // the chart is complete without it
    }
    plot.addEventListener('pointerover', first)
    return () => {
      alive = false
      plot.removeEventListener('pointerover', first)
      stop?.()
    }
  }, [])

  return <div ref={box} data-tip-box aria-hidden="true" className="commit-tip" />
}
