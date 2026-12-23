'use client'

import { useEffect, useRef } from 'react'
import { glyphGrid, lilyLevels, NOISE, pick, TONES } from '@/lib/glyphs'
import { inLens } from '@/lib/lensPoint'
import { isPhone, onVisible, prefersReducedMotion, rafLoop } from '@/lib/motion'

const SWEEP = 2100 // ms for the strip to cross
const CAPS = 'ABDEHJKNRSTUVXYZ' // what the name scrambles through
const SLANT = Math.tan((11 * Math.PI) / 180)
const INK = ['#9a9fa7', '#565b63', '#7d1022'] // the lily's characters, light to heavy
const BITS = ['#868c95', '#eceef1', '#f0344f'] // the same, seen through the black strip
const LIT = ['#1a1c20', '#1a1c20', '#a00020'] // the same under the lens cursor: dark, so the inverting lens shows them bright
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const wait = (ms: number) => new Promise((f) => setTimeout(f, ms))
const esc = (c: string) => (c === '<' ? '&lt;' : c === '&' ? '&amp;' : c === '>' ? '&gt;' : c)

type Cell = { x: number; y: number; j: number; tone: number; ch: string; bit: string; at: number }

/**
 * The hero's moving parts: the lily drawn in characters, the strip entrance and the decoding phrase line.
 *
 * The one exception to "Triggers is the only code that watches the scroll" (docs/HANDOFF.md): the hero
 * predates the shared triggers and keeps its own IntersectionObserver (onVisible, to run its frame loop
 * only while on screen) and sets the name's --p from scrollY inside that loop, which runs anyway for the
 * lily. It adds no scroll listener. The home page's observer count test (tests/e2e/triggers.spec.ts)
 * counts this observer; do not copy the pattern into other sections.
 */
export function NameEnhancer({ phrases }: { phrases: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => start(canvas.current!, strip.current!, phrases), [phrases])
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full"
      />
      <div ref={strip} className="strip" aria-hidden="true">
        <div className="strip-inner">
          <canvas className="pointer-events-none absolute inset-0 size-full" />
        </div>
      </div>
    </>
  )
}

