import { revalidateTag } from 'next/cache'
import { type NextRequest, NextResponse } from 'next/server'
import { parseBody } from 'next-sanity/webhook'
import { ALL_TAGS, tagsFor } from '@/lib/tags'

type Payload = { _type?: string; slug?: string }

/** Sanity calls this after a publish, unpublish or delete, so the site shows the change. */
export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json({ message: 'SANITY_WEBHOOK_SECRET is not set.' }, { status: 500 })
  }

  const { isValidSignature, body } = await parseBody<Payload>(req, secret)
  if (isValidSignature !== true) {
    return NextResponse.json({ message: 'Invalid signature.' }, { status: 401 })
  }

  const type = body?._type
  let tags: string[]
  if (type === 'job' || type === 'project') tags = tagsFor(type)
  else if (type === 'site' || type === 'more') tags = ALL_TAGS
  else return NextResponse.json({ message: `Nothing to refresh for "${type}".` }, { status: 400 })

  // expire: 0 drops the old copy at once, so the next visitor sees the change.
  for (const tag of tags) revalidateTag(tag, { expire: 0 })
  return NextResponse.json({ revalidated: tags })
}
