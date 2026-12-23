import { pick, TONES } from '@/lib/glyphs'
import { isPhone, rafLoop } from '@/lib/motion'

// The tattoo over the work panels, in the mockup's "fine" characters and its "outside" placement:
// light lines over the dark closed panels, nothing over the open paper panel. Loaded lazily by
// WorkPanels (desktop, motion allowed); mockup lines 586 to 612.

const CELL_W = 6.4
const CELL_H = 7.6
const SIZE = 8.6
const LINE = ['#464a52', '#5a5f68', '#747a84'] // the line drawing, light to heavy
const RED = ['#5a1c27', '#7c2332', '#a12b40'] // the lilies, light to heavy

type Mark = { x: number; y: number; red: boolean; tone: number; ch: string }

/** How much of each character cell (w by g, on a picture iw by ih) the drawing's ink covers, 0 to 1. */
function cover(img: HTMLImageElement, iw: number, ih: number, w: number, g: number): Float32Array {
  const n = Math.ceil(iw / w),
    m = Math.ceil(ih / g),
    X = 5
  const o = document.createElement('canvas')
  o.width = n * X
  o.height = m * X
  const c = o.getContext('2d', { willReadFrequently: true })!
  c.drawImage(img, 0, 0, (iw / w) * X, (ih / g) * X)
  const D = c.getImageData(0, 0, n * X, m * X).data
  const out = new Float32Array(n * m)
  for (let y = 0; y < m * X; y++)
    for (let x = 0; x < n * X; x++) out[((y / X) | 0) * n + ((x / X) | 0)] += D[(y * n * X + x) * 4 + 3] / 255 / X / X
  return out
}

/** Loads one of the drawings; the files have only a viewBox, so it gets a size a canvas can draw. */
async function load(url: string): Promise<HTMLImageElement> {
  const svg = await (await fetch(url)).text()
  const src = URL.createObjectURL(
    new Blob([svg.replace('<svg ', '<svg width="1206" height="1440" ')], { type: 'image/svg+xml' }),
  )
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(src)
  }
}

/**
 * Draws the tattoo on `cv` while the stage is on screen (WorkPanels passes Triggers' progress and
 * visibility to `update`), the tab shows, no details cover the page (`inert`) and the screen is not a
 * phone's. `data-live` on the canvas says whether the loop runs.
 */
export function startTattoo(cv: HTMLCanvasElement, section: HTMLElement) {
  const cx = cv.getContext('2d')!
  let SW = 0,
    SH = 0,
    font = '',
    p = 0,
    onScreen = false,
    alive = true,
    resizing = 0
  let marks: Mark[] = []
  let lines: HTMLImageElement | null = null,
    reds: HTMLImageElement | null = null
  let stopLoop: (() => void) | null = null

  function size() {
    SW = cv.clientWidth
    SH = cv.clientHeight
    const q = Math.min(2, devicePixelRatio || 1)
    cv.width = SW * q
    cv.height = SH * q
    cx.setTransform(q, 0, 0, q, 0, 0)
    font = getComputedStyle(document.body).fontFamily
    marks = []
    if (!lines || !reds || !SW || !SH) return
    // The drawing sits at the right, a little above the stage, as in the mockup.
    const iw = SH * 1.26,
      ih = (iw * 480) / 402,
      ox = SW + SH * 0.02 - iw,
      oy = -SH * 0.09
    const n = Math.ceil(iw / CELL_W),
      m = Math.ceil(ih / CELL_H)
    const L = cover(lines, iw, ih, CELL_W, CELL_H),
      R = cover(reds, iw, ih, CELL_W, CELL_H)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        // Nothing in the lower left of the drawing (a decision kept from the mockup).
        if (i / n < 0.51 && j / m > 0.46) continue
        const a = L[j * n + i],
          b = R[j * n + i],
          red = b > 0.42
        if (!red && (b > 0.12 || a < 0.13)) continue
        // How much ink the cell has picks a light, middle or heavy character.
        const v = red ? b : a
        const tone = v > (red ? 0.93 : 0.62) ? 2 : v > (red ? 0.7 : 0.34) ? 1 : 0
        marks.push({ x: ox + (i + 0.5) * CELL_W, y: oy + (j + 0.5) * CELL_H, red, tone, ch: pick(TONES[tone]) })
      }
    // Same colour together, so the font and colour change only a few times a frame.
    marks.sort((a, b) => Number(a.red) - Number(b.red) || a.tone - b.tone)
  }

  function draw() {
    cx.clearRect(0, 0, SW, SH)
    cx.textAlign = 'center'
    cx.textBaseline = 'middle'
    const dy = -p * SH * 0.05
    // Leave the open paper panel clean: test each character against its slanted edges. The open
    // panel's button covers exactly its visible part; the panel itself carries the slant.
    const on = section.querySelector<HTMLElement>('[data-job][data-on]')
    const hit = on?.querySelector<HTMLElement>('[data-hit]')
    let inOpen = (_x: number, _y: number) => false
    if (on && hit) {
      const q = hit.getBoundingClientRect(),
        o = cv.getBoundingClientRect(),
        mx = new DOMMatrix(getComputedStyle(on).transform),
        T = Math.abs(mx.c),
        U = Math.abs(mx.b),
        e = 5
      inOpen = (x, y) => {
        x -= q.left - o.left
        y -= q.top - o.top
        const a = x - (q.height - y) * T,
          b = y - (q.width - x) * U
        return a > -e && a < q.width - q.height * T + e && b > -e && b < q.height - q.width * U + e
      }
    }
    let key = ''
    for (const c of marks) {
      const Y = c.y + dy
      if (Y < -9 || Y > SH + 9 || c.x > SW + 9 || inOpen(c.x, Y)) continue
      if (Math.random() < 0.002) c.ch = pick(TONES[c.tone])
      const k = `${c.red ? 'r' : 'l'}${c.tone}`
      if (k !== key) {
        key = k
        cx.font = `${c.tone === 2 ? 800 : 600} ${SIZE}px ${font}`
        cx.fillStyle = (c.red ? RED : LINE)[c.tone]
      }
      cx.fillText(c.ch, c.x, Y)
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
  inert.observe(section.closest('#scroll') ?? document.body, { attributes: true, attributeFilter: ['inert'] })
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

  Promise.all([load('/art/tattoo-line.svg'), load('/art/tattoo-lilies.svg'), document.fonts.ready])
    .then(([l, r]) => {
      if (!alive) return
      lines = l
      reds = r
      size()
      run()
    })
    .catch((err) => console.error(err)) // decoration only: the panels stay plain

  return {
    update(progress: number, visible: boolean) {
      p = progress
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
