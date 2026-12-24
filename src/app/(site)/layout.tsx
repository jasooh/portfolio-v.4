import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { getJobs, getMore, getProjects, getSite } from '@/lib/content'
import { homeTitle, siteUrl } from '@/lib/seo'
import { getCommits, getSongs } from '@/lib/services'
import { Analytics } from '@/sections/Analytics'
import { Band } from '@/sections/Band'
import { Contact, hasContact } from '@/sections/Contact'
import { CursorGate } from '@/sections/CursorGate'
import { Menu, type MenuLink } from '@/sections/Menu'
import { hasMore, More } from '@/sections/More'
import { Name } from '@/sections/Name'
import { Projects } from '@/sections/Projects'
import { Scroll } from '@/sections/Scroll'
import { Triggers } from '@/sections/Triggers'
import { Work } from '@/sections/Work'
import { fontVariables } from '../fonts'
import './globals.css'

const HEAD_SCRIPT = `var d=document.documentElement;d.classList.add('js');try{if(!sessionStorage.getItem('hero-seen')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('intro')}catch(e){}`

// The "currently" line and future jobs change with the calendar, so rebuild every six hours.
export const revalidate = 21600

// Defaults for every page; "/", jobs and projects set their own title, description, canonical address
// and preview (pageMetadata in src/lib/seo.ts). metadataBase makes those addresses absolute.
export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite()
  const title = homeTitle(site)
  return {
    metadataBase: siteUrl(),
    title: { default: title, template: `%s | ${site.name || title}` },
    description: site.searchDescription || undefined,
  }
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [site, jobs, projects, more, commits, songs] = await Promise.all([
    getSite(),
    getJobs(),
    getProjects(),
    getMore(),
    getCommits(),
    getSongs(),
  ])
  // Blurb, stats, commits or a song (each switched on and with data) or a stack group with items; nothing at all also drops the band.
  const showMore = hasMore(more, commits, songs)

  // A section with nothing to show also loses its menu link.
  const links: MenuLink[] = [
    ...(jobs.length > 0 ? [{ href: '/#work', label: 'Work' }] : []),
    ...(projects.length > 0 ? [{ href: '/#projects', label: 'Projects' }] : []),
    ...(hasContact(site) ? [{ href: '/#contact', label: 'Contact', phoneHidden: true }] : []),
    ...(site.hasResume ? [{ href: '/resume.pdf', label: 'Resume' }] : []),
  ]

  return (
    // The head script adds classes to <html> before React hydrates; this skips only that element's check.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* .js: scripts run. .intro: the name's entrance will play, so the name starts hidden
            (see .intro in shapes.css) and never flashes the real letters before scrambling. */}
        <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      </head>
      <body>
        <Scroll details={children}>
          <Triggers />
          <Menu name={site.name} links={links} />
          {/* The name (#top), the work panels (#work), the project slides (#projects), More (#more) and Contact (#contact) fill the screen edge to edge and set their own spacing. */}
          <main className="[&>section:not(#top,#work,#projects,#more,#contact)]:px-pad [&>section:not(#top,#work,#projects,#more,#contact)]:py-16">
            <Name site={site} />
            {/* Each band shows only when the section after it does. The section keeps the id the menu links to. */}
            {jobs.length > 0 && <Band text="Work experience" direction="down" />}
            <Work jobs={jobs} />
            {projects.length > 0 && <Band text="Projects" direction="up" />}
            <Projects projects={projects} />
            {showMore && <Band text="More" direction="down" />}
            {showMore && <More more={more} commits={commits} songs={songs} github={site.github} />}
            {hasContact(site) && <Band text="Contact" direction="up" />}
            <Contact site={site} />
          </main>
        </Scroll>
        {/* The lens cursor: decided in the browser after load (mouse, motion, width), outside #scroll so open details never make it inert. */}
        <CursorGate />
        {/* Visitor counts: the production deployment only (never previews, fixture builds or /studio, which has its own layout). */}
        <Analytics />
      </body>
    </html>
  )
}
