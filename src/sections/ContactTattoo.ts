import { pick, TONES } from '@/lib/glyphs'
import { cover, loadDrawing } from '@/lib/ink'
import { inLens } from '@/lib/lensPoint'
import { isPhone, rafLoop } from '@/lib/motion'

// The drawing behind Contact: the lower left of the tattoo's line drawing (the part the work tattoo
// leaves out), in the mockup's "fine" grey characters at the top right of the section, characters
// changing now and then. Loaded lazily by ContactInk (desktop, motion allowed); mockup lines 591 to 597.

const CELL_W = 6.4
const CELL_H = 7.6
const SIZE = 8.6
const GREY = ['#a9aeb5', '#8f949c', '#747a83'] // light to heavy
const LIT = '#1a1c20' // under the lens cursor: dark, so the inverting lens shows it bright

type Mark = { x: number; y: number; tone: number; ch: string }

/**
 * Draws on `cv` while the section is on screen (ContactInk passes Triggers' visibility to `update`),
 * the tab shows, no details cover the page (`inert`) and the screen is not a phone's. `data-live` on
 * the canvas says whether the loop runs.
 */
export function startContactTattoo(cv: HTMLCanvasElement, section: HTMLElement) {
  const cx = cv.getContext('2d')!
  let W = 0,
    H = 0,
    font = '',
    onScreen = false,
    alive = true,
    resizing = 0
  let marks: Mark[] = []
  let lines: HTMLImageElement | null = null
  let stopLoop: (() => void) | null = null

  function size() {
    W = cv.clientWidth
    H = cv.clientHeight
    const q = Math.min(2, devicePixelRatio || 1)
    cv.width = W * q
    cv.height = H * q
    cx.setTransform(q, 0, 0, q, 0, 0)
    font = getComputedStyle(document.body).fontFamily
    marks = []
    if (!lines || !W || !H) return
    // One and a half screens tall, hanging from above the section's top right, as in the mockup.
    const vh = innerHeight
    const ih = vh * 1.5,
      iw = (ih * 402) / 480,
      ox = W * 0.96 + vh * 0.68 - iw,
      oy = -vh * 0.64
    const n = Math.ceil(iw / CELL_W),
      m = Math.ceil(ih / CELL_H)
    const L = cover(lines, iw, ih, CELL_W, CELL_H)
    for (let j = Math.ceil(m * 0.46); j < m; j++)
      for (let i = 0; i < n * 0.51; i++) {
        const v = L[j * n + i]
        if (v < 0.13) continue
        // How much ink the cell has picks a light, middle or heavy character.
        const tone = v > 0.62 ? 2 : v > 0.34 ? 1 : 0
        marks.push({ x: ox + (i + 0.5) * CELL_W, y: oy + (j + 0.5) * CELL_H, tone, ch: pick(TONES[tone]) })
      }
    // Same tone together, so the font and colour change only three times a frame.
    marks.sort((a, b) => a.tone - b.tone)
  }

  function draw() {
    cx.clearRect(0, 0, W, H)
    cx.textAlign = 'center'
    cx.textBaseline = 'middle'
    // Under the lens cursor (src/lib/lensPoint.ts) the characters are bold and dark.
    const lit = inLens(cv, 'end')
    let key = -1
    for (const c of marks) {
      if (c.x < -9 || c.x > W + 9 || c.y < -9 || c.y > H + 9) continue
      if (Math.random() < 0.002) c.ch = pick(TONES[c.tone])
      const lens = lit(c.x, c.y),
        k = lens ? 3 : c.tone
      if (k !== key) {
        key = k
        cx.font = `${c.tone === 2 || lens ? 800 : 600} ${SIZE}px ${font}`
        cx.fillStyle = lens ? LIT : GREY[c.tone]
      }
      cx.fillText(c.ch, c.x, c.y)
    }
  }

  const paused = () => document.hidden || !!section.closest('[inert]') || isPhone()
  function run() {
    const want = alive && onScreen && marks.length > 0 && !paused()
    if (want && !stopLoop) stopLoop = rafLoop(draw)
    if (!want && stopLoop) {
      stopLoop()
      stopLoop = null
    }
    cv.dataset.live = stopLoop ? '1' : '0'
  }

  // Details make the page behind them inert; an observer of the screen cannot see that.
  const inert = new MutationObserver(run)
  inert.observe(section.closest('#scroll') ?? document.body, {
    attributes: true,
    attributeFilter: ['inert'],
  })
  const phone = matchMedia('(max-width:800px)')
  phone.addEventListener('change', run)
  document.addEventListener('visibilitychange', run)
  const onResize = () => {
    clearTimeout(resizing)
    resizing = window.setTimeout(() => {
      size()
      run()
    }, 150)
  }
  addEventListener('resize', onResize)

  Promise.all([loadDrawing('/art/tattoo-line.svg'), document.fonts.ready])
    .then(([l]) => {
      if (!alive) return
      lines = l
      size()
      run()
    })
    .catch((err) => console.error(err)) // decoration only: the section is complete without it

  return {
    update(visible: boolean) {
      onScreen = visible
      run()
    },
    stop() {
      alive = false
      run()
      inert.disconnect()
      phone.removeEventListener('change', run)
      document.removeEventListener('visibilitychange', run)
      removeEventListener('resize', onResize)
      clearTimeout(resizing)
    },
  }
}
