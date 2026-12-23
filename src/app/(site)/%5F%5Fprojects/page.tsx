import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isFixtureBuild } from '@/lib/fixture'
import type { Picture, Project } from '@/lib/types'
import { Projects } from '@/sections/Projects'

// Test-only page for tests/e2e/projects.spec.ts: the real Projects section with made-up projects.
// ?n=projects (1 to 12, default 3), &nopic=1 (the first has no picture), &long=1 (the first has an
// 80-character name without spaces), &nolinks=1, &nobadges=1, &noalt=1 (pictures without alt text),
// &picture=wide|tall|tiny (the first picture's shape: 21:9, 1:4, 1 px), &like=mockup (the mockup's three
// projects' words, to compare screenshots with it). Pictures are data: addresses,
// so nothing leaves the computer. The folder is "%5F%5Fprojects" because a folder starting with an
// underscore is private to Next. Read per request, so a normal build is a 404.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

const SHAPES: Record<string, [number, number]> = {
  wide: [2100, 900],
  tall: [600, 2400],
  tiny: [1, 1],
}
const LONG = 'Abcdefghij'.repeat(8)

function picture(k: number, alt: boolean, shape?: string): Picture {
  const [w, h] = SHAPES[shape ?? ''] ?? [1600, 900]
  const hue = (k * 67) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="hsl(${hue} 55% 50%)"/><circle cx="${w * 0.6}" cy="${h * 0.45}" r="${Math.min(w, h) * 0.3}" fill="hsl(${(hue + 160) % 360} 70% 40%)"/></svg>`
  return {
    url: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    width: w,
    height: h,
    alt: alt ? `Picture for project ${k}` : '',
    hotspotX: 0.5,
    hotspotY: 0.5,
  }
}

// The mockup's three projects (reference/mockup/index.html), words only.
const MOCKUP: Pick<Project, 'name' | 'year' | 'summary' | 'stack'>[] = [
  {
    name: 'Intro Hub',
    year: 2026,
    summary:
      'A sign-up and payments site for the beginner volleyball drop-in where I started playing.',
    stack: ['Next.js', 'Google Apps Script', 'Supabase', 'Vitest'],
  },
  {
    name: 'React Bacteria Simulator',
    year: 2024,
    summary:
      'Simulates bacterial growth on a grid you can resize, with 10,000+ cells replicating at once.',
    stack: ['React', 'TypeScript', 'Tailwind'],
  },
  {
    name: 'Black Magic II: Phantom’s Causatum',
    year: 2019,
    summary:
      'A Roblox fighting game made with an indie studio. It peaked at 2,000+ active players, with a community of 20,000+.',
    stack: ['Lua', 'Blender', 'Roblox Studio'],
  },
]

function projects(n: number, q: Record<string, string | undefined>): Project[] {
  return Array.from({ length: n }, (_, i) => {
    if (q.like === 'mockup') {
      const m = MOCKUP[i % 3]
      return {
        ...m,
        slug: `project-${i + 1}`,
        shortName: m.name,
        picture: q.nopic === '1' && i === 0 ? null : picture(i + 1, true),
        links: [
          { label: 'Live site', url: 'https://example.com' },
          { label: 'Code', url: 'https://example.com/code' },
        ],
      }
    }
    const k = i + 1
    const first = k === 1
    return {
      slug: `project-${k}`,
      name: first && q.long === '1' ? LONG : `Project ${k}`,
      shortName: `P${k}`,
      year: 2030 - i,
      summary: `Made-up project ${k}, here only to test how the slides handle it`,
      stack: q.nobadges === '1' ? [] : ['TypeScript', 'React', 'Canvas'].slice(0, (k % 3) + 1),
      picture:
        first && q.nopic === '1'
          ? null
          : picture(k, q.noalt !== '1', first ? q.picture : undefined),
      links: q.nolinks === '1' ? [] : [{ label: 'Site', url: `https://example.com/${k}` }],
    }
  })
}

export default async function ProjectsFixture({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  if (!isFixtureBuild()) notFound()
  const q = await searchParams
  const n = Math.min(12, Math.max(1, Number(q.n) || 3))
  return (
    <div id="fx" className="bg-paper">
      {/* The home page behind it is not part of this test. */}
      <style>{'#scroll{display:none}'}</style>
      <div className="h-[30vh]" />
      <Projects projects={projects(n, q)} />
      <div className="h-screen" />
    </div>
  )
}
