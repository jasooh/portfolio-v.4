'use client'

import { usePathname } from 'next/navigation'
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'

type Opener = {
  remember: (id: string) => void
  openedFromScroll: () => boolean
  /** The id of the link that opened the details (null for a shared address), so the sheet can grow out of it. */
  openedBy: () => string | null
  /** The address before this one (for the details: "/" means opened from the scroll, another details page means a neighbour). */
  cameFrom: () => string
}
const OpenerContext = createContext<Opener | null>(null)

/** Which link opened the details, and whether they were opened from the scroll. */
export function useOpener(): Opener {
  const value = useContext(OpenerContext)
  if (!value) throw new Error('useOpener must be used inside <Scroll>.')
  return value
}

/**
 * Wraps the scroll, and the details shown beside it (so both share what opened them). While details are open (any address other than "/") the scroll is
 * `inert`, so Tab, clicks and screen readers cannot reach it. When details close, focus goes
 * back to the link that opened them (or to the item's link, for a shared address).
 */
export function Scroll({ children, details }: { children: ReactNode; details: ReactNode }) {
  const pathname = usePathname()
  const openedFrom = useRef<string | null>(null)
  const previous = useRef(pathname)
  const opener = useMemo<Opener>(
    () => ({
      remember: (id) => {
        openedFrom.current = id
      },
      openedFromScroll: () => openedFrom.current !== null,
      openedBy: () => openedFrom.current,
      // Read while the new page renders, before the effect below moves it on.
      cameFrom: () => previous.current,
    }),
    [],
  )

  useEffect(() => {
    if (previous.current !== '/' && pathname === '/') {
      const id = openedFrom.current ?? (window.location.hash ? `open-${window.location.hash.slice(1)}` : null)
      if (id) document.getElementById(id)?.focus({ preventScroll: true })
      openedFrom.current = null
    }
    previous.current = pathname
  }, [pathname])

  return (
    <OpenerContext.Provider value={opener}>
      <div id="scroll" inert={pathname !== '/'}>
        {children}
      </div>
      {details}
    </OpenerContext.Provider>
  )
}
