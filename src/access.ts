import type { Access } from 'payload'

/** Everyone, including visitors who are not signed in. */
export const anyone: Access = () => true

/** Only the signed-in editor. */
export const signedIn: Access = ({ req: { user } }) => Boolean(user)

/** Visitors see published things only. The signed-in editor sees everything, drafts included. */
export const publishedOrSignedIn: Access = ({ req: { user } }) => {
  if (user) return true
  return { _status: { equals: 'published' } }
}
