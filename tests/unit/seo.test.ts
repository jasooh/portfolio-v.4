import { describe, expect, it } from 'vitest'
import {
  clip,
  DESCRIPTION_MAX,
  fullTitle,
  homeDescription,
  homeTitle,
  jobTitle,
  jsonLdText,
  LIVE_URL,
  newestRole,
  OG_TITLE_MAX,
  ogTitleLines,
  ogTitleSize,
  pageDescription,
  pageMetadata,
  personJsonLd,
  projectTitle,
  siteUrl,
  TITLE_MAX,
} from '@/lib/seo'

describe('siteUrl', () => {
  it('uses NEXT_PUBLIC_SITE_URL, without a path or trailing slash', () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'https://example.org/' }).href).toBe('https://example.org/')
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'https://example.org/some/path' }).origin).toBe('https://example.org')
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3100' }).origin).toBe('http://localhost:3100')
  })

  it('adds https:// to a bare domain', () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'example.org' }).origin).toBe('https://example.org')
  })

  it('never throws: a missing or broken value falls back', () => {
    expect(siteUrl({}).origin).toBe('http://localhost:3000')
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: '   ' }).origin).toBe('http://localhost:3000')
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'http://' }).origin).toBe('http://localhost:3000')
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'ftp://example.org' }).origin).toBe('http://localhost:3000')
  })

  it('assumes the live address on the production deployment and the deployment address on previews', () => {
    expect(siteUrl({ VERCEL_ENV: 'production', VERCEL_URL: 'x.vercel.app' }).origin).toBe(LIVE_URL)
    expect(siteUrl({ VERCEL_ENV: 'preview', VERCEL_URL: 'x-git-dev.vercel.app' }).origin).toBe(
      'https://x-git-dev.vercel.app',
    )
    expect(LIVE_URL).toBe('https://justin-abuyuan.xyz')
  })
})

describe('clip', () => {
  it('keeps short text as it is, with normal capitals, tidying spaces', () => {
    expect(clip('  Builds things at  Acme. ', 160)).toBe('Builds things at Acme.')
  })

  it('cuts long text at a word boundary and adds an ellipsis, within the limit', () => {
    const text = 'Worked on the Payments Team building Reliable Systems for many customers across Canada'
    const out = clip(text, 40)
    expect(out.length).toBeLessThanOrEqual(40)
    expect(out.endsWith('…')).toBe(true)
    expect(text.startsWith(out.slice(0, -1))).toBe(true)
    expect(out).toBe('Worked on the Payments Team building…')
  })

  it('drops a trailing comma or dash before the ellipsis', () => {
    expect(clip('One two three, four five six seven', 16)).toBe('One two three…')
    expect(clip('Alpha beta — gamma delta epsilon', 13)).toBe('Alpha beta…')
  })

  it('cuts one very long word in the middle rather than running over', () => {
    const out = clip('A'.repeat(300), 50)
    expect(out.length).toBe(50)
    expect(out.endsWith('…')).toBe(true)
  })

  it('gives an empty string for nothing', () => {
    expect(clip(null, 10)).toBe('')
    expect(clip(undefined, 10)).toBe('')
    expect(clip('   ', 10)).toBe('')
  })
})

