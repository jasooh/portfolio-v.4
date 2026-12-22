import type { CollectionConfig } from 'payload'

import { signedIn } from '../access'

// There is one account, made by a script. Nobody can sign up or delete it from the site.
export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'email' },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 600_000, // 10 minutes
  },
  access: {
    create: () => false,
    delete: () => false,
    read: signedIn,
    update: signedIn,
    admin: ({ req: { user } }) => Boolean(user),
    unlock: ({ req: { user } }) => Boolean(user),
  },
  fields: [],
}
