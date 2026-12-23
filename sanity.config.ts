import { visionTool } from '@sanity/vision'
import { defineConfig } from 'sanity'
import { defineLocations, presentationTool } from 'sanity/presentation'
import { structureTool } from 'sanity/structure'
import { readEnv } from './src/sanity/env'
import { schemaTypes } from './src/sanity/schema'
import { singletonActions, structure, withoutSingletons } from './src/sanity/structure'

// Next.js only inlines NEXT_PUBLIC_ variables when they are written out like this.
const { projectId, dataset } = readEnv({
  NEXT_PUBLIC_SANITY_PROJECT_ID: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  NEXT_PUBLIC_SANITY_DATASET: process.env.NEXT_PUBLIC_SANITY_DATASET,
})

// Where a job or project shows up on the site, so the Studio can open it in the preview.
const locationFor = (type: 'job' | 'project', titleField: string, base: string) =>
  defineLocations({
    select: { title: titleField, slug: 'slug.current' },
    resolve: (doc) => ({
      locations: doc?.slug
        ? [{ title: String(doc.title || 'Untitled'), href: `${base}/${doc.slug}` }]
        : [],
    }),
  })

export default defineConfig({
  name: 'default',
  title: 'Portfolio',
  projectId,
  dataset,
  basePath: '/studio',
  plugins: [
    structureTool({ structure }),
    presentationTool({
      previewUrl: { initial: '/', previewMode: { enable: '/api/draft-mode/enable' } },
      resolve: {
        locations: {
          job: locationFor('job', 'company', '/work'),
          project: locationFor('project', 'name', '/projects'),
        },
      },
    }),
    visionTool({ defaultApiVersion: '2026-12-22' }),
  ],
  schema: { types: schemaTypes },
  document: {
    newDocumentOptions: (prev) => withoutSingletons(prev),
    actions: (prev, { schemaType }) => singletonActions(prev, schemaType),
  },
})
