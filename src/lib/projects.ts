/** Which side a project slide sits on: every second one is flipped (picture left, dark), as in the mockup. */
export function alternates(index: number): 'flip' | 'plain' {
  return index % 2 === 1 ? 'flip' : 'plain'
}

const LONG_NAME = 40

/** Names longer than this (40) are set smaller, so they wrap inside the bar and stay clear of the words under it. Counts what a reader sees as one character. */
export function isLongName(name: string): boolean {
  return Array.from(new Intl.Segmenter().segment(name)).length > LONG_NAME
}
