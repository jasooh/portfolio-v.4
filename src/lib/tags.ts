export type ContentType = 'job' | 'project' | 'site' | 'more'

/** Cache tags a page of this type uses. The site's "currently" line is worked out from jobs. */
export function tagsFor(type: ContentType): string[] {
  return type === 'site' ? ['site', 'job'] : [type]
}

/** Everything. A change to the site or more settings can touch any page. */
export const ALL_TAGS = ['job', 'project', 'site', 'more']
