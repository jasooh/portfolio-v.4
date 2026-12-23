import { initialsOf } from '@/lib/glyphs'

/**
 * Stands in for a missing picture (a project slide, or a job's or project's details): the initials in
 * the tall font, and a canvas named for screen readers on which ProjectInitials.ts draws them in the
 * tattoo's characters once its code has loaded. Without scripts, or until then, the tall initials show.
 * The parent is the frame: positioned, clipped, dark, and a size container (cqh sizes the letters).
 */
export function Initials({ name, seed = 0 }: { name: string; seed?: number }) {
  const text = initialsOf(name)
  return (
    <>
      <span aria-hidden="true" data-initials-text className="initials tall">
        {text}
      </span>
      <canvas
        role="img"
        aria-label={name}
        data-initials={text}
        data-seed={seed}
        className="absolute inset-0 h-full w-full"
      />
    </>
  )
}
