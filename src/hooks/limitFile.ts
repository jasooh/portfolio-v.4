import { APIError, type CollectionBeforeValidateHook } from 'payload'

/**
 * Refuses a file larger than `maxBytes`. It reads `data.filesize`, so it also
 * covers files the browser sends straight to storage.
 */
export const limitFile =
  (maxBytes: number): CollectionBeforeValidateHook =>
  ({ data }) => {
    const size = data?.filesize
    if (typeof size === 'number' && size > maxBytes) {
      const limit = `${Math.round((maxBytes / (1024 * 1024)) * 10) / 10} MB`
      throw new APIError(`That file is over ${limit}. Make it smaller and try again.`, 400, undefined, true)
    }
    return data
  }
