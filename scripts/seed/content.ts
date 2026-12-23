import type { SeedContent, SeedFile } from '../seed'

/**
 * The current site's content (https://justin-abuyuan.xyz/, read 2026-12-23).
 * Published documents hold only text that is on the live site. Wording that
 * appears only in the mockup is not approved yet, so it goes in a draft.
 * Pictures and the resume are copies of the files on the live site.
 */
const png = (filename: string): SeedFile => ({ filename, contentType: 'image/png', path: filename })

export const seedContent: SeedContent = {
  jobs: [
    {
      slug: 'carta',
      fields: {
        company: 'Carta',
        shortName: 'Carta',
        role: 'Software Engineering Intern',
        start: '2026-01',
        end: '2026-08',
        summary:
          'Migrated a top-5 report to a Spring Boot reporting service, cutting generation time by 33%.',
      },
      draft: {
        summary:
          'Built the reporting behind cap tables and financial reports for startups, investors and law firms.',
        stack: ['Spring Boot', 'React', 'gRPC', 'Protobuf', 'Docker', 'Jenkins', 'Kubernetes'],
      },
    },
    {
      slug: 'caution-tape-robotics',
      fields: {
        company: 'Caution Tape Robotics',
        shortName: 'Caution Tape',
        role: 'Freelance',
        start: '2025-07',
        end: '2025-09',
        summary: 'Developed internal full-stack tools.',
      },
      picture: { file: png('caution-tape.png'), alt: '' },
      draft: {
        summary: 'Built internal full-stack tools for a robotics team.',
        stack: ['Next.js', 'PostgreSQL', 'Tailwind'],
      },
    },
    {
      slug: 'flynn-group',
      fields: {
        company: 'Flynn Group of Companies',
        shortName: 'Flynn',
        role: 'Software Engineering Intern',
        start: '2025-05',
        end: '2025-08',
        summary: 'Developed an internal app used by 3,000+ employees in the construction industry.',
      },
      draft: {
        summary:
          'Built software for the construction industry, including an app used by over 3,000 employees.',
        stack: ['New Relic', 'LaunchDarkly'],
      },
    },
    {
      slug: 'jitto',
      fields: {
        company: 'Jitto',
        shortName: 'Jitto',
        role: 'Full Stack Engineering Intern',
        start: '2024-07',
        end: '2025-06',
        summary: 'Built an orders history page that cut cloud costs by 13%.',
      },
      picture: { file: png('jitto-1.png'), alt: '' },
      draft: {
        summary: 'Built ordering tools for the produce industry.',
        stack: ['AWS Lambda', 'DynamoDB', 'Tailwind'],
      },
    },
    {
      slug: 'google-developer-student-clubs',
      fields: {
        company: 'Google Developer Student Clubs',
        shortName: 'GDSC',
        role: 'Technical Co-Lead',
        start: '2023-10',
        end: '2024-05',
        summary: 'Guided and led fellow computer science students.',
      },
      picture: { file: png('gdsc.png'), alt: '' },
    },
  ],
  projects: [
    {
      slug: 'intro-hub',
      fields: {
        name: 'Intro Hub',
        shortName: 'Intro Hub',
        year: 2026,
        summary:
          'A sign-up and payments site for a beginner volleyball drop-in he started attending.',
        stack: ['Next.js', 'Google Apps Script', 'Supabase', 'Vitest'],
        links: [{ label: 'Live site', url: 'https://intro-hub-eight.vercel.app/' }],
      },
      picture: { file: png('intro-hub.png'), alt: 'Intro Hub home page' },
      draft: {
        summary:
          'A sign-up and payments site for the beginner volleyball drop-in where I started playing.',
      },
    },
    {
      slug: 'react-bacteria-simulator',
      fields: {
        name: 'React Bacteria Simulator',
        shortName: 'Bacteria',
        year: 2024,
        summary:
          'Simulates bacterial growth on a resizable grid with up to 10,000+ replicating cells.',
        stack: ['React', 'TypeScript', 'Tailwind'],
        links: [
          { label: 'Live site', url: 'https://jasooh.github.io/J241---Solution/' },
          { label: 'Code', url: 'https://github.com/jasooh/J241---Solution' },
        ],
      },
      picture: {
        file: png('bacteria-simulator.png'),
        alt: 'The simulator with a colony spreading across the grid',
      },
      draft: {
        summary:
          'Simulates bacterial growth on a grid you can resize, with 10,000+ cells replicating at once.',
      },
    },
    {
      slug: 'black-magic-ii',
      fields: {
        name: 'Black Magic II: Phantom’s Causatum',
        shortName: 'Black Magic II',
        year: 2019,
        summary:
          'A Roblox fighting game built with an indie studio. It peaked at 2,000+ active players and a community of 20,000+.',
        stack: ['Lua', 'Blender', 'Roblox Studio'],
        links: [
          {
            label: 'Play on Roblox',
            url: 'https://www.roblox.com/games/969669348/NETCODE-REWORK-Black-Magic-II',
          },
        ],
      },
      picture: {
        file: {
          filename: 'black-magic-2.jpg',
          contentType: 'image/jpeg',
          path: 'black-magic-2.jpg',
        },
        alt: 'Three characters casting spells above the Black Magic logo',
      },
      draft: {
        summary:
          'A Roblox fighting game made with an indie studio. It peaked at 2,000+ active players, with a community of 20,000+.',
      },
    },
  ],
  site: {
    fields: {
      name: 'Justin Abuyuan',
      phrases: ['software engineering @ uwaterloo', 'software engineer & perpetual tinkerer'],
      status: 'available for projects',
      email: 'abuyuanjustin@gmail.com',
      github: 'https://github.com/jasooh',
      linkedin: 'https://www.linkedin.com/in/justin-abuyuan',
      webring: 'https://se-webring.xyz/',
    },
    resume: { filename: 'resume.pdf', contentType: 'application/pdf', path: 'resume.pdf' },
  },
  more: {
    fields: {
      stats: [
        { value: '100+', label: 'red bulls' },
        { value: '3', label: 'hackathons' },
        { value: '101k', label: 'osu! rank' },
        { value: 'Plat', label: 'in Valorant' },
        { value: '28.6%', label: 'headshots' },
        { value: 'FPGA', label: 'obsessed' },
      ],
      stack: [
        { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java', 'Lua'] },
        { group: 'Web', items: ['React', 'Next.js', 'HTML5', 'CSS3'] },
        { group: 'Machine learning', items: ['TensorFlow', 'PyTorch', 'OpenCV'] },
        { group: 'Infrastructure', items: ['Docker', 'AWS'] },
      ],
      showCommits: false,
      showSpotify: false,
    },
    draft: {
      blurb:
        'I study software engineering at Waterloo. I’ve built software for finance, construction, produce and robotics. Off the clock it’s fast music, Valorant, osu! and FPGAs.',
    },
  },
  openItems: [
    'Jitto: the live site says the Tailwind refactor improved "load time by 20%", which reads as slower. It was left out. Say what it really means, then add it.',
    'Every job and project text that appears only in the mockup is saved as a DRAFT (drafts.job-*, drafts.project-*, drafts.more). Approve or edit it in the Studio, then publish.',
    'The "more" blurb is a draft only. Nothing is published until you approve the words.',
    'Job pictures (Caution Tape Robotics, Jitto, GDSC) have no description for screen readers yet. The Studio will not publish them until you add one.',
    'Jitto has 3 pictures on the live site. Only the first was copied (the picture field holds one). The other two can go in the details later.',
    'Black Magic II: the short name "Black Magic II" is 14 characters and the limit is 12. Shorten it before publishing.',
    'Search title and description are empty. Write them.',
    'The mockup says "Studying at Waterloo, graduating [year]". The year is not known. The site settings hold only the phrases and status from the live site.',
    'The "Currently" line is left empty, so the site will use "Currently at" plus the current job. The mockup uses "obsessed with FPGAs" there, if you want it.',
    'GitHub commits and Spotify are switched off. Turn them on when those services are built.',
    'Live-site stats (GitHub: 786 contributions, streaks) come from GitHub and are not copied.',
    'Pictures are copies of the files on the live site. The Black Magic II one is game art. Check you are happy to keep it.',
  ],
}
