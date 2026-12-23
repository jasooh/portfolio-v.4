'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { useOpener } from './Scroll'

export type Neighbour = { href: string; shortName: string }

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
// Arrow keys keep their normal meaning here.
const KEEPS_ARROWS = 'pre, code, input, textarea, select, [contenteditable=""], [contenteditable="true"]'

/**
 * The details of one job or project, shown over the scroll. It is a real page, so it also
 * works as a plain link before JavaScript loads. Arrow keys switch between neighbours,
 * Escape closes, and Tab stays inside.
 */
export function Details({
  kind,
  slug,
  title,
  previous,
  next,
  children,
}: {
  kind: 'work' | 'projects'
  slug: string
  title: string
  previous: Neighbour | null
  next: Neighbour | null
  children: ReactNode
}) {
  const router = useRouter()
  const { openedFromScroll } = useOpener()
  const root = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const homeHash = `/#${kind === 'work' ? 'work' : 'projects'}-${slug}`

  const close = () => {
    // Opened from the scroll: step back, so the history stays as it was.
    if (openedFromScroll()) router.back()
    else router.replace(homeHash)
  }

  // Focus starts on the title, for the first open and for each neighbour.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [slug])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }
      const target = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : null
      if (!target) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest(KEEPS_ARROWS)) return
      const selection = window.getSelection()
      if (selection && !selection.isCollapsed && selection.toString().trim() !== '') return
      event.preventDefault()
      router.replace(target.href, { scroll: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // `close` only reads refs and the router, which do not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previous, next, router, slug])

  // Tab wraps around inside the details.
  const trapTab = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Tab' || !root.current) return
    const items = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement as HTMLElement | null
    if (!first || !last) return
    if (event.shiftKey && (active === first || !active || !items.includes(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <section
      ref={root}
      className="grid-bg fixed inset-0 overflow-auto px-pad pt-[110px] pb-[90px] text-black"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-title"
      onKeyDown={trapTab}
    >
      <p>
        <Link
          href={homeHash}
          onClick={(event) => {
            event.preventDefault()
            close()
          }}
        >
          Close
        </Link>
      </p>
      <h2 id="details-title" ref={heading} tabIndex={-1}>
        {title}
      </h2>
      {children}
      {(previous || next) && (
        <nav aria-label="Other items" className="mt-8 flex justify-between gap-4">
          {previous && (
            <Link href={previous.href} replace scroll={false} rel="prev">
              Previous: {previous.shortName}
            </Link>
          )}
          {next && (
            <Link href={next.href} replace scroll={false} rel="next">
              Next: {next.shortName}
            </Link>
          )}
        </nav>
      )}
    </section>
  )
}
