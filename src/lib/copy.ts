/** What the copy email button says: before, after copying, and when the visitor must copy by hand. */
export const COPY_LABEL = { idle: 'Copy email', copied: 'Copied', select: 'Press Ctrl or Cmd+C' } as const

export type CopyState = keyof typeof COPY_LABEL

/** How long "Copied" stays before the label goes back. */
export const RESET_MS = 2000
/** How long the "Press Ctrl or Cmd+C" hint stays: longer, as the visitor still has to act on it. */
export const HINT_MS = 6000

/** How long the label shows `state` before going back to "Copy email". */
export const resetAfter = (state: Exclude<CopyState, 'idle'>) => (state === 'select' ? HINT_MS : RESET_MS)

/**
 * Puts `text` on the clipboard. 'copied' when it worked; 'select' when there is no clipboard (an old
 * browser, a page not served over https) or the browser refused (Safari without permission), so the
 * caller selects the text and asks the visitor to copy it.
 */
export async function copyText(
  text: string,
  clipboard: Pick<Clipboard, 'writeText'> | undefined,
): Promise<'copied' | 'select'> {
  if (!clipboard?.writeText) return 'select'
  try {
    await clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'select'
  }
}

type ClickLike = Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'defaultPrevented'>

/** A plain left click copies; modified and middle clicks keep the link's own meaning (open the mail app). */
export const shouldIntercept = (e: ClickLike) =>
  !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
