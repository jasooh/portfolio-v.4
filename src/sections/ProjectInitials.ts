import { cellSize, drawnLevels, seeded } from '@/lib/drawn'
import { glyphGrid } from '@/lib/glyphs'

/**
 * A project or job without a picture gets its initials drawn in the tattoo's characters (mockup drawn()):
 * heavy characters where the letters are, in white, grey and now and then red, over a faint scatter
 * of light ones. Drawn once (no animation), sized to its frame, at most 2 device pixels per CSS
 * pixel, and drawn again 150 ms after the frame changes size. Loaded lazily by ProjectSlides and
 * DrawInitials (the details); the canvases come from Initials.tsx.
 * Returns a function that stops watching the sizes.
 */
export function drawInitials(canvases: HTMLCanvasElement[]): () => void {
  let alive = true
  const drawn = new WeakMap<HTMLCanvasElement, string>()
  const timers = new Map<HTMLCanvasElement, number>()

  const draw = (cv: HTMLCanvasElement) => {
    const w = cv.clientWidth
    const h = cv.clientHeight
    if (!alive || w < 2 || h < 2) return
    const q = Math.min(2, devicePixelRatio || 1)
    const key = `${w}x${h}@${q}`
    if (drawn.get(cv) === key) return
    drawn.set(cv, key)
    paint(cv, w, h, q)
    cv.dataset.drawn = '1'
  }
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const cv = target as HTMLCanvasElement
      clearTimeout(timers.get(cv))
      timers.set(
        cv,
        window.setTimeout(() => draw(cv), 150),
      )
    }
  })

  // The letters are cut in the tall font, so wait for it (the page has already asked for it).
  const tall = tallFamily(canvases[0])
  document.fonts
    .load(`400 100px ${tall}`)
    .catch(() => [])
    .then(() => {
      if (!alive) return
      for (const cv of canvases) {
        draw(cv)
        sizes.observe(cv)
      }
    })

  return () => {
    alive = false
    sizes.disconnect()
    timers.forEach((t) => clearTimeout(t))
  }
}

/** The tall font's family list, as the initials beside the canvas use it. */
function tallFamily(cv: HTMLCanvasElement) {
  const text = cv.parentElement?.querySelector('[data-initials-text]')
  return (text && getComputedStyle(text).fontFamily) || 'sans-serif'
}

function paint(cv: HTMLCanvasElement, W: number, H: number, q: number) {
  const text = cv.dataset.initials || '?'
  const n = Number(cv.dataset.seed) || 0
  cv.width = Math.round(W * q)
  cv.height = Math.round(H * q)
  const x = cv.getContext('2d')
  if (!x) return
  x.setTransform(q, 0, 0, q, 0, 0)
  x.fillStyle = '#121315'
  x.fillRect(0, 0, W, H)

  // The letters' shape, one CSS pixel per pixel: big, leaning at the slant, filling about 83% of the width.
  const mw = Math.ceil(W)
  const mh = Math.ceil(H)
  const m = document.createElement('canvas')
  m.width = mw
  m.height = mh
  const y = m.getContext('2d', { willReadFrequently: true })
  if (!y) return
  const tall = tallFamily(cv)
  const s = H / 900 // the mockup drew on a 1600 x 900 picture
  y.font = `400 ${1000 * s}px ${tall}`
  const k = Math.min(1.15, (W * 0.83) / Math.max(1, y.measureText(text).width))
  y.setTransform(1, 0, -0.194, 1, W / 2 + 87 * s, H / 2)
  y.font = `400 ${1000 * s * k}px ${tall}`
  y.textAlign = 'center'
  y.textBaseline = 'middle'
  y.fillText(text, 0, 30 * s * k)
  const mask = y.getImageData(0, 0, mw, mh).data

  const cell = cellSize(W)
  const cols = Math.ceil(W / cell.w)
  const rows = Math.ceil(H / cell.h)
  const rand = seeded(n * 977 + text.length * 131 + 7)
  const at = (i: number, j: number) => [i * cell.w + cell.w / 2, j * cell.h + cell.h / 2]
  // A slow two-way wave decides where the scatter thickens and where letters turn white or red.
  const wave = (i: number, j: number) => {
    const [X, Y] = at(i, j)
    return (
      0.5 + 0.5 * Math.sin((X + Y * 0.194) / (95 * s) + n * 2) * Math.sin((X * 0.12 - Y) / (70 * s))
    )
  }
  const on = (i: number, j: number) => {
    const [X, Y] = at(i, j)
    return mask[((Math.min(mh - 1, Y | 0) * mw + Math.min(mw - 1, X | 0)) << 2) + 3] > 120
  }
  const levels = drawnLevels({ cols, rows, on, wave, rand })
  const grid = glyphGrid(levels, cols, rand)

  const body = getComputedStyle(cv).fontFamily || 'sans-serif'
  const heavy = `800 ${cell.h}px ${body}`
  const light = `600 ${cell.h * 0.82}px ${body}`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  for (let j = 0; j < rows; j++) {
    const row = grid[j]
    for (let i = 0; i < cols; i++) {
      const c = row[i]
      if (c === ' ') continue
      const [X, Y] = at(i, j)
      if (levels[j * cols + i] === '2') {
        const w = wave(i, j)
        x.font = heavy
        x.fillStyle = w > 0.87 ? '#c8102e' : w > 0.42 ? '#eceef0' : '#a9aeb5'
      } else {
        x.font = light
        x.fillStyle = '#4a4e56'
      }
      x.fillText(c, X, Y)
    }
  }
}
