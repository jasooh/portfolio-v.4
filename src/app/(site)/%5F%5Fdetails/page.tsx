import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isFixtureBuild } from '@/lib/fixture'
import { neighbours } from '@/lib/neighbours'
import type { Job, Picture, Project } from '@/lib/types'
import { JobDetails, neighbourLink, ProjectDetails } from '@/sections/DetailsContent'

// Test-only page for tests/e2e/sheet.spec.ts: the real details with made-up content. ?kind=work|project,
// &nopic=1 (no picture), &nobody=1 (no summary and no body), &long=1 (an 80-character name with spaces;
// neighbours with 14-character short names), &nospace=1 (a 64-character name without spaces),
// &bm=1 (the neighbours' short names are all "Black Magic II", 14 characters),
// &blocks=all (every body block: headings, lists, a link, a long word, a quote, a 120-character code
// line, a tall picture, and a pair of a wide picture and a 1 px one without alt text), &neighbours=0|1|3
// (how many other items; default 3), &noshort=1 (neighbours without a short name). Pictures are data:
// addresses, so nothing leaves the computer. The folder is "%5F%5Fdetails" because a folder starting
// with an underscore is private to Next. Read per request, so a normal build is a 404.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

function picture(k: number, [w, h]: [number, number], alt: string): Picture {
  const hue = (k * 67) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="hsl(${hue} 55% 50%)"/><circle cx="${w * 0.6}" cy="${h * 0.45}" r="${Math.min(w, h) * 0.3}" fill="hsl(${(hue + 160) % 360} 70% 40%)"/></svg>`
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, width: w, height: h, alt, hotspotX: 0.5, hotspotY: 0.5 }
}

const span = (text: string, marks: string[] = []) => ({ _type: 'span', _key: text.slice(0, 8), text, marks })
const block = (key: string, style: string, children: unknown[], extra: object = {}) => ({
  _type: 'block',
  _key: key,
  style,
  markDefs: [{ _type: 'link', _key: 'l1', href: 'https://example.com' }],
  children,
  ...extra,
})
const item = (key: string, list: 'bullet' | 'number', text: string) =>
  block(key, 'normal', [span(text)], { listItem: list, level: 1 })

const CODE = `const line = '${'x'.repeat(120 - 16)}'\nconsole.log(line)`

function allBlocks(): unknown[] {
  return [
    block('p1', 'normal', [
      span('A paragraph with '),
      span('a link', ['l1']),
      span(` and a long word: ${'Unbreakable'.repeat(9)}.`),
    ]),
    block('h3', 'h3', [span('A section heading')]),
    item('u1', 'bullet', 'The first point.'),
    item('u2', 'bullet', 'The second point.'),
    item('u3', 'bullet', 'The third point.'),
    block('h4', 'h4', [span('A smaller heading')]),
    item('o1', 'number', 'First step.'),
    item('o2', 'number', 'Second step.'),
    { _type: 'quote', _key: 'q1', text: 'A pull quote that says something.' },
    { _type: 'code', _key: 'c1', language: 'ts', code: CODE },
    { _type: 'picture', _key: 'f1', picture: picture(2, [600, 2400], 'A tall picture'), caption: 'A tall picture.' },
    {
      _type: 'picturePair',
      _key: 'f2',
      left: picture(3, [2100, 900], 'A wide picture'),
      right: picture(4, [1, 1], ''),
      caption: 'A pair.',
    },
  ]
}

const LONG = 'The Remarkably Long Name Of A Company That Keeps On Going Well Past Its End Ltd.'
const NOSPACE = 'Abcdefgh'.repeat(8)

export default async function DetailsFixture({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  if (!isFixtureBuild()) notFound()
  const q = await searchParams
  const name = q.long === '1' ? LONG : q.nospace === '1' ? NOSPACE : 'Fixture Company'
  const others = Math.max(0, Math.min(3, Number(q.neighbours ?? 3) || 0))
  const pic = q.nopic === '1' ? null : picture(1, [1600, 900], 'The lead picture')
  const summary = q.nobody === '1' ? '' : 'A short summary of the work done here'
  const body = q.nobody === '1' ? null : q.blocks === 'all' ? allBlocks() : [block('p1', 'normal', [span('The body.')])]

  // The others, in scroll order after this one: the first is "next", the last is "previous".
  const names = q.bm === '1' ? ['Black Magic II', 'Black Magic II', 'Black Magic II'] : q.long === '1' ? ['Abcdefghijklmn', 'Middle', 'Fourteen Chars'] : ['After', 'Middle', 'Before']
  const list = [
    { slug: 'self', shortName: 'Self', name },
    ...names.slice(0, others).map((shortName, k) => ({
      slug: `other-${k}`,
      shortName: q.noshort === '1' ? '' : shortName,
      name: `A Company With A Very Long Name Number ${k + 1}`,
    })),
  ]
  const around = neighbours(list, 'self')
  const href = `/__details?${new URLSearchParams(q as Record<string, string>)}`
  const toLink = (o: (typeof list)[number] | null) => (o ? neighbourLink(href, o.shortName, o.name) : null)
  const previous = toLink(around.previous)
  const next = toLink(around.next)

  if (q.kind === 'project') {
    const project: Project = {
      slug: 'fixture',
      name,
      shortName: 'Fixture',
      year: 2024,
      summary,
      stack: ['TypeScript', 'React', 'Postgres'],
      picture: pic,
      links: [{ label: 'Site', url: 'https://example.com' }],
    }
    return <ProjectDetails project={project} body={body} previous={previous} next={next} />
  }
  const job: Job = {
    slug: 'fixture',
    company: name,
    shortName: 'Fixture',
    role: 'Developer',
    start: '2023-03',
    end: null,
    summary,
    stack: ['TypeScript', 'React', 'Postgres'],
    picture: pic,
  }
  return <JobDetails job={job} body={body} previous={previous} next={next} />
}
