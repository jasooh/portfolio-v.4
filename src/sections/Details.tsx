'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { cutDirection, fitAll, fitEm, fromVars, howOpened, nextState, type SheetState } from '@/lib/sheet'
import { useOpener } from './Scroll'

export type Neighbour = { href: string; shortName: string }

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
// Arrow keys keep their normal meaning here.
const KEEPS_ARROWS = 'pre, code, input, textarea, select, [contenteditable=""], [contenteditable="true"]'
// If an animation's end is missed, the sheet moves on anyway after this long (the longest animation is 650 ms).
const HARD_STOP = 700

// A neighbour move that has not arrived after this long is taken as failed, so Escape works as usual again.
const PENDING_MOVE = 3000
// An Escape pressed while a neighbour move was on its way, for the sheet that arrives (it replaces this one).
let closeAfterMove: { path: string; at: number } | null = null

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The title lives in the page's left column (DetailsTitle), but Details owns it: its words, its id, its ref and focus.
const TitleContext = createContext<string | null>(null)
const HeadingContext = createContext<RefObject<HTMLHeadingElement | null> | null>(null)

/**
 * The details of one job or project, shown over the scroll. It is a real page, so it also
 * works as a plain link before JavaScript loads. Arrow keys switch between neighbours,
 * Escape closes, and Tab stays inside.
 *
 * The look (mockup .sheet, "column" head): a red slash, then paper, grows out of the panel or slide
 * that opened it, and shrinks back into it, faster, on close. data-state (opening, open, closing; see
 * src/lib/sheet.ts) drives CSS animations in shapes.css; their end, or HARD_STOP, moves it on.
 * Reduced motion: no animation at all. Opened by a shared address or Back there is nothing to grow
 * out of: it is simply there. Moving to a neighbour plays one red slash across instead.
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
  const pathname = usePathname()
  const { openedFromScroll, openedBy, cameFrom } = useOpener()
  const root = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const homeHash = `/#${kind === 'work' ? 'work' : 'projects'}-${slug}`

  // How it came on screen, read once while it first renders (the address before is still known then).
  const [arrival] = useState(() => ({ how: howOpened(cameFrom(), pathname), from: cameFrom() }))
  const [state, dispatch] = useReducer(nextState, arrival.how, (how): SheetState =>
    how === 'grow' && !reducedMotion() ? nextState('closed', 'open') : 'open',
  )

  const close = () => {
    // Opened from the scroll: step back, so the history stays as it was.
    if (openedFromScroll()) router.back()
    else router.replace(homeHash)
  }
  const movingTo = useRef<{ path: string; at: number } | null>(null)
  const closeNow = useRef(close)
  useLayoutEffect(() => {
    closeNow.current = close
  })

  // Close with the transition: shrink back into the link that opened it (where focus returns), or for a
  // shared address into this item's place if it is on screen; then leave (close above).
  const shut = () => {
    // A neighbour move is on its way: this sheet is about to be replaced, so the sheet that arrives closes.
    if (movingTo.current && Date.now() - movingTo.current.at < PENDING_MOVE) {
      closeAfterMove = { path: movingTo.current.path, at: Date.now() }
      return
    }
    const id = openedBy() ?? `open-${kind}-${slug}`
    setOutline(root.current, outlineOf(document.getElementById(id), true))
    dispatch('close')
    if (reducedMotion()) dispatch('closed')
  }

  // Grow out of the link that opened it (read before the first paint).
  useLayoutEffect(() => {
    if (arrival.how === 'grow') {
      const id = openedBy()
      setOutline(root.current, outlineOf(id ? document.getElementById(id) : null, false))
    }
    // Only for the first paint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The page behind does not scroll while the details are open. A layout effect, so the class is gone
  // before the scroll page lands on its hash after a close (and whenever this leaves, even mid-transition).
  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add('sheet-open')
    return () => html.classList.remove('sheet-open')
  }, [])

  // Each state that waits for an animation ends after HARD_STOP at the latest; "closed" leaves.
  useEffect(() => {
    if (state === 'closed') {
      closeNow.current()
      return
    }
    const event = state === 'opening' ? 'opened' : state === 'closing' ? 'closed' : null
    if (!event) return
    const timer = window.setTimeout(() => dispatch(event), HARD_STOP)
    return () => window.clearTimeout(timer)
  }, [state])

  // Moved here from a neighbour: one red slash crosses. Also when the same sheet only changes its slug.
  const shownSlug = useRef(slug)
  useEffect(() => {
    if (arrival.how === 'move') playCut(cutDirection(arrival.from, previous, next))
    // Only once, when it arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (shownSlug.current === slug) return
    playCut(cutDirection(`/${kind}/${shownSlug.current}`, previous, next))
    shownSlug.current = slug
  }, [slug, kind, previous, next])

  // Focus starts on the title, for the first open and for each neighbour. On the first open, not if the
  // visitor already moved it into the sheet: the server's sheet takes Tab before scripts have run, and
  // taking focus back from the control they reached (seen on a slow CI runner) loses their place.
  const focusedSlug = useRef<string | null>(null)
  useEffect(() => {
    // Already done for this item (development runs effects twice).
    if (focusedSlug.current === slug) return
    const first = focusedSlug.current === null
    focusedSlug.current = slug
    const active = document.activeElement
    if (first && active && active !== document.body && root.current?.contains(active)) return
    heading.current?.focus({ preventScroll: true })
  }, [slug])

  // A layout effect, so the keys work from the commit that shows the sheet. A passive effect runs only after
  // paint: a key pressed in between (easy on a slow machine, right after a neighbour move) found no listener,
  // or the replaced sheet's, and was lost.
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'Escape') {
        event.preventDefault()
        shut()
        return
      }
      const target = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : null
      if (!target) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest(KEEPS_ARROWS)) return
      const selection = window.getSelection()
      if (selection && !selection.isCollapsed && selection.toString().trim() !== '') return
      event.preventDefault()
      movingTo.current = { path: new URL(target.href, location.href).pathname, at: Date.now() }
      router.replace(target.href, { scroll: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // `shut` only reads refs, props and the router, which do not change for this slug.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previous, next, router, slug])

  // Escape was pressed while the move to this item was on its way: close now. (Also when the same sheet
  // only changes its slug.) A layout effect, so it happens in the commit that shows this item.
  useLayoutEffect(() => {
    movingTo.current = null
    const pending = closeAfterMove
    if (!pending || pending.path !== pathname || Date.now() - pending.at > PENDING_MOVE) return
    closeAfterMove = null
    shut()
    // Only when the item changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, pathname])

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
      className="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-title"
      data-details
      data-state={state === 'closed' ? 'closing' : state}
      onKeyDown={trapTab}
      onAnimationEnd={(event) => {
        // The paper's grow or shrink is the last to end.
        if (!(event.target as HTMLElement).hasAttribute('data-paper')) return
        dispatch(state === 'opening' ? 'opened' : 'closed')
      }}
    >
      <div aria-hidden="true" className="sheet-red" />
      {/* Close comes first in the Tab order (as in plan 1); it is placed at the top right or in the phone bar by CSS. */}
      <p className="contents">
        <Link
          href={homeHash}
          className="sheet-btn sheet-shut"
          onClick={(event) => {
            event.preventDefault()
            shut()
          }}
        >
          <span>
            Close
            <svg viewBox="0 0 16 16" aria-hidden="true" className="sheet-x">
              <path d="M2 2l12 12M14 2L2 14" />
            </svg>
          </span>
        </Link>
      </p>
      <div data-paper className="sheet-paper">
        <div data-sheet-page className="sheet-page">
          <TitleContext.Provider value={title}>
            <HeadingContext.Provider value={heading}>
              <div data-cols className="sheet-cols">
                {children}
              </div>
            </HeadingContext.Provider>
          </TitleContext.Provider>
        </div>
      </div>
      {(previous || next) && (
        <nav aria-label="Other items" className="contents">
          {previous && (
            <Link href={previous.href} replace scroll={false} rel="prev" className="sheet-btn sheet-nb sheet-prev">
              <span>
                <span className="sr-only">Previous: </span>
                <b className="wide">{previous.shortName}</b>
              </span>
            </Link>
          )}
          {next && (
            <Link href={next.href} replace scroll={false} rel="next" className="sheet-btn sheet-nb sheet-next">
              <span>
                <span className="sr-only">Next: </span>
                <b className="wide">{next.shortName}</b>
              </span>
            </Link>
          )}
        </nav>
      )}
    </section>
  )
}

