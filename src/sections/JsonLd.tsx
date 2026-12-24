import { jsonLdText } from '@/lib/seo'

/**
 * Structured data for search engines, as a server-rendered <script type="application/ld+json">.
 * Adds no JavaScript to the page. Every "<" is escaped (jsonLdText), so stored text cannot end the script.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />
}
