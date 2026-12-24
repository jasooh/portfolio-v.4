import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { clip, OG_TITLE_MAX, ogTitleSize } from './seo'

// The link preview picture (opengraph-image files): 1200 × 630, black, the slanted red cut and the
// title in League Gothic. Nothing is fetched from elsewhere (no pictures, no remote fonts), so it
// cannot fail on someone else's server. If the font file cannot be read, the built-in font is used.

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'
export const OG_ALT = 'The title in tall capitals on black, beside a slanted red cut.'

const RED = '#c8102e'
const PAPER = '#ecedef'
const GREY = '#9a9fa7'
// The cut leans 11° like the rest of the site: over 630 px it moves tan(11°) × 630 ≈ 122 px.
const CUT = '944,0 1200,0 1200,630 822,630'

let font: Promise<ArrayBuffer | null> | undefined
function leagueGothic(): Promise<ArrayBuffer | null> {
  font ??= readFile(join(process.cwd(), 'src/app/og-fonts/LeagueGothic-Regular.ttf'))
    .then((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
    .catch(() => null)
  return font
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
  const data = await leagueGothic()
  const title = clip(p.title, OG_TITLE_MAX) || 'Portfolio'
  const line = clip(p.line, 44)
  const text = clip(p.text, 110)
  // 510 px between the margins, less the kicker and what sits under the title (two lines of text at most).
  const size = ogTitleSize(title, 510 - 70 - (line ? 66 : 0) - (text ? 94 : 0))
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
          fontFamily: 'League Gothic',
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
          <div style={{ display: 'flex', flexShrink: 0, fontSize: 40, letterSpacing: 2, color: RED, textTransform: 'uppercase' }}>
            {clip(p.kicker, 40)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                display: 'flex',
                fontSize: size,
                lineHeight: 0.92,
                textTransform: 'uppercase',
                wordBreak: 'break-word',
                maxHeight: size * 0.92 * 2 + 4,
                overflow: 'hidden',
              }}
            >
              {title}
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
                  textTransform: 'uppercase',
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
                  textTransform: 'lowercase',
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
      ...(data ? { fonts: [{ name: 'League Gothic', data, weight: 400 as const, style: 'normal' as const }] } : {}),
    },
  )
}
