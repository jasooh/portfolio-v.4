import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isFixtureBuild } from '@/lib/fixture'
import { Heard } from './Heard'

// Test-only page for tests/e2e/triggers.spec.ts. It is the folder "%5F%5Ftriggers" because a folder
// starting with an underscore is private to Next and would have no address.
// Read per request (not at build time), so a normal build serves a 404 here.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

const block = 'my-[90vh] h-40 bg-black p-4 text-paper'

export default function TriggersFixture() {
  if (!isFixtureBuild()) notFound()
  return (
    <div id="fx" className="relative bg-paper px-pad pt-40">
      {/* The home page behind it is not part of this test. */}
      <style>{'#scroll{display:none}'}</style>
      <p id="first" data-reveal="up" className="h-40 bg-black p-4 text-paper">first screen</p>
      <div className="h-[120vh]" />
      <p id="fade" data-reveal="fade" className={block}>fade</p>
      <p id="up" data-reveal="up" className={block}>up</p>
      <p id="left" data-reveal="left" className={block}>left</p>
      <p id="right" data-reveal="right" className={block}>right</p>
      <p id="slant" data-reveal="slant" className={block}>slant</p>
      <p id="repeat" data-reveal="up" data-reveal-repeat className={block}>repeat</p>
      <p id="delay" data-reveal="fade" data-delay="300" className={block}>delay</p>
      <p id="late" data-reveal="fade" data-threshold="0.9" className={block}>threshold 0.9</p>
      <p id="slow" data-reveal="up" data-reveal-repeat style={{ ['--reveal-ms' as string]: 1200 }} className={block}>slow repeat</p>
      <div id="scrub" data-scrub className="my-[90vh] h-[100vh] bg-black" />
      {/* A tall track whose child sticks to the top for the extra height, like a band. */}
      <div id="track" className="stage relative h-[230vh]">
        <div id="sticky" data-scrub="sticky" className="sticky top-0 h-screen bg-black" />
      </div>
      {/* A track 2000px tall (not in vh): a slightly taller screen changes its pinned progress without moving it far enough for the observer to report it, so only the resize listener can (the resize test). */}
      <div id="pxtrack" className="stage relative h-[2000px]">
        <div id="pxsticky" data-scrub="sticky" className="sticky top-0 h-screen bg-black" />
      </div>
      {/* Quiet: no CSS variables, only subscribers hear its progress (Heard writes it into data-heard). */}
      <div id="quiet" data-scrub data-scrub-quiet className="my-[90vh] h-[100vh] bg-black" />
      <Heard target="#quiet" />
      <div className="h-[100vh]" />
    </div>
  )
}
