import type { Metadata } from 'next'
import { getJobs, getSite } from '@/lib/content'
import { homeDescription, homeTitle, pageMetadata, personJsonLd, siteUrl } from '@/lib/seo'
import { JsonLd } from '@/sections/JsonLd'

// The scroll itself lives in the layout; "/" adds its search data and the Person structured data.
export const revalidate = 21600

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite()
  return pageMetadata({ title: homeTitle(site), description: homeDescription(site), path: '/', siteName: site.name })
}

export default async function Home() {
  const [site, jobs] = await Promise.all([getSite(), getJobs()])
  return <JsonLd data={personJsonLd({ site, jobs, url: new URL('/', siteUrl()).href })} />
}