/**
 * The name in a black bar at the top of the left column. Rendered by the page's markup where the
 * name belongs, but it is Details' title (id, focus). Its size comes from its longest word (fitEm).
 */
export function DetailsTitle() {
  const title = useContext(TitleContext)
  const heading = useContext(HeadingContext)
  if (title === null) return null
  return (
    <h2
      id="details-title"
      ref={heading}
      tabIndex={-1}
      className="sheet-title wide"
      style={{ '--fit-em': fitEm(title), '--fit-all': fitAll(title) } as CSSProperties}
    >
      <span className="sheet-sk">
        <span data-bar className="sheet-bar">
          {title}
        </span>
      </span>
    </h2>
  )
}

const SLANT = Math.tan((11 * Math.PI) / 180)

/**
 * The outline the sheet grows from or shrinks into: the opening link's work panel (its visible part,
 * leaning at the slant) or project picture. On close (`closing`), only if that item is on screen and,
 * for a job, its panel is the open one; otherwise null, and the sheet grows or shrinks around the middle.
 */
function outlineOf(link: Element | null, closing: boolean) {
  if (!link) return null
  const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
  const frame = link.closest('[data-project]')?.querySelector('[data-frame]')
  if (frame) {
    const r = frame.getBoundingClientRect()
    return closing && !onScreen(r) ? null : fromVars(r, 0)
  }
  const job = link.closest<HTMLElement>('[data-job]')
  if (!job || (closing && !job.hasAttribute('data-on'))) return null
  const words = job.querySelector('[data-full]')?.getBoundingClientRect()
  const panels = document.documentElement.classList.contains('js') && matchMedia('(min-width: 801px)').matches
  if (!panels) {
    // Phones (and the plain list): a band across the screen around the open job's words.
    if (!words || !onScreen(words)) return null
    return fromVars({ left: 0, top: words.top - 16, width: innerWidth, height: words.height + 32 }, 0)
  }
  // Wide screens: the panel leans at 11 degrees and is cut to its width by clip-path
  // (inset(0 calc(100% - <width>px) 0 0)); its box's left edge is its foot's left corner.
  const box = job.getBoundingClientRect()
  const cut = /calc\(100% - ([\d.]+)px\)/.exec(getComputedStyle(job).clipPath)
  const width = cut ? Number(cut[1]) : (words?.width ?? 0) + 120
  const lean = box.height * SLANT
  return fromVars({ left: box.left, top: box.top, width: width + lean, height: box.height }, lean)
}

function setOutline(el: HTMLElement | null, vars: Record<string, string> | null) {
  if (!el) return
  for (const name of ['--fx', '--fy', '--fw', '--fh', '--fk']) el.style.removeProperty(name)
  if (vars) for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value)
}

// One slash at a time: it runs to the end, and a move while it crosses does not start another.
let cutting = false

/**
 * The red slash that crosses the screen when moving to a neighbour (mockup .cut). Decoration only,
 * outside React so it survives the sheet being replaced by the neighbour's. Gone at its animation's
 * end or after HARD_STOP. Never with reduced motion.
 */
function playCut(direction: 1 | -1) {
  if (cutting || reducedMotion()) return
  cutting = true
  const el = document.createElement('div')
  el.className = 'sheet-cut'
  el.setAttribute('aria-hidden', 'true')
  el.style.setProperty('--dir', String(direction))
  const done = () => {
    window.clearTimeout(timer)
    el.remove()
    cutting = false
  }
  const timer = window.setTimeout(done, HARD_STOP)
  el.addEventListener('animationend', done, { once: true })
  document.body.append(el)
}
