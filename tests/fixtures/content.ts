// Made-up content for the browser suite (CONTENT_SOURCE=fixture). Nothing here is real.
import type { PortableTextBlock } from 'sanity'
import type { Job, More, Project, SiteInfo } from '../../src/lib/types'

const picture = (alt: string) => ({
  url: 'https://cdn.sanity.io/images/fixture/development/fixture-800x600.jpg',
  width: 800,
  height: 600,
  alt,
  hotspotX: 0.5,
  hotspotY: 0.5,
})

const body = (text: string): PortableTextBlock[] => [
  {
    _type: 'block',
    _key: 'b1',
    style: 'normal',
    markDefs: [],
    children: [{ _type: 'span', _key: 's1', text, marks: [] }],
  },
]

export const jobs: Job[] = [
  {
    slug: 'acme',
    company: 'Acme Corp',
    shortName: 'Acme',
    role: 'Developer',
    start: '2023-03',
    end: null,
    summary: 'Builds things at Acme.',
    stack: ['TypeScript', 'Next.js'],
    picture: picture('Acme office'),
  },
  {
    slug: 'globex',
    company: 'Globex',
    shortName: 'Globex',
    role: 'Intern',
    start: '2021-05',
    end: '2022-08',
    summary: 'Summer work at Globex.',
    stack: ['Python'],
    picture: null,
  },
]

export const projects: Project[] = [
  {
    slug: 'first-project',
    name: 'First Project',
    shortName: 'First',
    year: 2024,
    summary: 'A small tool.',
    stack: ['React'],
    picture: picture('First project screenshot'),
    links: [{ label: 'Site', url: 'https://example.com' }],
  },
  {
    slug: 'second-project',
    name: 'Second Project',
    shortName: 'Second',
    year: 2022,
    summary: 'Another one.',
    stack: [],
    picture: null,
    links: [],
  },
]

export const site: SiteInfo = {
  name: 'Test Person',
  phrases: ['Developer', 'Maker'],
  status: 'Open to work.',
  currently: null,
  email: 'test@example.com',
  github: 'https://github.com/example',
  linkedin: 'https://linkedin.com/in/example',
  webring: null,
  hasResume: true,
  searchTitle: 'Test Person',
  searchDescription: 'A made-up portfolio for tests.',
}

export const more: More = {
  blurb: 'Things that did not fit elsewhere.',
  stats: [{ value: '3', label: 'cats' }],
  stack: [{ group: 'Web', items: ['TypeScript', 'Next.js'] }],
  showCommits: false,
  showSpotify: false,
}

export const resumeUrl = 'https://cdn.sanity.io/files/fixture/development/resume.pdf'

export const bodies: Record<string, PortableTextBlock[]> = {
  acme: body('Details about Acme.'),
  'first-project': body('Details about the first project.'),
}

// Only visible when draft is true, like an unpublished document.
export const draftJobs: Job[] = [
  {
    slug: 'draft-job',
    company: 'Draft Co',
    shortName: 'Draft',
    role: 'Tester',
    start: '2024-01',
    end: null,
    summary: 'Not published yet.',
    stack: [],
    picture: null,
  },
]
export const draftBodies: Record<string, PortableTextBlock[]> = {
  'draft-job': body('Draft details.'),
}
