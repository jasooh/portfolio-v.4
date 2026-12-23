type Props = {
  /** The section's name, repeated along each row. */
  text: string
  /** down: paper wiped to black (the next section is dark). up: black wiped to paper. */
  direction: 'down' | 'up'
}

const ROWS = [0, 1, 2, 3, 4]
const REPEATS = Array.from({ length: 12 }, (_, i) => i)

/**
 * The band between two sections: five slanted rows of the section's name, the middle one red,
 * sliding sideways while a wipe crosses (mockup .shift). Decorative, so hidden from screen readers;
 * the section after it is named by its own heading. Its moving form lives under `moving:` and in
 * shapes.css (.bands, .band, .band-wipe), driven by Triggers through data-scrub="sticky" on the tall
 * .stage. Without scripts, with reduced motion or in print it is one plain red line.
 */
export function Band({ text, direction }: Props) {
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
          {ROWS.map((k) => (
            <div key={k} className={k === 2 ? 'band band-main' : 'band hidden moving:block'}>
              {REPEATS.map((i) => (
                <span key={i} className={i ? 'hidden moving:inline' : undefined}>
                  {text}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
