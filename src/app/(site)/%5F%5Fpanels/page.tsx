import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isFixtureBuild } from '@/lib/fixture'
import type { Job, Picture } from '@/lib/types'
import { Work } from '@/sections/Work'

// Test-only page for tests/e2e/work.spec.ts: the real Work section with made-up jobs.
// ?n=jobs (1 to 20, default 5), &long=1 (the first two jobs get a 70-character name without spaces),
// &bm=1 (every short name is "Black Magic II", 14 characters), &nopic=1 (the first job has no picture), &pic=wide|tall|tiny (the first job's picture shape).
// Pictures are data: addresses, so nothing leaves the computer. The folder is "%5F%5Fpanels" because a
// folder starting with an underscore is private to Next. Read per request, so a normal build is a 404.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

const SHAPES: Record<string, [number, number]> = { wide: [2100, 900], tall: [600, 2400], tiny: [1, 1] }
const LONG = 'Abcdefghij'.repeat(7)

function picture(k: number, shape?: string): Picture {
  const [w, h] = SHAPES[shape ?? ''] ?? [800, 600]
  const hue = (k * 47) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="hsl(${hue} 70% 55%)"/><circle cx="${w * 0.6}" cy="${h * 0.4}" r="${Math.min(w, h) * 0.3}" fill="hsl(${(hue + 160) % 360} 80% 45%)"/></svg>`
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, width: w, height: h, alt: `Picture for job ${k}`, hotspotX: 0.5, hotspotY: 0.5 }
}

function jobs(n: number, long: boolean, nopic: boolean, shape?: string, bm = false): Job[] {
  return Array.from({ length: n }, (_, i) => {
    const k = i + 1
    const name = long && k <= 2 ? LONG : `Company ${k}`
    const year = 2030 - i
    return {
      slug: `job-${k}`,
      company: name,
      shortName: bm ? 'Black Magic II' : long && k <= 2 ? LONG : `Co ${k}`,
      role: `Role number ${k}`,
      start: `${year}-01`,
      end: k === 1 ? null : `${year}-08`,
      summary: `Made-up job ${k}, here only to test how the panels handle this many jobs.`,
      stack: [],
      picture: k === 1 && nopic ? null : picture(k, k === 1 ? shape : undefined),
    }
  })
}

export default async function PanelsFixture({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  if (!isFixtureBuild()) notFound()
  const q = await searchParams
  const n = Math.min(20, Math.max(1, Number(q.n) || 5))
  return (
    <div id="fx" className="bg-paper">
      {/* The home page behind it is not part of this test. */}
      <style>{'#scroll{display:none}'}</style>
      <div className="h-[30vh]" />
      <Work jobs={jobs(n, q.long === '1', q.nopic === '1', q.pic, q.bm === '1')} />
      <div className="h-screen" />
    </div>
  )
}
