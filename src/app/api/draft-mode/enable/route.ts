import { defineEnableDraftMode } from 'next-sanity/draft-mode'
import { getDraftClient } from '@/sanity/client'

// Made on each request so a missing token fails here, not when the site is built.
// The Studio's preview link carries a secret that Sanity checks with the read token,
// so only a signed-in Studio user can switch draft mode on.
export async function GET(request: Request) {
  return defineEnableDraftMode({ client: getDraftClient() }).GET(request)
}
