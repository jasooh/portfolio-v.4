import type { Month } from './dates'

export type Picture = {
  url: string
  width: number
  height: number
  alt: string
  hotspotX: number
  hotspotY: number
}

export type Job = {
  slug: string
  company: string
  shortName: string
  role: string
  start: Month
  end: Month | null
  summary: string
  stack: string[]
  picture: Picture | null
}

export type Project = {
  slug: string
  name: string
  shortName: string
  year: number
  summary: string
  stack: string[]
  picture: Picture | null
  links: { label: string; url: string }[]
}

export type SiteInfo = {
  name: string
  phrases: string[]
  status: string | null
  currently: string | null
  email: string | null
  github: string | null
  linkedin: string | null
  webring: string | null
  hasResume: boolean
  searchTitle: string
  searchDescription: string
}

export type More = {
  blurb: string | null
  stats: { value: string; label: string }[]
  stack: { group: string; items: string[] }[]
  showCommits: boolean
  showSpotify: boolean
}
