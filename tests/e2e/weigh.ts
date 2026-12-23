import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

export type ScriptWeight = { url: string; gzip: number; brotli: number }

/**
 * One script's weight for the JavaScript budget (firstLoadScripts in helpers.ts). With its body:
 * gzip -9 and brotli 11 of it. Without a body (the browser could not hand it over): the bytes it
 * took on the wire, if known, for both. Neither: an error naming the script, so an unreadable script
 * can never quietly lower the total.
 */
export function weighScript(url: string, body: Buffer | null, transferred: number | null): ScriptWeight {
  if (body) {
    return {
      url,
      gzip: gzipSync(body, { level: 9 }).length,
      brotli: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
    }
  }
  if (transferred && transferred > 0) return { url, gzip: transferred, brotli: transferred }
  throw new Error(`could not read or size the script ${url}; the JavaScript total would be too low`)
}
