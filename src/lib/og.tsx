import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { clip, ogTitle } from './seo'

// The link preview picture (opengraph-image files): 1200 × 630, black, the slanted red cut and the
// title in League Gothic. Nothing is fetched from elsewhere (no pictures, no remote fonts), so it
// cannot fail on someone else's server or with the network off.
//
// next/og fetches a font from Google (or an emoji picture from a CDN, which throws when it fails) for
// any letter missing from the fonts it is given. So every text is first cleaned to the letters the two
// local fonts have: League Gothic (Latin), then next/og's own Geist (more Latin, Greek, Cyrillic,
// arrows). Emoji are removed, a few arrows become words, and any other missing letter is dropped.

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'
export const OG_ALT = 'The title in tall capitals on black, beside a slanted red cut.'

const RED = '#c8102e'
const PAPER = '#ecedef'
const GREY = '#9a9fa7'
// The cut leans 11° like the rest of the site: over 630 px it moves tan(11°) × 630 ≈ 122 px.
const CUT = '944,0 1200,0 1200,630 822,630'

type Font = { data: ArrayBuffer; has: Set<number> }

const FONT_FILES = {
  'League Gothic': 'src/app/og-fonts/LeagueGothic-Regular.ttf',
  // Bundled with next/og (OFL) and traced with it, so it is there wherever the picture is drawn.
  Geist: 'node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf',
} as const
type FontName = keyof typeof FONT_FILES

const loaded = new Map<FontName, Promise<Font | null>>()
/** Reads a font once. A failed read is logged and not kept, so the next picture tries again. */
function readFont(name: FontName): Promise<Font | null> {
  let font = loaded.get(name)
  if (!font) {
    font = readFile(join(process.cwd(), FONT_FILES[name])).then(
      (b) => {
        const data = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
        return { data, has: codePoints(b) }
      },
      () => {
        console.error(`Preview picture: the ${name} font could not be read; drawing without it.`)
        loaded.delete(name)
        return null
      },
    )
    loaded.set(name, font)
  }
  return font
}

/** Every code point a TrueType font's cmap maps to a glyph (formats 4 and 12). */
export function codePoints(font: Buffer): Set<number> {
  const out = new Set<number>()
  const tables = font.readUInt16BE(4)
  let cmap = -1
  for (let i = 0; i < tables; i++) {
    if (font.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = font.readUInt32BE(20 + i * 16)
  }
  if (cmap < 0) return out
  const count = font.readUInt16BE(cmap + 2)
  for (let i = 0; i < count; i++) {
    const at = cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4)
    const format = font.readUInt16BE(at)
    if (format === 4) {
      const segs = font.readUInt16BE(at + 6) / 2
      const ends = at + 14
      const starts = ends + segs * 2 + 2
      const deltas = starts + segs * 2
      const ranges = deltas + segs * 2
      for (let s = 0; s < segs; s++) {
        const end = font.readUInt16BE(ends + s * 2)
        const start = font.readUInt16BE(starts + s * 2)
        const delta = font.readInt16BE(deltas + s * 2)
        const range = font.readUInt16BE(ranges + s * 2)
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const glyph = range
            ? font.readUInt16BE(ranges + s * 2 + range + (c - start) * 2)
            : (c + delta) & 0xffff
          if (glyph !== 0) out.add(c)
        }
      }
    } else if (format === 12) {
      const groups = font.readUInt32BE(at + 12)
      for (let g = 0; g < groups; g++) {
        const start = font.readUInt32BE(at + 16 + g * 12)
        const end = font.readUInt32BE(at + 20 + g * 12)
        for (let c = start; c <= end && c - start < 0x10000; c++) out.add(c)
      }
    }
  }
  return out
}

// Printable ASCII and Latin-1: what next/og's built-in font surely has, if no font file could be read.
const BASIC = new Set(Array.from({ length: 0xff - 0x20 + 1 }, (_, i) => i + 0x20).filter((c) => c < 0x7f || c > 0x9f))
const ARROWS: Record<string, string> = { '↑': 'up', '↓': 'down', '→': 'to', '←': 'from', '↗': 'up', '↘': 'down' }

