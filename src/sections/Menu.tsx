export type MenuLink = { href: string; label: string }

/** The links at the top. A link for a hidden section is never passed in. */
export function Menu({ links }: { links: MenuLink[] }) {
  if (links.length === 0) return null
  return (
    <header>
      <nav aria-label="Main">
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
