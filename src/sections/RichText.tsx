import { PortableText, type PortableTextComponents } from '@portabletext/react'
import type { Picture as PictureData } from '@/lib/types'
import { Picture } from './Picture'

// Only the shapes this site's details can hold. Sections never import from Sanity.
type Body = { _type: string; _key?: string }[]

const safeHref = (href: unknown): string | null =>
  typeof href === 'string' && /^(https?:|mailto:)/i.test(href) ? href : null

const components: PortableTextComponents = {
  block: {
    h3: ({ children }) => <h3>{children}</h3>,
    h4: ({ children }) => <h4>{children}</h4>,
  },
  marks: {
    link: ({ value, children }) => {
      const href = safeHref(value?.href)
      return href ? (
        <a href={href} rel="noopener noreferrer">
          {children}
        </a>
      ) : (
        <>{children}</>
      )
    },
  },
  types: {
    picture: ({ value }: { value: { picture?: PictureData | null; caption?: string | null } }) =>
      value.picture ? (
        <figure>
          <Picture picture={value.picture} />
          {value.caption && <figcaption>{value.caption}</figcaption>}
        </figure>
      ) : null,
    picturePair: ({
      value,
    }: {
      value: { left?: PictureData | null; right?: PictureData | null; caption?: string | null }
    }) => (
      <figure>
        {value.left && <Picture picture={value.left} />}
        {value.right && <Picture picture={value.right} />}
        {value.caption && <figcaption>{value.caption}</figcaption>}
      </figure>
    ),
    quote: ({ value }: { value: { text?: string } }) =>
      value.text ? <blockquote>{value.text}</blockquote> : null,
    code: ({ value }: { value: { code?: string; language?: string } }) =>
      value.code ? (
        // Focusable so a long line can be scrolled with the keyboard.
        <pre tabIndex={0} data-language={value.language || undefined}>
          <code>{value.code}</code>
        </pre>
      ) : null,
  },
}

/** Renders a details body: text, headings, lists, links, pictures, quotes and code. */
export function RichText({ value }: { value: unknown[] | null }) {
  if (!value || value.length === 0) return null
  return <PortableText value={value as Body} components={components} />
}
