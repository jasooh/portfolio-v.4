// Used for any address that matches no page at all (for example /nope). It bypasses the
// layouts, so it carries its own <html>, <body> and styles.
import type { Metadata } from 'next'
import NotFound from './(site)/not-found'
import { fontVariables } from './fonts'
import './(site)/globals.css'

export const metadata: Metadata = { title: 'Page not found' }

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <NotFound />
      </body>
    </html>
  )
}
