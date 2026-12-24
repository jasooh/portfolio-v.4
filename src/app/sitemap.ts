import type { MetadataRoute } from 'next'
import { getSitemapEntries } from '@/lib/content'
import { siteUrl } from '@/lib/seo'

// Every published address: "/", each job and each project. Not /studio, /api, the test pages (/__*)
// or /resume.pdf. Refreshed with the pages (on publish, and every six hours).
export const revalidate = 21600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  return (await getSitemapEntries()).map((e) => ({
    url: new URL(e.path, base).href,
    ...(e.updatedAt ? { lastModified: e.updatedAt } : {}),
  }))
}
