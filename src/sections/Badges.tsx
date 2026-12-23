// small: the project badges (mockup .tags), blocks leaning at the 11 degree slant with the words stood
// back up inside; the chip colour comes from --chip (light grey; dark slides set their own).
// large: the More section's stack badges (mockup [data-stack=badges]), dark grey blocks with their ends
// cut along the slant (clip-path), larger words, smaller on phones.
const LOOK = {
  small: {
    list: 'gap-1.5',
    item: 'max-w-full -skew-x-11 bg-[color:var(--chip,#d0d4d9)] px-[13px] pt-[5px] pb-[6px] text-[15.5px] leading-[1.3] font-semibold',
    word: 'block skew-x-11',
  },
  large: {
    list: 'gap-2',
    item: 'max-w-full bg-[#25282c] px-[26px] pt-[13px] pb-[15px] text-[clamp(20px,1.9vw,32px)] leading-[1.2] font-semibold lowercase [clip-path:polygon(12px_0,100%_0,calc(100%-12px)_100%,0_100%)] max-[800px]:px-5 max-[800px]:pt-[9px] max-[800px]:pb-[11px] max-[800px]:text-[18px]',
    word: 'block',
  },
}

/**
 * Stack badges in slanted blocks. Used by the project slides and details (small) and the More
 * section's stack (large). Nothing at all for an empty list, so no empty box.
 */
export function Badges({
  items,
  label = 'Built with',
  className = '',
  size = 'small',
}: {
  items: string[]
  label?: string
  className?: string
  size?: keyof typeof LOOK
}) {
  if (items.length === 0) return null
  const look = LOOK[size]
  return (
    <ul aria-label={label} className={`flex list-none flex-wrap p-0 ${look.list} ${className}`.trim()}>
      {items.map((item) => (
        <li key={item} className={look.item}>
          <span className={look.word}>{item}</span>
        </li>
      ))}
    </ul>
  )
}
