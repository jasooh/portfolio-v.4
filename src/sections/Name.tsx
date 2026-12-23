import type { SiteInfo } from '@/lib/types'
import { NameEnhancer } from './NameEnhancer'

/**
 * The first screen: the name huge (first word left, the rest stepped in), the phrase line, status and
 * "currently". Everything reads without JavaScript; NameEnhancer adds the drawing, the entrance and the decoding.
 */
export function Name({
  site,
}: {
  site: Pick<SiteInfo, 'name' | 'phrases' | 'status' | 'currently'>
}) {
  if (!site.name) return null
  const [first, ...rest] = site.name.trim().split(/\s+/)
  const last = rest.join(' ')
  const phrases = site.phrases.filter((p) => p.trim())
  return (
    <section
      id="top"
      aria-labelledby="name-heading"
      className="grid-bg relative h-svh min-h-[560px] overflow-clip"
    >
      <NameEnhancer phrases={phrases} />
      <div
        data-intro
        className="absolute inset-0 flex flex-col justify-center px-pad pt-[4svh] max-[800px]:justify-end max-[800px]:pb-[86px]"
      >
        {/* The letters scramble during the entrance, so screen readers get the name from aria-label. */}
        <h1
          id="name-heading"
          data-name
          aria-label={site.name}
          className="-ml-[.02em] text-[min(19.5vw,37svh)] leading-[.86] whitespace-nowrap max-[800px]:text-[29vw]"
        >
          <span aria-hidden="true" className="name-left block h-[.86em]">
            {first}
          </span>
          {last && (
            <span
              aria-hidden="true"
              className="name-right block h-[.86em] pl-[.62em] max-[800px]:pl-[.3em]"
            >
              {last}
            </span>
          )}
        </h1>
        {phrases.length > 0 && (
          <p className="mt-[3.4svh] text-[clamp(25px,3vw,48px)] leading-[1.15] font-semibold tracking-[-.03em] max-[800px]:text-[27px] js:h-[1.15em] js:whitespace-nowrap [&_i]:not-italic [&_i]:opacity-45">
            <span className="sr-only">{phrases[0]}</span>
            <span data-say aria-hidden="true">
              {phrases[0]}
            </span>
            {/* Without JavaScript every phrase shows; with it, they take turns in [data-say]. */}
            {phrases.length > 1 && (
              <span aria-hidden="true" className="js:hidden">
                {` / ${phrases.slice(1).join(' / ')}`}
              </span>
            )}
            <span className="caret motion-reduce:animate-none" aria-hidden="true" />
          </p>
        )}
        {(site.status || site.currently) && (
          <div
            data-about
            className="mt-3.5 flex flex-wrap gap-x-11 gap-y-1 text-[clamp(16px,1.25vw,19px)] max-[800px]:block"
          >
            {site.status && <p>{site.status}</p>}
            {site.currently && <p>{site.currently}</p>}
          </div>
        )}
      </div>
    </section>
  )
}
