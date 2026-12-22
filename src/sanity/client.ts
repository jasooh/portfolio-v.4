import { createClient } from 'next-sanity'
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
