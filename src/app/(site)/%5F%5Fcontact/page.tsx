import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isFixtureBuild } from '@/lib/fixture'
import { Contact } from '@/sections/Contact'

// Test-only page for tests/e2e/contact.spec.ts: the real Contact section with made-up data. By default
// every link and the email hello@example.com. ?email=long (a 60-character local part) or ?email=none,
// &github=0, &linkedin=0, &webring=0, &resume=0 drop one each. The folder is "%5F%5Fcontact" because a
// folder starting with an underscore is private to Next. Read per request, so a normal build is a 404.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

const LONG = `${'averyveryverylonglocalpart'.repeat(3).slice(0, 60)}@example.com`

export default async function ContactFixture({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  if (!isFixtureBuild()) notFound()
  const q = await searchParams
  const site = {
    email: q.email === 'none' ? null : q.email === 'long' ? LONG : 'hello@example.com',
    github: q.github === '0' ? null : 'https://github.com/example',
    linkedin: q.linkedin === '0' ? null : 'https://www.linkedin.com/in/example',
    webring: q.webring === '0' ? null : 'https://se-webring.example/',
    hasResume: q.resume !== '0',
  }
  return (
    <div id="fx" className="bg-paper">
      {/* The home page behind it is not part of this test. */}
      <style>{'#scroll{display:none}'}</style>
      <div className="h-[30vh]" />
      <Contact site={site} />
    </div>
  )
}
