import sharp from 'sharp'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getTestPayload } from '../setup/database'

type Collection = 'media' | 'documents'

const MB = 1024 * 1024

const picture = (format: 'png' | 'jpeg' | 'webp' | 'avif') =>
  sharp({ create: { width: 16, height: 16, channels: 3, background: '#c8102e' } })
    [format]()
    .toBuffer()

// Payload checks a PDF has a header, an xref table and an end marker.
const pdf = () =>
  Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
  )

describe('uploads', () => {
  let payload: Payload
  const created: { collection: Collection; id: number | string }[] = []

  const upload = async (
    collection: Collection,
    file: { data: Buffer; mimetype: string; name: string },
    data: Record<string, unknown> = {},
  ) => {
    const doc = await payload.create({
      collection,
      data,
      file: { ...file, size: file.data.length },
    })
    created.push({ collection, id: doc.id })
    return doc
  }

  beforeAll(async () => {
    payload = await getTestPayload()
  })

  afterAll(async () => {
    // Deleting the records also deletes the files they wrote to disk.
    for (const { collection, id } of created) await payload.delete({ collection, id })
  })

  it.each([
    ['png', 'image/png'],
    ['jpeg', 'image/jpeg'],
    ['webp', 'image/webp'],
    ['avif', 'image/avif'],
  ] as const)('accepts %s', async (format, mimetype) => {
    const doc = await upload(
      'media',
      { data: await picture(format), mimetype, name: `test.${format}` },
      { alt: 'A red square' },
    )
    expect(doc.url).toEqual(expect.any(String))
  })

  it('refuses svg', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>')
    await expect(
      upload('media', { data: svg, mimetype: 'image/svg+xml', name: 'test.svg' }, { alt: 'x' }),
    ).rejects.toThrow()
  })

  it('refuses pdf in media, accepts it in documents', async () => {
    const file = { data: pdf(), mimetype: 'application/pdf', name: 'resume.pdf' }
    await expect(upload('media', file, { alt: 'x' })).rejects.toThrow()
    const doc = await upload('documents', file)
    expect(doc.url).toEqual(expect.any(String))
  })

  it('refuses a picture over 10 MB', async () => {
    const big = Buffer.concat([await picture('png'), Buffer.alloc(10 * MB)])
    await expect(
      upload('media', { data: big, mimetype: 'image/png', name: 'big.png' }, { alt: 'x' }),
    ).rejects.toThrow(/10 MB/)
  })

  it('refuses a picture without alt text', async () => {
    await expect(
      upload('media', { data: await picture('png'), mimetype: 'image/png', name: 'noalt.png' }),
    ).rejects.toThrow()
  })
})
