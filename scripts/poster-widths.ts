// Prints the WIDTHS table of src/lib/poster.ts from the League Gothic file next/font serves, measured
// in Chromium as the poster's CSS shows it (wdth 100). Run after `npm run build` if the font changes:
//   node --import=tsx/esm scripts/poster-widths.ts [build folder, default .next]
// (PW_CHROMIUM_PATH picks an installed Chromium, as for the browser tests.)
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const dist = process.argv[2] ?? '.next'
const css = readdirSync(join(dist, 'static/chunks'))
  .filter((f) => f.endsWith('.css'))
  .map((f) => readFileSync(join(dist, 'static/chunks', f), 'utf8'))
  .join('')
// The face for basic Latin (its unicode-range starts with U+??).
const face = /@font-face\{font-family:League Gothic;[^}]*?url\(\.\.\/media\/([^)]+)\)[^}]*unicode-range:U\+\?\?/.exec(css)
if (!face) throw new Error(`no League Gothic face in ${dist}; build first`)
const font = readFileSync(join(dist, 'static/media', face[1])).toString('base64')
const chars = [...' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`{|}~‘’“”–—…€£×°']

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined })
const page = await browser.newPage()
const ems = await page.evaluate(
  async ({ font, chars }) => {
    const f = new FontFace('LG', `url(data:font/woff2;base64,${font})`, { stretch: '100%' })
    document.fonts.add(await f.load())
    const cx = document.createElement('canvas').getContext('2d')!
    cx.font = '1000px LG'
    return chars.map((c) => Math.round(cx.measureText(c).width) / 1000)
  },
  { font, chars },
)
await browser.close()
const key = (c: string) => (/^[A-Za-z_$]$/.test(c) ? c : `'${c.replace(/[\\']/g, '\\$&')}'`)
const pairs = chars.map((c, i) => `${key(c)}: ${ems[i]}`)
for (let i = 0; i < pairs.length; i += 9) console.log(`  ${pairs.slice(i, i + 9).join(', ')},`)
