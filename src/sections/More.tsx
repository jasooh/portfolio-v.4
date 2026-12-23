import type { More as MoreData } from '@/lib/types'

/** Weekly commits and Spotify arrive in plan 3, so only Justin's own words show for now. */
export function More({ more }: { more: MoreData }) {
  if (!more.blurb && more.stats.length === 0 && more.stack.length === 0) return null
  return (
    <section id="more" aria-labelledby="more-heading">
      <h2 id="more-heading">More</h2>
      {more.blurb && <p>{more.blurb}</p>}
      {more.stats.length > 0 && (
        <dl>
          {more.stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {more.stack.map((group) => (
        <div key={group.group}>
          <h3 className="tall">{group.group}</h3>
          <ul>
            {group.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