/**
 * Text cut down to the letters the fonts can draw: emoji (with their joiners and variation selectors)
 * removed, arrows turned into words, anything else missing dropped, spaces tidied.
 */
export function cleanForFonts(text: string, has: (codePoint: number) => boolean): string {
  return text
    .replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u200d\ufe0e\ufe0f\u20e3]|[\u{1f3fb}-\u{1f3ff}]|[\u{e0020}-\u{e007f}]/gu, ' ')
    .replace(/[↑↓→←↗↘]/g, (a) => ` ${ARROWS[a]} `)
    .replace(/./gsu, (ch) => (/\s/.test(ch) || has(ch.codePointAt(0)!) ? ch : ''))
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?%])/g, '$1')
    .trim()
}

export type Preview = {
  /** Small red line at the top, e.g. "Work · Justin Abuyuan". */
  kicker: string
  /** The large title (cut to OG_TITLE_MAX characters). */
  title: string
  /** A grey line under the title, e.g. the role and dates. */
  line?: string
  /** The stored summary, shown small (cut to about two lines). */
  text?: string
}

export async function previewImage(p: Preview): Promise<ImageResponse> {
  const fonts = (
    await Promise.all((Object.keys(FONT_FILES) as FontName[]).map(async (name) => ({ name, font: await readFont(name) })))
  ).filter((f): f is { name: FontName; font: Font } => f.font !== null)
  const has = fonts.length > 0 ? (c: number) => fonts.some((f) => f.font.has.has(c)) : (c: number) => BASIC.has(c)
  // Capitals and lowercase are made here, not by CSS, so the letters checked are the letters drawn.
  const clean = (t: string | undefined, max: number, cased: (s: string) => string) =>
    clip(cleanForFonts(cased(t ?? ''), has), max)
  const upper = (t: string) => t.toUpperCase()
  const kicker = clean(p.kicker, 40, upper)
  const line = clean(p.line, 44, upper)
  const text = clean(p.text, 110, (t) => t.toLowerCase())
  // 510 px between the margins, less the kicker and what sits under the title (two lines of text at most).
  const title = ogTitle(clean(p.title, 200, upper), 510 - 70 - (line ? 66 : 0) - (text ? 94 : 0))
  const size = title.size
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: '#000',
          color: PAPER,
          fontFamily: 'League Gothic, Geist',
        }}
      >
        {/* The site's seven grid lines, faint on black. */}
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: i * 150, width: 1, background: '#1b1c1f' }} />
        ))}
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: 'absolute', left: 0, top: 0 }}>
          <polygon points={CUT} fill={RED} />
        </svg>
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 60,
            bottom: 60,
            width: 700,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', flexShrink: 0, fontSize: 40, letterSpacing: 2, color: RED }}>{kicker}</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                display: 'flex',
                fontSize: size,
                lineHeight: 0.92,
                wordBreak: 'break-word',
                maxHeight: size * 0.92 * 2 + 4,
                overflow: 'hidden',
              }}
            >
              {title.text}
            </div>
            {line && (
              <div
                style={{
                  display: 'flex',
                  marginTop: 18,
                  fontSize: 46,
                  lineHeight: 1.05,
                  maxHeight: 49,
                  overflow: 'hidden',
                  wordBreak: 'break-word',
                  color: GREY,
                }}
              >
                {line}
              </div>
            )}
            {text && (
              <div
                style={{
                  display: 'flex',
                  marginTop: 14,
                  fontSize: 34,
                  lineHeight: 1.15,
                  maxHeight: 80,
                  overflow: 'hidden',
                  wordBreak: 'break-word',
                  color: GREY,
                }}
              >
                {text}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      // Without any font file, next/og's built-in font is used (and the text was cut to Latin-1 for it).
      ...(fonts.length > 0
        ? { fonts: fonts.map((f) => ({ name: f.name, data: f.font.data, weight: 400 as const, style: 'normal' as const })) }
        : {}),
    },
  )
}
