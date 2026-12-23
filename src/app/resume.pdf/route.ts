import { getResumeUrl } from '@/lib/content'

// Always the newest resume, so old links never break. Never cached, so a new upload shows at once.
export const dynamic = 'force-dynamic'

export async function GET() {
  const url = await getResumeUrl()
  if (!url) return new Response('No resume yet.', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  return new Response(null, { status: 307, headers: { Location: url, 'Cache-Control': 'no-store' } })
}
