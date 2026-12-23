type Props = {
  /** The section's name, repeated along each row. */
  text: string
  /** down: paper wiped to black (the next section is dark). up: black wiped to paper. */
  direction: 'down' | 'up'
}

const ROWS = [0, 1, 2, 3, 4]
const REPEATS = Array.from({ length: 12 }, (_, i) => i)
/** Between the red row's repeats: an en space, half an em at every width, like the outline rows' 0.5em padding. */
const GAP = '\u2002'

/**
 * The band between two sections: five slanted rows of the section's name, the middle one red,
 * sliding sideways while a wipe crosses (mockup .shift). Decorative, so hidden from screen readers;
 * the section after it is named by its own heading. Its moving form lives under `moving:` and in
 * shapes.css (.bands, .band, .band-wipe), driven by Triggers through data-scrub="sticky" on the tall
 * .stage. Without scripts, with reduced motion or in print it is one plain red line.
 * The track is 230svh tall when moving; shapes.css (.js .band, --q) assumes 2.3 screens, so change both together.
 */
export function Band({ text: raw, direction }: Props) {
  // Trimmed so spaces around the name never widen the gap between the red row's repeats.
  const text = raw.trim()
  return (
    <div
      aria-hidden="true"
      data-band={direction}
      className="stage moving:relative moving:h-[230svh]"
    >
      <div
        data-scrub="sticky"
        className="overflow-x-clip bg-black py-20 moving:sticky moving:top-0 moving:h-svh moving:overflow-clip moving:py-0"
      >
        {direction === 'down' && <div className="grid-bg absolute inset-0 hidden moving:block" />}
        <div
          className={`band-wipe absolute inset-0 hidden moving:block ${direction === 'down' ? 'bg-black' : 'grid-bg'}`}
        />
        <div className="bands grid gap-2.5 max-[800px]:gap-[7px]">
          {ROWS.map((k) =>
            k === 2 ? (
              // The red row widens with scroll speed (shapes.css), so when moving its repeats are one
              // text run: only the run's end moves, no box inside it starts somewhere new (no layout shift).
              <div key={k} className="band band-main">
                <span className="moving:hidden">{text}</span>
                <span className="hidden moving:inline">{REPEATS.map(() => text).join(GAP)}</span>
              </div>
            ) : (
              <div key={k} className="band hidden moving:block">
                {REPEATS.map((i) => (
                  <span key={i}>{text}</span>
                ))}
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  )
}
