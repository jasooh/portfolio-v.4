/**
 * The tattoo drawings' shared helpers, for the canvases that draw them in characters (the work tattoo,
 * the contact drawing). Browser only, and imported only by code that is itself loaded lazily, so none
 * of it is in the page's first JavaScript.
 */

/** How much of each character cell (w by g, on a picture iw by ih) the drawing's ink covers, 0 to 1. */
export function cover(img: HTMLImageElement, iw: number, ih: number, w: number, g: number): Float32Array {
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
export async function loadDrawing(url: string): Promise<HTMLImageElement> {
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
