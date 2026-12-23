import { createClient, type SanityClient } from 'next-sanity'
import { readEnv } from './env'

// Next.js only inlines NEXT_PUBLIC_ variables when they are written out like this.
const { projectId, dataset } = readEnv({
  NEXT_PUBLIC_SANITY_PROJECT_ID: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  NEXT_PUBLIC_SANITY_DATASET: process.env.NEXT_PUBLIC_SANITY_DATASET,
})

export const client = createClient({
  projectId,
  dataset,
  apiVersion: '2026-12-22',
  useCdn: true,
})

let draftClient: SanityClient | undefined

/**
 * A client that can read drafts. It needs SANITY_API_READ_TOKEN, so it is made on first use:
 * a missing token only breaks draft requests, never public pages.
 */
export function getDraftClient(): SanityClient {
  const token = process.env.SANITY_API_READ_TOKEN
  if (!token) {
    throw new Error('Missing SANITY_API_READ_TOKEN. Draft preview needs it (see .env.example).')
  }
  draftClient ??= client.withConfig({ token, useCdn: false, perspective: 'drafts' })
  return draftClient
}
