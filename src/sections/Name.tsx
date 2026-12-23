import type { SiteInfo } from '@/lib/types'

export function Name({ site }: { site: Pick<SiteInfo, 'name' | 'phrases' | 'status' | 'currently'> }) {
  if (!site.name) return null
  return (
    <section id="top" aria-labelledby="name-heading">
      <h1 id="name-heading">{site.name}</h1>
      {site.phrases.length > 0 && <p>{site.phrases.join(' / ')}</p>}
      {site.status && <p>{site.status}</p>}
      {site.currently && <p>{site.currently}</p>}
    </section>
  )
}
