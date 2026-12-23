'use client'

import { useEffect } from 'react'
import { subscribeScrub } from '@/lib/triggers'

/** Test-only: writes the progress subscribeScrub reports for `target` into its data-heard, so the suite can read it. */
export function Heard({ target }: { target: string }) {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(target)
    if (!el) return
    return subscribeScrub(el, (p, visible) => {
      el.dataset.heard = `${p} ${visible}`
    })
  }, [target])
  return null
}