/** Runs the hero. Returns a function that stops everything and puts the real words back. */
function start(cv: HTMLCanvasElement, strip: HTMLElement, phrases: string[]): () => void {
  const hero = cv.parentElement!
  const intro = hero.querySelector<HTMLElement>('[data-intro]')!
  const inner = strip.firstElementChild as HTMLElement
  const cv2 = inner.querySelector('canvas')!
  const cx = cv.getContext('2d')!
  const cx2 = cv2.getContext('2d')!
  const calm = prefersReducedMotion()
  let seen = false
  try {
    seen = sessionStorage.getItem('hero-seen') === '1'
  } catch {
    // Storage can be blocked; then the entrance simply plays again.
  }

  // The strip shows a copy of the words, hidden from screen readers like the strip itself.
  // It is only needed when the entrance will play.
  const copy = calm || seen ? null : (intro.cloneNode(true) as HTMLElement)
  if (copy) {
    copy.removeAttribute('data-intro')
    copy.querySelector('.sr-only')?.remove()
    const h1 = copy.querySelector('h1')
    if (h1) {
      const div = document.createElement('div')
      div.className = `${h1.className} tall`
      div.dataset.name = ''
      div.append(...h1.childNodes)
      h1.replaceWith(div)
    }
    inner.append(copy)
  }

  const names = [...intro.querySelectorAll<HTMLElement>('h1 > span')].map((el) => {
    const word = [...(el.textContent ?? '')]
    return { el, word, mid: [] as number[][], mess: word.map(() => pick(CAPS)) }
  })
  let says = [...hero.querySelectorAll<HTMLElement>('[data-say]')]
  const said = says[0]?.textContent ?? ''
  // The server already shows the first phrase; decoding starts from it.
  for (const q of says) q.dataset.t = q.textContent ?? ''
  const show = (text: string) => {
    for (const q of says) {
      q.textContent = text
      q.dataset.t = text
    }
  }
  // Shows the name again once the script has taken over (see the head script in the layout).
  const reveal = () => document.documentElement.classList.remove('intro')
  // Open details make the page inert; with `tab`, a hidden tab counts too.
  const paused = (tab = false) => (tab && document.hidden) || !!hero.closest('[inert]')

  let HW = 0,
    HH = 0,
    small = false,
    font = ''
  let cells: Cell[] = []
  let lily: HTMLImageElement | null = null
  let sx = 9e9,
    live = false,
    ready = false,
    born = 0,
    swap = 0,
    alive = true
  let begin = () => {}
  const started = new Promise<void>((f) => (begin = f))

  function sizeHero() {
    HW = hero.clientWidth
    HH = hero.clientHeight
    small = isPhone()
    font = getComputedStyle(document.body).fontFamily
    const q = Math.min(2, devicePixelRatio || 1)
    for (const [c, x] of [
      [cv, cx],
      [cv2, cx2],
    ] as const) {
      c.width = HW * q
      c.height = HH * q
      x.setTransform(q, 0, 0, q, 0, 0)
      x.textAlign = 'center'
      x.textBaseline = 'middle'
    }
    hero.style.setProperty('--hw', `${HW}px`)
    cells = []
    if (!lily) return
    // Read the lily into character cells: how dark each cell is picks how heavy its character is.
    const w = small ? 9 : 12,
      g = small ? 11 : 14.5
    const S = small ? HW * 1.06 : Math.min(HW * 0.62, HH * 1.12)
    const ox = small ? HW * 0.1 : HW * 1.05 - S,
      oy = small ? -HH * 0.03 : HH * 0.47 - S / 2
    const n = Math.ceil(S / w),
      m = Math.ceil(S / g)
    const o = document.createElement('canvas')
    o.width = n
    o.height = m
    const c = o.getContext('2d', { willReadFrequently: true })!
    c.drawImage(lily, 0, 0, n, m)
    const levels = lilyLevels(c.getImageData(0, 0, n, m).data)
    const chars = glyphGrid(levels, n),
      bits = glyphGrid(levels, n)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const lv = levels[j * n + i]
        if (lv !== ' ')
          cells.push({
            x: ox + (i + 0.5) * w,
            y: oy + (j + 0.5) * g,
            j,
            tone: +lv,
            ch: chars[j][i],
            bit: bits[j][i],
            at: calm ? -9e9 : 0,
          })
      }
    // Same tone together, so the font and colour change only twice a frame.
    cells.sort((a, b) => a.tone - b.tone)
  }

  // Ahead of the strip a cell is not drawn yet; once passed it flickers in, then settles.
  // Under the lens cursor (src/lib/lensPoint.ts) the characters are bold and dark.
  function drawGlyph(t: number, p: number) {
    cx.clearRect(0, 0, HW, HH)
    const lit = inLens(cv, 'home')
    let key = -1
    for (const c of cells) {
      if (!c.at) {
        if (c.x > sx - (c.y - HH / 2) * SLANT) continue
        c.at = t
      }
      const fresh = t - c.at < 420
      if (!calm && (fresh || Math.random() < 0.0025)) c.ch = pick(fresh ? NOISE : TONES[c.tone])
      const x = c.x + ((c.j % 7) - 3) * p * 170,
        lens = lit(x, c.y),
        k = c.tone + (lens ? 3 : 0)
      if (k !== key) {
        key = k
        cx.font = `${c.tone === 2 || lens ? 800 : 600} ${small ? 10 : 14}px ${font}`
        cx.fillStyle = (lens ? LIT : INK)[c.tone]
      }
      cx.fillText(c.ch, x, c.y)
    }
  }

  // The lily seen through the strip: raw bits, lit up, nudged by the same amount as the copied name.
  function drawBits(p: number) {
    cx2.clearRect(0, 0, HW, HH)
    const w = HW * (small ? 0.34 : 0.21),
      dx = -HW * (small ? 0.006 : 0.0035),
      dy = HW * (small ? 0.03 : 0.018)
    cx2.font = `800 ${small ? 10 : 14}px ${font}`
    for (const c of cells) {
      const x = c.x + ((c.j % 7) - 3) * p * 170 + dx,
        y = c.y + dy,
        l = sx - (y - HH / 2) * SLANT
      if (x < l - 12 || x > l + w + 24) continue
      if (Math.random() < 0.012) c.bit = pick(TONES[c.tone])
      cx2.fillStyle = BITS[c.tone]
      cx2.fillText(c.bit, x, y)
    }
  }

  // Where each letter of the real name sits, so it settles the moment the strip passes it.
  function measure() {
    const b = hero.getBoundingClientRect(),
      r = document.createRange()
    for (const n of names) {
      // Measure with the real letters, then put the scramble straight back (no flash of the name).
      const shown = n.el.textContent
      n.el.textContent = n.word.join('')
      let at = 0
      n.mid = n.word.map((ch) => {
        r.setStart(n.el.firstChild!, at)
        r.setEnd(n.el.firstChild!, (at += ch.length))
        const k = r.getBoundingClientRect()
        return [(k.left + k.right) / 2 - b.left, (k.top + k.bottom) / 2 - b.top]
      })
      if (live) n.el.textContent = shown
    }
  }

  function scramble(t: number) {
    if (t - swap < 85) return
    swap = t
    const w = HW * (small ? 0.34 : 0.21)
    for (const n of names)
      n.el.textContent = n.word
        .map((ch, i) => {
          const m = n.mid[i]
          if (m && m[0] < sx - (m[1] - HH / 2) * SLANT + w * 0.6) return ch
          if (Math.random() < 0.6) n.mess[i] = pick(CAPS)
          return n.mess[i]
        })
        .join('')
  }

  function settle() {
    live = false
    delete hero.dataset.hero
    reveal()
    // The strip is done for this visit: drop its copy of the words.
    copy?.remove()
    says = says.filter((q) => intro.contains(q))
    for (const n of names) n.el.textContent = n.word.join('')
    sx = 9e9
  }

  function enter() {
    ready = true
    try {
      sessionStorage.setItem('hero-seen', '1')
    } catch {
      // See above: without storage the entrance plays on every visit.
    }
    // Behind open details (the page is inert) nobody would see it, so it settles at once.
    if (calm || seen || scrollY > innerHeight * 0.5 || paused()) {
      settle()
      if (calm) frame(performance.now())
    } else {
      live = true
      measure()
      sx = -HW * 0.5
      swap = 0
      born = performance.now()
      hero.dataset.hero = 'intro'
    }
    begin()
  }

  function frame(t: number) {
    const p = calm ? 0 : clamp(scrollY / innerHeight)
    hero.style.setProperty('--p', `${p}`)
    if (!ready) return
    if (live) {
      const k = (t - born) / SWEEP
      if (k >= 1) settle()
      else {
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
        sx = HW * (-0.5 + 1.75 * e)
        hero.style.setProperty('--sx', `${sx}px`)
        scramble(t)
        drawBits(p)
      }
    }
    drawGlyph(t, p)
  }

  // Until the strip comes, the name is scrambled (never with reduced motion or on a second visit).
  // The head script hid it (class "intro" on <html>) so the real name never flashes first.
  if (!calm && !seen) for (const n of names) n.el.textContent = n.mess.join('')
  reveal()

  // The loop runs only while the hero is on screen, the tab is showing and no details cover it.
  let stop: (() => void) | null = null,
    onScreen = false,
    resizing = 0,
    unwatch = () => {},
    unwatchInert = () => {}
  const run = () => {
    const want = alive && !calm && onScreen && !paused(true)
    if (want && !stop) stop = rafLoop(frame)
    if (!want && stop) {
      stop()
      stop = null
    }
  }
  // Re-measure only once the window has stopped changing size.
  const onResize = () => {
    clearTimeout(resizing)
    resizing = window.setTimeout(() => {
      sizeHero()
      if (live) measure()
      if (calm && ready) frame(performance.now())
    }, 150)
  }

  try {
    sizeHero()
    unwatch = onVisible(hero, (v) => {
      onScreen = v
      if (!v && live) settle()
      run()
    })
    // Details make the page behind them inert; the observer above cannot see an overlay.
    const inertWatch = new MutationObserver(run)
    inertWatch.observe(hero.closest('#scroll') ?? document.body, {
      attributes: true,
      attributeFilter: ['inert'],
    })
    unwatchInert = () => inertWatch.disconnect()
    document.addEventListener('visibilitychange', run)
    addEventListener('resize', onResize)

    const flower = fetch('/art/lily.svg')
      .then((r) => r.text())
      .then(
        (svg) =>
          new Promise<void>((ok) => {
            // The file has only a viewBox; give it a size so the browser can draw it onto a canvas.
            const url = URL.createObjectURL(
              new Blob([svg.replace('<svg ', '<svg width="960" height="960" ')], {
                type: 'image/svg+xml',
              }),
            )
            const img = new Image()
            img.onload = () => {
              URL.revokeObjectURL(url)
              lily = img
              sizeHero()
              ok()
            }
            img.onerror = () => ok()
            img.src = url
          }),
      )
      .catch(() => {})
    Promise.all([flower, document.fonts.ready])
      .then(() => alive && enter())
      .catch(recover)

    if (!calm && phrases.length > 1)
      (async () => {
        await started
        await wait(1500)
        for (let i = 1; alive; i = (i + 1) % phrases.length) {
          while (alive && (scrollY > innerHeight || paused(true))) await wait(400)
          if (alive) await decode(phrases[i])
          await wait(2600)
        }
      })().catch(recover)
  } catch (err) {
    recover(err)
  }

  // Whatever broke (now or later, in the entrance or the phrase loop), the visitor gets the real words.
  function recover(err: unknown) {
    alive = false
    run()
    settle()
    show(said)
    console.error(err)
  }

  // Swap one phrase for the next: each character flickers through noise, then settles, left to right.
  function decode(to: string) {
    const from = [...(says[0].dataset.t ?? '')],
      next = [...to],
      n = Math.max(from.length, next.length),
      t0 = performance.now()
    let last = 0
    return new Promise<void>((done) => {
      const tick = (t: number) => {
        if (!alive) return done()
        if (t - last > 38) {
          last = t
          const e = t - t0
          let h = ''
          for (let i = 0; i < n; i++) {
            const a = i * 30
            h +=
              e < a
                ? esc(from[i] ?? '')
                : e < a + 330
                  ? (next[i] ?? from[i]) === ' '
                    ? ' '
                    : `<i>${pick(NOISE)}</i>`
                  : esc(next[i] ?? '')
          }
          says.forEach((q) => (q.innerHTML = h))
          if (e >= n * 30 + 330) {
            show(to)
            return done()
          }
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  }

  return () => {
    alive = false
    run()
    unwatch()
    unwatchInert()
    clearTimeout(resizing)
    document.removeEventListener('visibilitychange', run)
    removeEventListener('resize', onResize)
    settle()
    show(said)
  }
}
