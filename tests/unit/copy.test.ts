import { describe, expect, it } from 'vitest'
import { COPY_LABEL, copyText, HINT_MS, RESET_MS, resetAfter, shouldIntercept } from '@/lib/copy'

describe('copyText (the copy email button)', () => {
  it('copies when the clipboard takes the text', async () => {
    const got: string[] = []
    const clipboard = { writeText: async (t: string) => void got.push(t) }
    expect(await copyText('a@b.c', clipboard)).toBe('copied')
    expect(got).toEqual(['a@b.c'])
  })
  it('asks for selection when there is no clipboard (old browsers, http pages)', async () => {
    expect(await copyText('a@b.c', undefined)).toBe('select')
  })
  it('asks for selection when the browser refuses (Safari without permission)', async () => {
    const clipboard = { writeText: () => Promise.reject(new DOMException('no', 'NotAllowedError')) }
    expect(await copyText('a@b.c', clipboard)).toBe('select')
  })
  it('asks for selection when writeText throws at once', async () => {
    const clipboard = {
      writeText: () => {
        throw new TypeError('nope')
      },
    }
    expect(await copyText('a@b.c', clipboard)).toBe('select')
  })
})

describe('labels', () => {
  it('says what happened, in words a person can act on', () => {
    expect(COPY_LABEL).toEqual({ idle: 'Copy email', copied: 'Copied', select: 'Press Ctrl or Cmd+C' })
    expect(RESET_MS).toBe(2000)
  })
  it('keeps the copy-by-hand hint up longer than "Copied" (the visitor still has to act on it)', () => {
    expect(resetAfter('copied')).toBe(RESET_MS)
    expect(resetAfter('select')).toBe(HINT_MS)
    expect(HINT_MS).toBe(6000)
  })
})

describe('shouldIntercept (which clicks copy instead of opening the mail app)', () => {
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false }
  it('takes a plain left click', () => {
    expect(shouldIntercept(plain)).toBe(true)
  })
  it('leaves modified and middle clicks to the browser (open in a new window, and so on)', () => {
    expect(shouldIntercept({ ...plain, metaKey: true })).toBe(false)
    expect(shouldIntercept({ ...plain, ctrlKey: true })).toBe(false)
    expect(shouldIntercept({ ...plain, shiftKey: true })).toBe(false)
    expect(shouldIntercept({ ...plain, altKey: true })).toBe(false)
    expect(shouldIntercept({ ...plain, button: 1 })).toBe(false)
  })
  it('leaves a click someone else already handled', () => {
    expect(shouldIntercept({ ...plain, defaultPrevented: true })).toBe(false)
  })
})
