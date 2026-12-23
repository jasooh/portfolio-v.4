import type { Picture as PictureData } from '@/lib/types'

/**
 * A picture with its description for screen readers (an empty alt when it has none), cropped around its hotspot when a box crops it.
 * `bw`: black and white with a little more contrast, so any picture fits the page; it turns to colour
 * when the pointer is over the nearest `group` around it (the open work panel). Not `group-hover:`, which
 * Tailwind limits to devices that hover; like the mockup, a tap on a touch screen shows the colour too.
 */
export function Picture({
  picture,
  bw = false,
  lead = false,
  className = '',
}: {
  picture: PictureData
  bw?: boolean
  /** The first thing on screen (the details' lead picture): load it at once, not lazily. */
  lead?: boolean
  className?: string
}) {
  const tone = bw
    ? 'grayscale contrast-[1.08] transition-[filter] duration-300 [.group:hover_&]:grayscale-0 [.group:hover_&]:contrast-100 motion-reduce:transition-none'
    : ''
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Sanity serves the sized file; next/image would add a second resizer.
    <img
      src={picture.url}
      width={picture.width}
      height={picture.height}
      // No description means decoration: an empty alt, never a missing one (screen readers would read the address).
      alt={picture.alt || ''}
      loading={lead ? 'eager' : 'lazy'}
      fetchPriority={lead ? 'high' : undefined}
      decoding="async"
      className={`${tone} ${className}`.trim() || undefined}
      style={{ objectPosition: `${picture.hotspotX * 100}% ${picture.hotspotY * 100}%` }}
    />
  )
}
