'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { useOpener } from './Scroll'

/** Opens details without moving the scroll, and remembers itself so focus can come back. */
export function OpenLink({ href, id, children }: { href: string; id: string; children: ReactNode }) {
  const { remember } = useOpener()
  return (
    <Link
      href={href}
      id={id}
      scroll={false}
      onClick={(event) => {
        // A new-tab click leaves this page alone, so it should not count as "opened from here".
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        remember(id)
      }}
    >
      {children}
    </Link>
  )
}
