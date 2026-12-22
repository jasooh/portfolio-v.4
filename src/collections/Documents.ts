import type { CollectionConfig } from 'payload'

import { anyone, signedIn } from '../access'
import { limitFile } from '../hooks/limitFile'

const MAX_BYTES = 10 * 1024 * 1024

export const Documents: CollectionConfig = {
  slug: 'documents',
  access: { read: anyone, create: signedIn, update: signedIn, delete: signedIn },
  hooks: { beforeValidate: [limitFile(MAX_BYTES)] },
  fields: [],
  upload: {
    mimeTypes: ['application/pdf'],
  },
}
