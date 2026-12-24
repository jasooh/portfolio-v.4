'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ago } from '@/lib/ago'
import type { Song, Songs } from '@/lib/services-types'
import { newerSongs } from '@/lib/songs'
import { subscribeReveal } from '@/lib/triggers'

// The visitor's clock as the page first hydrated: null on the server and during hydration (so the
// markup matches the server's, which has no time in it), then read once in the browser.
let firstNow: number | null = null
const clock = () => (firstNow ??= Date.now())
const noServerClock = () => null
const unchanging = () => () => {}

/** The artist with the mockup's full stop, unless the name already ends in one (or ! or ?). */
const withStop = (artist: string) => (/[.!?]$/.test(artist) ? artist : `${artist}.`)

/**
 * The Spotify block's contents (mockup .song): the cover (linking to the song), "Last played on
 * Spotify, <ago>.", the title in the wide font, the artist, "Open in Spotify", and "Before that" with
 * the earlier songs. The server renders it with the saved songs, so without scripts it is complete;
 * the line then reads "Last played on Spotify." (no time: the page is cached for hours, so only the
 * visitor's clock can say how long ago).
 *
 * In the browser it writes the "ago" words at once, and asks /api/song once for newer songs when the
 * block nears the screen. Two empty markers, revealed by the shared Triggers (subscribeReveal: no
 * observer of its own, and it works under reduced motion too), say where the block is: "near" spans
 * one screen above the block and the block itself, so even a jump straight to the block counts;
 * "here" is the block alone. A newer answer replaces the songs, but never while the block is on screen
 * (a different title can change its height and move what the visitor is reading): then it waits until
 * the block has left the screen. A failure, nothing, or an older answer leaves what is on screen.
 */
export function SongLive({ initial }: { initial: Songs & { current: Song } }) {
  const [songs, setSongs] = useState(initial)
  const firstClock = useSyncExternalStore(unchanging, clock, noServerClock)
  // Set again when a refresh is applied, so "ago" is worked out afresh then.
  const [refreshedAt, setRefreshedAt] = useState<number | null>(null)
  const now = refreshedAt ?? firstClock
  const near = useRef<HTMLDivElement>(null)
  const here = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    let asked = false
    let onScreen = false
    // An answer that came while the block was on screen.
    let waiting: { next: unknown } | null = null
    const apply = (next: unknown) => {
      setSongs((shown) => newerSongs(shown, next) ?? shown)
      setRefreshedAt(Date.now())
    }
    const stopHere = subscribeReveal(here.current!, (shown) => {
      onScreen = shown
      if (!shown && waiting) {
        apply(waiting.next)
        waiting = null
      }
    })
    const stopNear = subscribeReveal(near.current!, (shown) => {
      if (!shown || asked) return
      asked = true
      fetch('/api/song')
        .then((r) => (r.ok ? r.json() : null))
        .then((next: unknown) => {
          if (!alive) return
          if (onScreen) waiting = { next }
          else apply(next)
        })
        .catch(() => {}) // keeps what is on screen
    })
    return () => {
      alive = false
      stopNear()
      stopHere()
    }
  }, [])

  const { current, before } = songs as Songs & { current: Song }
  return (
    <div data-song className="song" data-nocover={current.cover ? undefined : ''}>
      {/* Where the block is, for the refresh (see above): revealed by Triggers, never seen. */}
      <div ref={near} data-song-near data-reveal="near" data-threshold="0" aria-hidden="true" className="song-near" />
      <div ref={here} data-song-here data-reveal="near" data-reveal-repeat data-threshold="0" aria-hidden="true" className="song-here" />
      {current.cover && (
        <a data-cover href={current.url} rel="noopener noreferrer" className="song-cover">
          {/* eslint-disable-next-line @next/next/no-img-element -- Spotify serves the 300px cover already; next/image would resize it again on every new song. */}
          <img src={current.cover} alt={`${current.title} on Spotify`} width={300} height={300} loading="lazy" decoding="async" />
        </a>
      )}
      <div data-now className="song-now">
        <p data-when className="song-when">
          Last played on Spotify
          {now !== null && (
            <>
              , <time dateTime={current.playedAt}>{ago(current.playedAt, now)}</time>
            </>
          )}
          .
        </p>
        <h3 className="wide song-title">{current.title}</h3>
        {current.artist && (
          <p data-artist className="text-[18px]">
            {withStop(current.artist)}
          </p>
        )}
        <a
          href={current.url}
          rel="noopener noreferrer"
          className="mt-[14px] inline-block py-2.5 font-bold text-[#ff6b7f] underline decoration-2 underline-offset-[5px] hover:decoration-4"
        >
          Open in Spotify
        </a>
      </div>
      {before.length > 0 && (
        <div data-before className="song-before">
          <h4 className="mb-3 text-[18px] font-medium text-[#c3c7cd]">Before that</h4>
          <ol className="m-0 list-none p-0">
            {before.map((s) => (
              <li key={`${s.url}-${s.playedAt}`} className="border-t border-[#3b3e44] py-[11px] text-[#c3c7cd]">
                <b className="block font-semibold text-[#eceef0]">{s.title}</b> {s.artist}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
