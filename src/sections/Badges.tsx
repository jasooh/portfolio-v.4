/**
 * Stack badges: small blocks leaning at the site's 11 degree slant, the words stood back up inside
 * (mockup .tags). Used by the project slides and again by details. The chip colour comes from
 * --chip (light grey; dark slides set their own). Nothing at all for an empty list, so no empty box.
 */
export function Badges({
  items,
  label = 'Built with',
  className = '',
}: {
  items: string[]
  label?: string
  className?: string
}) {
  if (items.length === 0) return null
  return (
    <ul aria-label={label} className={`flex list-none flex-wrap gap-1.5 p-0 ${className}`.trim()}>
      {items.map((item) => (
        <li
          key={item}
          className="max-w-full -skew-x-11 bg-[color:var(--chip,#d0d4d9)] px-[13px] pt-[5px] pb-[6px] text-[15.5px] leading-[1.3] font-semibold"
        >
          <span className="block skew-x-11">{item}</span>
        </li>
      ))}
    </ul>
  )
}
