import { Host_Grotesk, League_Gothic, Syncopate } from 'next/font/google'

// next/font puts each font on a variable (--next-*). globals.css feeds them into the
// Tailwind theme as --font-tall, --font-body and --font-wide.
const tall = League_Gothic({ subsets: ['latin'], axes: ['wdth'], display: 'swap', variable: '--next-tall' })
const body = Host_Grotesk({ subsets: ['latin'], weight: 'variable', display: 'swap', variable: '--next-body' })
const wide = Syncopate({ subsets: ['latin'], weight: '700', display: 'swap', variable: '--next-wide' })

/** Class names that put the three font variables on <html>. */
export const fontVariables = [tall.variable, body.variable, wide.variable].join(' ')
