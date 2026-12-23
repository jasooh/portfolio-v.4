import { isMonth } from '@/lib/dates'
import { checkAsset } from './assets'

// Limits. Each one is explained to the editor in its field's description.
export const SHORT_NAME_MAX = 12
export const JOB_SUMMARY_MAX = 140
export const PROJECT_SUMMARY_MAX = 160
export const LINKS_MAX = 3
export const STATS_MAX = 8

const API_VERSION = '2026-12-22'

/** Turns a name into a web address piece: "Café & Co." becomes "cafe-co". */
export function toSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// An empty value is left to the "required" rule, so each of these answers true for it.

export function validateMonth(value: unknown): true | string {
  if (value === undefined || value === null || value === '') return true
  return isMonth(value) ? true : 'Write the month like 2026-01.'
}

export function validateEnd(end: unknown, start: unknown): true | string {
  if (!isMonth(end) || !isMonth(start)) return true
  return end < start ? "The end month can't be before the start month." : true
}

export function validateUrl(value: unknown): true | string {
  if (value === undefined || value === null || value === '') return true
  const message = 'Start the address with https://'
  if (typeof value !== 'string' || !value.startsWith('https://')) return message
  try {
    return new URL(value).hostname ? true : message
  } catch {
    return message
  }
}

type AssetContext = {
  getClient: (options: { apiVersion: string }) => {
    fetch: (query: string, params: Record<string, unknown>) => Promise<unknown>
  }
}

/** Looks up the uploaded file's type and size, then applies the picture or resume rules. */
export function validateAsset(kind: 'picture' | 'resume') {
  return async (value: unknown, context: AssetContext): Promise<true | string> => {
    const ref = (value as { asset?: { _ref?: string } } | undefined)?.asset?._ref
    if (!ref) return true
    const asset = (await context
      .getClient({ apiVersion: API_VERSION })
      .fetch('*[_id == $id][0]{mimeType, size}', { id: ref })) as {
      mimeType: string
      size: number
    } | null
    return asset ? checkAsset(asset, kind) : true
  }
}
