'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { COPY_LABEL, copyText, resetAfter, shouldIntercept, type CopyState } from '@/lib/copy'

const LABELS = Object.values(COPY_LABEL)

/**
 * The email as a wide slanted black button (mockup .mail). It is a real mailto link, so without
 * JavaScript it opens the mail app (and says "Send email"). Once scripts run, a plain click, Enter or
 * Space copies the address instead and says "Copied" for 2 s; where the browser cannot copy, the
 * address is selected and the label asks for Ctrl or Cmd+C (for 6 s). Either way the link's default is stopped
 * only because one of those two happened. The same words go to a polite live region (present from the
 * start, empty at rest) so screen readers hear the result.
 *
 * Why a link and not a button: the server's markup is the no-JavaScript form, and it stays the same
 * element after hydration, so nothing is swapped (no hydration mismatch, no layout shift). Labels sit
 * on top of each other in one grid cell, sized by the longest, so the change moves nothing.
 */
export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<CopyState>('idle')
  const link = useRef<HTMLAnchorElement>(null)
  const text = useRef<HTMLElement>(null)
  const timer = useRef(0)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    // Marks the link as working (the handlers are attached), for tests; not part of the look.
    const a = link.current!
    a.dataset.enhanced = ''
    return () => {
      delete a.dataset.enhanced
      alive.current = false
      clearTimeout(timer.current)
    }
  }, [])

  const copy = async () => {
    const result = await copyText(email, navigator.clipboard)
    if (!alive.current) return
    if (result === 'select' && text.current?.firstChild) {
      // Select the address itself (its text node), so Ctrl or Cmd+C takes exactly it.
      const range = document.createRange()
      range.selectNodeContents(text.current)
      const sel = getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
    setState(result)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (alive.current) setState('idle')
    }, resetAfter(result))
  }

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!shouldIntercept(e)) return
    e.preventDefault()
    void copy()
  }
  // A link answers Enter by itself (as a click); Space would scroll the page, so it copies here.
  const onKeyDown = (e: KeyboardEvent<HTMLAnchorElement>) => {
    if (e.key !== ' ' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    if (!e.repeat) void copy()
  }

  return (
    <div data-mail-box className="mt-[34px] ml-[14px] max-[800px]:ml-2">
      <a
        href={`mailto:${email}`}
        ref={link}
        data-mail
        onClick={onClick}
        onKeyDown={onKeyDown}
        className="mail block w-fit max-w-full text-white no-underline"
      >
        <span
          data-mail-in
          className="mail-in flex flex-wrap items-center gap-x-[28px] gap-y-1 px-8 py-[18px] text-[clamp(18px,1.9vw,29px)] max-[800px]:px-5 max-[800px]:py-[15px]"
        >
          <b ref={text} data-email className="min-w-0 font-semibold select-text">
            {email}
          </b>{' '}
          {/* All the labels in one cell: the visible one, the no-JavaScript one, and the rest only to size it. */}
          <span className="grid text-[17px] lowercase underline underline-offset-[5px] [&>*]:[grid-area:1/1]">
            <span data-label className="nojs:hidden">
              {COPY_LABEL[state]}
            </span>
            <span className="js:hidden">Send email</span>
            {LABELS.map((l) => (
              <span key={l} aria-hidden="true" className="invisible">
                {l}
              </span>
            ))}
          </span>
        </span>
      </a>
      <span role="status" aria-live="polite" className="sr-only">
        {state === 'idle' ? '' : COPY_LABEL[state]}
      </span>
    </div>
  )
}
