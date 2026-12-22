const MAX_BYTES = 10 * 1024 * 1024

const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/avif']
const RESUME_TYPES = ['application/pdf']

/** Returns true when the file is allowed, otherwise a message to show the editor. */
export function checkAsset(
  file: { mimeType: string; size: number },
  kind: 'picture' | 'resume',
): true | string {
  if (kind === 'picture') {
    if (!PICTURE_TYPES.includes(file.mimeType)) {
      return 'Pictures must be PNG, JPEG, WebP or AVIF.'
    }
  } else if (!RESUME_TYPES.includes(file.mimeType)) {
    return 'The resume must be a PDF.'
  }
  if (file.size > MAX_BYTES) {
    return 'This file is over 10 MB. Make it smaller and try again.'
  }
  return true
}
