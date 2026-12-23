import { Host_Grotesk, League_Gothic, Syncopate } from 'next/font/google'

const tall = League_Gothic({ subsets: ['latin'], axes: ['wdth'], display: 'swap', variable: '--f-tall' })
const body = Host_Grotesk({ subsets: ['latin'], weight: 'variable', display: 'swap', variable: '--f-body' })
const wide = Syncopate({ subsets: ['latin'], weight: '700', display: 'swap', variable: '--f-wide' })

/** Class names that put the three font variables on <html>. */
export const fontVariables = [tall.variable, body.variable, wide.variable].join(' ')
