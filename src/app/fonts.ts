import { Host_Grotesk, League_Gothic, Syncopate } from 'next/font/google'

// next/font puts each font on a variable (--next-*). globals.css feeds them into the
// Tailwind theme as --font-tall, --font-body and --font-wide.
//
// The size-adjusted fallbacks (shown until the web fonts arrive) are declared in globals.css, not by
// next/font: its own fallback faces read only local("Arial"), which Linux machines do not have (they
// have the metric-twin Liberation Sans or Arimo under their own names), so there the plain default
// font showed and the swap moved text (layout shift 0.14 on the More test page, seen on CI).
// (next/font reads these options as written: no shared object or spread.)
const tall = League_Gothic({
  subsets: ['latin'],
  axes: ['wdth'],
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['League Gothic Fallback'],
  variable: '--next-tall',
})
const body = Host_Grotesk({
  subsets: ['latin'],
  weight: 'variable',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Host Grotesk Fallback'],
  variable: '--next-body',
})
const wide = Syncopate({
  subsets: ['latin'],
  weight: '700',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Syncopate Fallback'],
  variable: '--next-wide',
})

/** Class names that put the three font variables on <html>. */
export const fontVariables = [tall.variable, body.variable, wide.variable].join(' ')
