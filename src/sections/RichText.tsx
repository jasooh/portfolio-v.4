import { PortableText, type PortableTextComponents } from '@portabletext/react'
import type { Picture as PictureData } from '@/lib/types'
import { Picture } from './Picture'

// Only the shapes this site's details can hold. Sections never import from Sanity.
type Body = { _type: string; _key?: string }[]

const safeHref = (href: unknown): string | null =>
  typeof href === 'string' && /^(https?:|mailto:)/i.test(href) ? href : null

// The reading column's look (mockup .body, lines 318 to 326). Headings here are the wide font in
// capitals, set here and not globally. Spacing between blocks comes from the column (DetailsContent).
const heading = 'wide text-balance [&+*]:mt-[0.7em]'
// A body picture fills the column's width and keeps its shape; very tall ones are held to 80% of the
// screen and very wide or tiny ones are shown whole (contain), so none ever leaves the column.
const pic = 'block h-auto max-h-[80svh] w-full object-contain'
const figure = 'mt-[1.9em]'
const caption = 'mt-2.5 max-w-[60ch] text-[15px] leading-[1.45] text-[#4a4e55]'

const components: PortableTextComponents = {
  block: {
    h3: ({ children }) => (
      <h3 className={`${heading} mt-[2.2em] text-[clamp(21px,1.7vw,25px)] leading-[1.25]`}>{children}</h3>
    ),
    h4: ({ children }) => (
      <h4 className={`${heading} mt-[2.5em] text-[19px] leading-[1.3] max-[800px]:text-[17px]`}>{children}</h4>
    ),
    normal: ({ children }) => <p className="max-w-[66ch]">{children}</p>,
  },
  // Bullets and numbers in red (the base layer brings back the browser's list markers).
  list: {
    bullet: ({ children }) => (
      <ul className="grid max-w-[66ch] gap-[0.6em] pl-[1.2em] marker:font-bold marker:text-accent">{children}</ul>
    ),
    number: ({ children }) => (
      <ol className="grid max-w-[66ch] gap-[0.6em] pl-[1.2em] marker:font-bold marker:text-accent">{children}</ol>
    ),
  },
  marks: {
    strong: ({ children }) => <strong className="font-bold">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>,
    link: ({ value, children }) => {
      const href = safeHref(value?.href)
      return href ? (
        // Dark red on paper, underlined (the mockup's link look).
        <a href={href} rel="noopener noreferrer" className="font-semibold text-[#a90f27] underline underline-offset-4">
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
        <figure className={figure}>
          <Picture picture={value.picture} className={pic} />
          {value.caption && <figcaption className={caption}>{value.caption}</figcaption>}
        </figure>
      ) : null,
    picturePair: ({
      value,
    }: {
      value: { left?: PictureData | null; right?: PictureData | null; caption?: string | null }
    }) => (
      <figure className={`${figure} grid grid-cols-2 items-start gap-3 max-[800px]:gap-2`}>
        {value.left && <Picture picture={value.left} className={pic} />}
        {value.right && <Picture picture={value.right} className={pic} />}
        {value.caption && <figcaption className={`${caption} col-span-full mt-0`}>{value.caption}</figcaption>}
      </figure>
    ),
    quote: ({ value }: { value: { text?: string } }) =>
      value.text ? (
        <blockquote className="mt-[1.8em] max-w-[30ch] text-[25px] leading-[1.35] font-semibold tracking-[-0.01em] text-balance max-[800px]:text-[21px]">
          {value.text}
        </blockquote>
      ) : null,
    code: ({ value }: { value: { code?: string; language?: string } }) =>
      value.code ? (
        // Focusable so a long line can be scrolled with the keyboard. It scrolls inside itself, so a long
        // line never widens the page.
        <pre
          tabIndex={0}
          data-language={value.language || undefined}
          className="overflow-auto bg-black px-[22px] py-5 font-mono text-[15px] leading-[1.6] text-[#eceef0] [overflow-wrap:normal]"
        >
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
