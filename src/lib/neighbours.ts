/** The items before and after `slug`, in scroll order, wrapping around at the ends. */
export function neighbours<T extends { slug: string }>(
  items: T[],
  slug: string,
): { previous: T | null; next: T | null } {
  const index = items.findIndex((item) => item.slug === slug)
  if (index === -1 || items.length < 2) return { previous: null, next: null }
  return {
    previous: items[(index - 1 + items.length) % items.length],
    next: items[(index + 1) % items.length],
  }
}
