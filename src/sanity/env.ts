export type SanityEnv = { projectId: string; dataset: 'development' | 'production' }

/** Reads the Sanity settings from the given environment (pass `process.env`). */
export function readEnv(source: Record<string, string | undefined>): SanityEnv {
  const projectId = source.NEXT_PUBLIC_SANITY_PROJECT_ID
  if (!projectId) {
    throw new Error('Missing NEXT_PUBLIC_SANITY_PROJECT_ID. Add it to .env.local (see .env.example).')
  }
  const dataset = source.NEXT_PUBLIC_SANITY_DATASET
  if (dataset !== 'development' && dataset !== 'production') {
    throw new Error(
      `NEXT_PUBLIC_SANITY_DATASET must be "development" or "production", but it is ${dataset ? `"${dataset}"` : 'missing'}.`,
    )
  }
  return { projectId, dataset }
}
