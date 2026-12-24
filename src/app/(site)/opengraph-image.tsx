import { getSite } from '@/lib/content'
import { OG_ALT, OG_CONTENT_TYPE, OG_SIZE, previewImage } from '@/lib/og'
import { homeDescription } from '@/lib/seo'

// The home page's link preview (and the default for any site page without its own): the name.
// It sits in (site), next to the home page, not in app/: a picture file in app/ is inherited, and the
// home page's own openGraph metadata (pageMetadata) replaces inherited Open Graph data, picture included.
// A file in the page's own segment is added after that page's metadata, so it stays.
export const alt = OG_ALT
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const revalidate = 21600

export default async function Image() {
  const site = await getSite()
  return previewImage({ kicker: 'Portfolio', title: site.name, text: homeDescription(site) })
}
