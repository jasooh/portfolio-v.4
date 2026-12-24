import { NextResponse } from 'next/server'
import { getSongs } from '@/lib/services'
import { onlySongFields } from '@/lib/spotify'

// Rendered per request, never prerendered at build time. Statically prerendered (ISR), Next would
// ask Spotify during `next build` and would write its own Cache-Control over ours. Per request, the
// handler reads the data cache (5 minutes, `getSongs`), and the header below lets Vercel's edge
// share one answer between every visitor.
export const dynamic = 'force-dynamic'

/**
 * The shared cache header is what keeps a script hammering this route (or many visitors during a
 * Spotify outage) from reaching Spotify. Once the data cache's copy is stale, Next tries Spotify
 * again on *every* request that finds it stale until a refresh succeeds (measured in Task 1 of
 * plan 3), not once per 5 minutes. With this header the edge answers everyone from one stored copy
 * for 5 minutes, then serves that copy for up to an hour while it asks this route again in the
 * background, so the route (and Spotify) sees about one request per 5 minutes per edge region.
 */
const CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=3600'

/** The last played songs, for the Spotify block's refresh. Public and read-only. Always 200: with
 * nothing to show the body is `{"current":null,"before":[]}`. Only the fields of Song are sent. */
export async function GET() {
  const songs = onlySongFields(await getSongs())
  return NextResponse.json(songs, { headers: { 'Cache-Control': CACHE_CONTROL } })
}
