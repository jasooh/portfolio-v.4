import type { Picture as PictureData } from '@/lib/types'

/** A picture with its description for screen readers. Plan 2 decides the sizes and styling. */
export function Picture({ picture }: { picture: PictureData }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={picture.url}
      width={picture.width}
      height={picture.height}
      alt={picture.alt}
      loading="lazy"
      decoding="async"
    />
  )
}
