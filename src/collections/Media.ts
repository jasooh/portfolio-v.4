import type { CollectionConfig } from 'payload'

import { anyone, signedIn } from '../access'
import { limitFile } from '../hooks/limitFile'

const MAX_BYTES = 10 * 1024 * 1024

// SVG is left out on purpose: it can carry scripts.
export const Media: CollectionConfig = {
  slug: 'media',
  access: { read: anyone, create: signedIn, update: signedIn, delete: signedIn },
  hooks: { beforeValidate: [limitFile(MAX_BYTES)] },
  fields: [{ name: 'alt', type: 'text', required: true }],
  upload: {
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/avif'],
    // The focal point picker needs at least one image size to be set.
    imageSizes: [{ name: 'thumb', width: 480 }],
    focalPoint: true,
  },
}
