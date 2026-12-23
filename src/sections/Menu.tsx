export type MenuLink = { href: string; label: string }

/** The links at the top. A link for a hidden section is never passed in. */
export function Menu({ name, links }: { name: string; links: MenuLink[] }) {
  if (links.length === 0 && !name) return null
  return (
    <header className="menu">
      {name && <a href="#top">{name}</a>}
      <nav aria-label="Main">
        <ul>
          {links.map((link) => (
            <li key={link.href} className={link.label === 'Contact' ? 'opt' : undefined}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