describe('titles and descriptions', () => {
  const site = { name: 'Test Person', searchTitle: 'Test Person, developer', searchDescription: 'A portfolio.' }

  it('home uses the search title and description, then the name, never empty', () => {
    expect(homeTitle(site)).toBe('Test Person, developer')
    expect(homeTitle({ ...site, searchTitle: '' })).toBe('Test Person')
    expect(homeTitle({ name: '', searchTitle: '' })).toBe('Portfolio')
    expect(homeDescription(site)).toBe('A portfolio.')
    expect(homeDescription({ ...site, searchDescription: '' })).toBe('The portfolio of Test Person.')
    expect(homeDescription({ name: '', searchDescription: '' })).toBe('A portfolio.')
  })

  it('a job is company and role; a project is name and year', () => {
    expect(jobTitle({ company: 'Acme Corp', role: 'Developer' })).toBe('Acme Corp: Developer')
    expect(jobTitle({ company: 'Acme Corp', role: '' })).toBe('Acme Corp')
    expect(jobTitle({ company: '', role: 'Developer' })).toBe('Developer')
    expect(jobTitle({ company: '', role: '' })).toBe('Work')
    expect(projectTitle({ name: 'First Project', year: 2024 })).toBe('First Project (2024)')
    expect(projectTitle({ name: 'First Project', year: 0 })).toBe('First Project')
    expect(projectTitle({ name: '', year: 2024 })).toBe('Project (2024)')
  })

  it('the full title adds the site name and stays within the limit, keeping the site name whole', () => {
    expect(fullTitle('Acme Corp: Developer', 'Test Person')).toBe('Acme Corp: Developer | Test Person')
    expect(fullTitle('Test Person', 'Test Person')).toBe('Test Person')
    expect(fullTitle('Acme Corp: Developer', '')).toBe('Acme Corp: Developer')
    const long = fullTitle('A Company With An Extremely Long Name Indeed: Senior Staff Platform Engineer', 'Test Person')
    expect(long.length).toBeLessThanOrEqual(TITLE_MAX)
    expect(long.endsWith(' | Test Person')).toBe(true)
    expect(long).toContain('…')
  })

  it('a description is the summary, trimmed to a sensible length, or the fallback', () => {
    expect(pageDescription('Builds things at Acme.', 'Fallback.')).toBe('Builds things at Acme.')
    expect(pageDescription('', 'Fallback.')).toBe('Fallback.')
    expect(pageDescription(null, '')).toBe('A portfolio.')
    const long = pageDescription('word '.repeat(80), 'x')
    expect(long.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
    const summary120 = 'S'.repeat(10) + ' ' + 'x'.repeat(109)
    expect(summary120).toHaveLength(120)
    expect(pageDescription(summary120, 'x')).toBe(summary120)
  })
})

describe('pageMetadata', () => {
  it('gives the same title, description and canonical to search, Open Graph and the large Twitter card', () => {
    const m = pageMetadata({ title: 'Acme Corp: Developer | Test Person', description: 'Builds.', path: '/work/acme', siteName: 'Test Person' })
    expect(m.title).toEqual({ absolute: 'Acme Corp: Developer | Test Person' })
    expect(m.description).toBe('Builds.')
    expect(m.alternates).toEqual({ canonical: '/work/acme' })
    expect(m.openGraph).toMatchObject({
      title: 'Acme Corp: Developer | Test Person',
      description: 'Builds.',
      url: '/work/acme',
      siteName: 'Test Person',
      type: 'website',
    })
    expect(m.twitter).toMatchObject({ card: 'summary_large_image', title: 'Acme Corp: Developer | Test Person', description: 'Builds.' })
  })
})

describe('person JSON-LD', () => {
  const site = {
    name: 'Test Person',
    email: 'test@example.com',
    github: 'https://github.com/example',
    linkedin: 'https://linkedin.com/in/example',
  }
  const jobs = [
    { role: 'Intern', start: '2021-05', end: '2022-08' },
    { role: 'Developer', start: '2023-03', end: null },
  ]

  it('takes the job title from the newest role', () => {
    expect(newestRole(jobs)).toBe('Developer')
    expect(newestRole([])).toBeNull()
    expect(newestRole([{ role: '', start: '2023-03', end: null }])).toBeNull()
  })

  it('has name, jobTitle, url and sameAs, and never the email', () => {
    const data = personJsonLd({ site, jobs, url: 'https://justin-abuyuan.xyz/' })
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Test Person',
      jobTitle: 'Developer',
      url: 'https://justin-abuyuan.xyz/',
      sameAs: ['https://github.com/example', 'https://linkedin.com/in/example'],
    })
    expect(JSON.stringify(data)).not.toContain('example.com"')
    expect(JSON.stringify(data)).not.toContain('@example')
  })

  it('leaves out what is not set', () => {
    const data = personJsonLd({ site: { ...site, github: null, linkedin: null }, jobs: [], url: 'https://x.org/' })
    expect(data).not.toHaveProperty('sameAs')
    expect(data).not.toHaveProperty('jobTitle')
    expect(personJsonLd({ site: { ...site, github: null }, jobs, url: 'https://x.org/' }).sameAs).toEqual([
      'https://linkedin.com/in/example',
    ])
  })

  it('serialises so that no < survives, and the text still parses back to the same data', () => {
    const data = { name: 'Bad </script><script>alert(1)</script> <!-- x' }
    const text = jsonLdText(data)
    expect(text).not.toContain('<')
    expect(text).toContain('\\u003c/script>')
    expect(JSON.parse(text)).toEqual(data)
  })
})

describe('ogTitleSize', () => {
  it('shrinks as the title grows, within fixed bounds', () => {
    const sizes = [4, 12, 24, 40, 60, 200].map((n) => ogTitleSize('M'.repeat(n)))
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1])
    expect(Math.max(...sizes)).toBeLessThanOrEqual(220)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(72)
  })

  it('keeps the title within two lines and within the height left for it', () => {
    for (const title of ['Acme', 'First Project', 'Globex International Holdings', 'M'.repeat(OG_TITLE_MAX)]) {
      for (const room of [180, 284, 400]) {
        const size = ogTitleSize(title, room)
        expect(ogTitleLines(title, size)).toBeLessThanOrEqual(2)
        if (size > 72) expect(ogTitleLines(title, size) * 0.92 * size).toBeLessThanOrEqual(room)
      }
    }
    expect(ogTitleLines('M'.repeat(OG_TITLE_MAX), 72)).toBeLessThanOrEqual(2)
  })
})
