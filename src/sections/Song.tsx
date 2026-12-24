import type { Song as SongData, Songs } from '@/lib/services-types'
import { SongLive } from './SongLive'

/**
 * The last played Spotify song at the end of More (mockup .song, lines 182 to 184, 195 and 371 to
 * 373): the slanted cover, when, the title, the artist, "Open in Spotify" and the earlier songs. More
 * renders it only when showSpotify is on and there is a current song (getSongs already hides a live
 * copy older than 30 days). Rendered on the server from getSongs(); SongLive, which draws it, adds the
 * visitor's "ago" and one refresh from /api/song when the block nears the screen.
 */
export function Song({ songs }: { songs: Songs & { current: SongData } }) {
  return <SongLive initial={songs} />
}
