/** `phoneHidden` hides the link on phones (800px and narrower), where there is little room. */
export type MenuLink = { href: string; label: string; phoneHidden?: boolean }

// The menu itself ignores the pointer, so only the links catch clicks (the page shows through).
const linkClass = 'pointer-events-auto py-1.5 no-underline underline-offset-5 hover:underline'

/** The links at the top. A link for a hidden section is never passed in. */
export function Menu({ name, links }: { name: string; links: MenuLink[] }) {
  if (links.length === 0 && !name) return null
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-between gap-5 px-pad py-4.5 text-[15px] font-medium text-white mix-blend-difference">
      {name && (
        <a className={linkClass} href="#top">
          {name}
        </a>
      )}
      {links.length > 0 && (
        <nav aria-label="Main">
          <ul className="flex list-none gap-[clamp(14px,2.2vw,32px)] p-0">
            {links.map((link) => (
              <li key={link.href} className={link.phoneHidden ? 'max-[800px]:hidden' : undefined}>
                <a className={linkClass} href={link.href}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}
