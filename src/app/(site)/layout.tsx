import type { ReactNode } from 'react'

export const metadata = {
  title: 'Justin Abuyuan',
}

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  )
}
