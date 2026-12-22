# Portfolio plan 1: foundation, content and links (Sanity)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working, unstyled portfolio on a private preview link: every job and project editable in `/studio`, every shareable link working, backups proven.

**Architecture:** One Next.js app holds the public site and the Sanity Studio at `/studio`. Sections receive plain data from `src/lib/content.ts` and never import Sanity. The scroll lives in a shared layout, and job and project details are the pages inside it. Content and pictures live in Sanity's hosted store.

**Tech Stack:** Next.js, React, TypeScript, Sanity Studio and `next-sanity`, Vitest, Playwright, axe. (Upstash Redis arrives in plan 3.)

**Spec:** `docs/2026-12-22-portfolio-architecture.md`. "Spec §5" below means its section 5. This plan replaces the earlier Payload version: Task 1 of that version is already committed, and Task 1 below removes it.

## The three plans

| Plan | Spec build steps | Ends with |
|---|---|---|
| **1 (this one)** | 1 to 3 | Everything works, unstyled, on a private link |
| 2: Look | 4 | The mockup's look on the real site, on computers and phones |
| 3: Services and launch | 5 to 7 | GitHub, Spotify, Redis, speed, link previews, real phones, live domain |

Plans 2 and 3 are written when the plan before them is finished. These parts of the spec wait for them on purpose: all styling and motion (2); GitHub, Spotify, Upstash Redis, the Studio's service status page, analytics, link preview images, sitemap, structured data, speed targets, README and launch (3).

## Global Constraints

- Node `24.x`, at least `24.22.3`.
- Exact versions, no `^`: `next` `16.5.3`; `react` and `react-dom` `19.3.1`; `sanity` `7.1.0`; `next-sanity` `13.5.2`; `@sanity/vision` `7.1.0`; `@sanity/image-url` `2.2.0`; `@sanity/orderable-document-list` `3.0.3`; `@portabletext/react` `8.0.2`. These were the latest on 22 December 2026. If an install refuses a peer version, stop and report; don't loosen a pin. TypeScript stays at `5.7.3`. `styled-components` is a Studio peer: install the version `sanity` asks for, pinned.
- Package manager is npm. Commit `package-lock.json`.
- No Tailwind, no animation library. This plan adds only the CSS needed to make things usable.
- Text is stored with normal capitalisation. Lowercase and capitals are CSS only.
- Files in `src/sections/` never import from `sanity`, `next-sanity` or `@sanity/*`.
- Keys never go in the code, chat or logs. Justin types them into Vercel, GitHub or `.env.local`. `.env.example` lists names only and is updated in the same commit as any code that reads a new variable (`CLAUDE.md`).
- Public reads never include drafts. Only the draft-mode path may use the read token.
- Tests and the browser suite never touch the real `development` or `production` dataset.
- Creating a GitHub repo, pushing, or creating anything on Sanity, Vercel or Upstash needs Justin's go-ahead at that moment.

## Review Focus

1. A job's slug changes or it's unpublished: the old link gives the 404 page, and nothing else links to it. (Task 8)
2. A job starts in the future: it doesn't fill the "currently" line until its start month. (Task 3)
3. A picture is deleted or its reference is empty: the job or project falls back to having no picture, and the page still loads. (Task 6)
4. Only one job or project is published: its details show no neighbours, and the arrow keys do nothing. (Task 8)
5. A link is typed without `https://`, or starts with `javascript:`: the Studio refuses it with a clear message. (Task 5)

## Files

| File | Responsibility |
|---|---|
| `sanity.config.ts` | Studio setup: project, dataset, plugins, schema |
| `src/sanity/env.ts` | Reads and checks `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` |
| `src/sanity/client.ts` | The Sanity client, for reads |
| `src/sanity/schema/{job,project,site,more,details}.ts` | One document or field type each |
| `src/sanity/{validate,assets}.ts` | Shared field rules, and picture and file rules |
| `src/lib/dates.ts` | Months, sorting, the "currently" line |
| `src/lib/content.ts` | The only place that turns Sanity data into plain data |
| `src/sections/*` | Name, Work, Projects, More, Contact, Menu, Details |
| `src/app/(site)/*` | The scroll layout and the pages inside it |
| `src/app/studio/[[...tool]]/page.tsx` | The Studio |
| `src/app/api/{revalidate,draft-mode/enable,draft-mode/disable}/route.ts` | Rebuild on publish, draft preview |
| `scripts/{seed,restore,check-dataset}.ts` | Jobs run by hand or by GitHub |

---

### Task 1: Swap Payload for an app that runs with the Studio

Payload is committed from the earlier plan and must go. Nothing from it is kept except the Next.js app shell, the favicons, the tidy repo and `checks.yml`.

**Files:** Delete `src/payload.config.ts`, `src/payload-types.ts`, `src/access.ts`, `src/collections/`, `src/hooks/`, `src/migrations/`, `src/app/(payload)/`, `tests/int/`, `tests/setup/database.ts`. Modify `package.json`, `package-lock.json`, `next.config.ts`, `vitest.config.mts`, `.env.example`, `.github/workflows/checks.yml`, `CLAUDE.md`, `docs/HANDOFF.md`, `.gitignore`. Create `sanity.config.ts`, `src/sanity/env.ts`, `src/sanity/client.ts`, `src/sanity/assets.ts`, `src/app/studio/[[...tool]]/page.tsx`, `tests/unit/assets.test.ts`, `tests/unit/env.test.ts`.

**Produces:**
- `checkAsset(file: { mimeType: string; size: number }, kind: 'picture' | 'resume'): true | string`, in `src/sanity/assets.ts`
- `readEnv(source: Record<string, string | undefined>): { projectId: string; dataset: 'development' | 'production' }`, in `src/sanity/env.ts`. It throws a message naming the missing variable.
- A Studio at `/studio` that loads
- Scripts: `dev`, `build`, `test`, `test:e2e`, `typecheck`, `lint`

- [ ] **Step 1: Remove Payload.** Delete the listed files and every `@payloadcms/*`, `payload`, `embedded-postgres` and `dotenv` entry that nothing else uses. Remove `withPayload` from `next.config.ts`, and the `vercel-build`, `payload` and `generate:*` scripts. Run `npm install`. Expected: no `payload` anywhere in `package.json` or `npm ls`.
- [ ] **Step 2: Write the failing tests.**

```ts
// assets.test.ts
it('accepts png, jpeg, webp and avif pictures up to 10 MB')       // checkAsset(...,'picture') === true
it('refuses svg and gif pictures')                                 // returns a string
it('refuses a picture over 10 MB, and the message contains "10 MB"')
it('accepts a pdf resume, refuses a pdf as a picture and a picture as the resume')
// env.test.ts
it('returns the project id and dataset')
it('throws naming NEXT_PUBLIC_SANITY_PROJECT_ID when it is missing')
it('refuses a dataset other than development or production')
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL, modules not found.
- [ ] **Step 4: Install Sanity** at the pinned versions in Global Constraints. Implement `checkAsset` and `readEnv`. The size rule is 10 MB (`10 * 1024 * 1024`), and the picture types are exactly `image/png`, `image/jpeg`, `image/webp`, `image/avif`.
- [ ] **Step 5: Add the Studio.** `sanity.config.ts` takes its project and dataset from `readEnv`, with `basePath: '/studio'`, `structureTool`, `visionTool` and an empty schema for now. The page at `src/app/studio/[[...tool]]/page.tsx` uses `NextStudio` from `next-sanity/studio`, with `dynamic = 'force-static'` and the metadata and viewport exports `next-sanity` provides. `/studio` gets `X-Robots-Tag: noindex` in `next.config.ts`. Until Justin has made the Sanity project, use a fake project id in `.env.local`: the page should load its sign-in screen, not crash.
- [ ] **Step 6: Update the housekeeping.** `.env.example` lists `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `SANITY_API_READ_TOKEN`, `SANITY_WEBHOOK_SECRET` (names only, each with a one-line comment). Remove the Payload and Postgres names, and the Docker note, from `.env.example` and `docs/HANDOFF.md`. Replace the Payload lines in `CLAUDE.md`. Add `.sanity/` to `.gitignore`. `checks.yml` still runs `npm test`, `npm run typecheck`, `npm run lint`, with Node from `.nvmrc` and `npm ci`.
- [ ] **Step 7: Run `npm test`, `npm run typecheck`, `npm run lint`, then `npm run build` with a dummy project id.** Expected: all pass. Run `npm run dev` and confirm `/` returns 200 and `/studio` returns the sign-in screen.
- [ ] **Step 8: Commit** `refactor: replace payload with sanity studio`.

---

### Task 2: A private preview link, with uploads that work

This proves the riskiest part of the stack, so it comes before any content work.

**Files:** Modify `next.config.ts`, `.env.example`, `package.json`. Create `src/app/robots.ts`, `scripts/check-dataset.ts`, `tests/unit/check-dataset.test.ts`.

**Produces:** a working preview address, and `findVisibleDrafts(documents: { _id: string }[]): string[]` with `npm run check:dataset`, which fails if an anonymous request can read a draft.

- [ ] **Step 1: Justin sets up the accounts:** a Sanity project (free plan) with datasets `development` and `production` (confirm on Sanity's pricing page that two are allowed); a Vercel Hobby project linked to the GitHub repo `jasooh/portfolio-v.4`, which stays public; the Studio's addresses added to the Sanity project's CORS origins with credentials allowed (`http://localhost:3000` and the Vercel addresses); a Viewer token named `portfolio-read` and a webhook secret. Justin enters `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `SANITY_API_READ_TOKEN` and `SANITY_WEBHOOK_SECRET` in Vercel (Production uses `production`, Preview uses `development`) and puts the `development` ones in `.env.local`. Vercel's login protection stays on for previews. No agent creates anything on these services.
- [ ] **Step 2: Write the failing test** for the pure part of the check.

```ts
expect(findVisibleDrafts([{ _id: 'job-carta' }])).toEqual([])
expect(findVisibleDrafts([{ _id: 'drafts.job-carta' }])).toEqual(['drafts.job-carta'])
```

- [ ] **Step 3: Implement `findVisibleDrafts` and `scripts/check-dataset.ts`.** The script asks the public API with no token for every document, passes the result through `findVisibleDrafts`, and exits 1 and lists any it finds. Run `npm test`. Expected: PASS. Then, after saving one draft by hand in `development`, run `npm run check:dataset`. Expected: exits 0 and prints "no drafts visible".
- [ ] **Step 4: Allow pictures and block indexing.** In `next.config.ts`, allow `cdn.sanity.io` in `images.remotePatterns` and set `deviceSizes: [640, 1080, 1920]`, `imageSizes: [96, 384]`. Send `X-Robots-Tag: noindex` on every `*.vercel.app` address, because `main` is public before launch. `robots.ts` disallows `/studio` and `/api`.
- [ ] **Step 5: Push and open a pull request** (with Justin's OK). Expected: checks pass and Vercel builds a preview.
- [ ] **Step 6: Check it by hand on the preview.** Sign in at `/studio`. Create a draft with a picture. Upload a 9 MB JPEG and a PDF. Try an 11 MB picture and an SVG. Expected: the first two work and load from `cdn.sanity.io`. If the last two are not refused, Task 5 wires `checkAsset` into the fields, so note it and re-check there. Confirm the page sends `noindex`. Note in the pull request that Sanity's API accepts any file from a script holding a write key: the limit is a Studio rule (Spec §7).
- [ ] **Step 7: Commit** `feat: preview deploy and dataset check`.

---

### Task 3: Dates, sorting and the "currently" line

**Files:** Create `src/lib/dates.ts`. Test `tests/unit/dates.test.ts`.

**Produces:** months are text, `'YYYY-MM'`, never timestamps, so a time zone can't shift a job by a month.

```ts
export type Month = string
export const isMonth: (v: unknown) => v is Month
export const monthOf: (d: Date) => Month            // in America/Toronto
export const formatRange: (start: Month, end: Month | null) => string
export const newestFirst: <T extends { start: Month; end: Month | null }>(jobs: T[]) => T[]
export const currentlyLine: (typed: string | null, jobs: { shortName: string; start: Month; end: Month | null }[], now: Month) => string | null
```

- [ ] **Step 1: Write the failing tests.**

```ts
expect(isMonth('2026-13')).toBe(false)
expect(monthOf(new Date('2026-01-01T03:00:00Z'))).toBe('2025-12')
expect(formatRange('2026-01', '2026-08')).toBe('Jan – Aug 2026')
expect(formatRange('2024-07', '2025-06')).toBe('Jul 2024 – Jun 2025')
expect(formatRange('2026-05', '2026-05')).toBe('May 2026')
expect(formatRange('2026-09', null)).toBe('Sep 2026 – now')
// newestFirst: latest start first; on a tie, no end beats any end, then the later end; input not changed
// currentlyLine
expect(currentlyLine('building a keyboard.', [open], '2026-12')).toBe('building a keyboard.')
expect(currentlyLine('   ', [open], '2026-12')).toBe('Currently at Carta.')
expect(currentlyLine(null, [ended], '2026-12')).toBeNull()
expect(currentlyLine(null, [{ ...open, start: '2027-01' }], '2026-12')).toBeNull()
expect(currentlyLine(null, [olderOpen, newerOpen], '2026-12')).toBe('Currently at Newer.')
```

- [ ] **Step 2: Run `npm test -- dates`.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement. Step 4: Run again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: job dates and currently line`.

---

---

### Task 4: Backups that are proven to restore

Done early because the free plan keeps only 3 days of history.

**Files:** Create `.github/workflows/backup-text.yml`, `.github/workflows/backup-full.yml`, `scripts/restore.ts`, `docs/restore.md`. Test `tests/unit/restore.test.ts`.

**Produces:** `canRestoreInto(counts: Record<string, number>): true | string`, which refuses a dataset that already has content, and `npm run restore -- <file> <dataset>`.

- [ ] **Step 1: Justin makes the keys.** Install `age` (with Justin's OK) and run `age-keygen`. The private key goes in Justin's password manager. In Sanity, make a Viewer token named `portfolio-backup`. GitHub gets the plain settings `SANITY_PROJECT_ID` and `SANITY_DATASET=production`, and two secrets: `BACKUP_PUBLIC_KEY` and `SANITY_BACKUP_TOKEN`.
- [ ] **Step 2: Write the failing test.**

```ts
expect(canRestoreInto({})).toBe(true)
expect(canRestoreInto({ job: 2 })).toMatch(/not empty/i)
expect(canRestoreInto({ 'sanity.imageAsset': 1 })).toMatch(/not empty/i)
```

- [ ] **Step 3: Implement `canRestoreInto` and `restore.ts`.** The script decrypts with a key file Justin names, counts documents by type in the target dataset, refuses unless `canRestoreInto` is `true` and the target is not `production`, then runs `sanity dataset import`. Run the test. Expected: PASS.
- [ ] **Step 4: Add the two workflows,** both also startable by hand. Text: Mondays 08:00 UTC, `sanity dataset export production --no-assets`, then `age`, kept 90 days. Full: 1st of the month 09:00 UTC, the same with assets, kept 62 days so about two copies exist. Set `pipefail`, and fail if the file is under 1 KB, so an empty backup can't pass.
- [ ] **Step 5: Write `docs/restore.md`** with the plain steps: download, unlock, restore into an empty dataset, check counts.
- [ ] **Step 6: Do a real restore.** Run the full backup by hand, download it, and restore it into `development` after emptying it (with Justin's OK, since `development` holds test content). Expected: document counts by type match `production`. Write the date and result in `docs/restore.md`.
- [ ] **Step 7: Commit** `feat: encrypted backups with a tested restore`.

GitHub runs scheduled jobs only from `main`, so merge Tasks 1 to 4 (with Justin's OK) once they pass.

---

### Task 5: Everything Justin can edit

**Files:** Create `src/sanity/schema/{job,project,site,more,details}.ts`, `src/sanity/schema/index.ts`, `src/sanity/validate.ts`. Modify `sanity.config.ts`. Test `tests/unit/validate.test.ts`, `tests/unit/schema.test.ts`.

**Consumes:** `isMonth` (Task 3), `checkAsset` (Task 1).

**Produces:** these exact field names, which Tasks 6 and 7 rely on. Document types are `job` and `project`. `site` and `more` are singletons (fixed IDs `site` and `more`, hidden from "create new").

| Type | Fields |
|---|---|
| `job` | `company`, `shortName`, `slug`, `role`, `start`, `end`, `summary`, `stack` (array of strings), `picture` (image with hotspot and required `alt`), `details` |
| `project` | `name`, `shortName`, `slug`, `year` (number), `summary`, `stack`, `picture`, `links[]{label,url}`, `details`, plus the orderable plugin's `orderRank` |
| `site` | `name`, `phrases[]` (strings), `status`, `currently`, `email`, `github`, `linkedin`, `webring`, `resume` (file), `searchTitle`, `searchDescription` |
| `more` | `blurb`, `stats[]{value,label}`, `stack[]{group,items}`, `showCommits`, `showSpotify` |

Validators, each returning `true` or a message: `validateMonth`, `validateEnd(end, start)`, `validateUrl`. Also `toSlug(name: string): string`. Limits are exported constants: `SHORT_NAME_MAX = 12`, `JOB_SUMMARY_MAX = 140`, `PROJECT_SUMMARY_MAX = 160`, `LINKS_MAX = 3`, `STATS_MAX = 8`.

- [ ] **Step 1: Write the failing tests.**

```ts
expect(toSlug('Caution Tape Robotics')).toBe('caution-tape-robotics')
expect(toSlug('Café & Co.')).toBe('cafe-co')
expect(validateUrl('https://example.com')).toBe(true)
expect(validateUrl('example.com')).toBe('Start the address with https://')
expect(validateUrl('javascript:alert(1)')).toBe('Start the address with https://')
expect(validateEnd('2025-01', '2025-05')).toBe("The end month can't be before the start month.")
expect(validateMonth('Jan 2026')).toBe('Write the month like 2026-01.')
// schema.test.ts: run each type's validation over sample documents with Sanity's validateDocument
it('refuses publishing a job without a summary')
it('refuses a 13 character short name, a 141 character job summary and a 161 character project summary')
it('refuses a fourth project link and a ninth fun stat')
it('exposes exactly the field names in the table above')
it('allows only h3 and h4, bold, italic, links, lists and the four blocks in details')
it('requires alt text on every picture, including those inside details')
it('refuses an svg or an 11 MB picture and a non-pdf resume, using checkAsset')
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement the schema.** Sanity documents have drafts by default, so nothing extra turns drafts on. The slug uses `slug` with `source` set to the company or name and `toSlug`, fills only when empty so renaming never breaks a shared link, and is unique within its type. Every limit has a `description` that explains why it exists. The short name one says: `12 characters at most. Words over 10 letters may be cut on phones.` `start` and `end` are text with `validateMonth` and `validateEnd`. Pictures and the resume call `checkAsset` from a custom validation that reads the uploaded asset's `mimeType` and `size`. The Studio structure lists projects with `orderableDocumentListDeskItem`.
- [ ] **Step 4: Set up the details field** in `details.ts` as Portable Text with exactly: styles `normal`, `h3`, `h4`; decorators bold and italic; a link annotation using `validateUrl`; bulleted and numbered lists; and blocks `picture {image, alt, caption}`, `picturePair {left, right, caption}`, `quote {text}`, `code {language, code}`. Remove every other default.
- [ ] **Step 5: Run all tests and `npm run typecheck`.** Expected: PASS. Open `/studio` and create a job and a project by hand. If Task 2's 11 MB and SVG checks were not refused before, confirm they are now.
- [ ] **Step 6: Commit** `feat: jobs, projects and settings`.

---

### Task 6: Plain data for the site, rebuilt on publish

**Files:** Create `src/lib/content.ts`, `src/lib/types.ts`, `tests/fixtures/content.ts`, `src/app/api/revalidate/route.ts`, `src/app/api/draft-mode/{enable,disable}/route.ts`. Modify `sanity.config.ts` (draft preview). Test `tests/unit/content.test.ts`, `tests/unit/revalidate.test.ts`.

**Produces:**

```ts
export type Picture = { url: string; width: number; height: number; alt: string; hotspotX: number; hotspotY: number }
export type Job = { slug: string; company: string; shortName: string; role: string; start: Month; end: Month | null; summary: string; stack: string[]; picture: Picture | null }
export type Project = { slug: string; name: string; shortName: string; year: number; summary: string; stack: string[]; picture: Picture | null; links: { label: string; url: string }[] }
export type SiteInfo = { name: string; phrases: string[]; status: string | null; currently: string | null; email: string | null; github: string | null; linkedin: string | null; webring: string | null; hasResume: boolean; searchTitle: string; searchDescription: string }
export type More = { blurb: string | null; stats: { value: string; label: string }[]; stack: { group: string; items: string[] }[]; showCommits: boolean; showSpotify: boolean }

getJobs(): Promise<Job[]>                 // newest first
getProjects(): Promise<Project[]>         // Justin's order
getSite(): Promise<SiteInfo>              // currently already worked out
getMore(): Promise<More>
getJobDetails(slug: string, draft: boolean): Promise<{ job: Job; body: PortableTextBlock[] | null } | null>
getProjectDetails(slug: string, draft: boolean): Promise<{ project: Project; body: PortableTextBlock[] | null } | null>
getResumeUrl(): Promise<string | null>
tagsFor(type: 'job' | 'project' | 'site' | 'more'): string[]   // cache tags the pages of that type use
```

`content.ts` reads `process.env.CONTENT_SOURCE`: `fixture` loads `tests/fixtures/content.ts` (a few jobs, projects, settings and one draft, for the browser suite); anything else uses Sanity.

- [ ] **Step 1: Write the failing tests** with the Sanity client replaced by a fake that returns raw documents.

```ts
it('returns published jobs only, newest first')
it('returns projects in dragged order (by orderRank)')
it('returns picture: null when the picture or its asset is missing, and still returns the job')
it('returns null for an unknown slug, and for a draft unless draft is true')
it('leaves out empty stack groups and blank phrases')
it('returns usable defaults when nothing has been filled in')  // name '', phrases [], no throw
it('never asks for drafts unless draft is true')                // public reads use the published perspective
// revalidate.test.ts, with next/cache mocked
it('rejects a request with a bad signature, with 401')
it('revalidates the tags for the changed type after publish, unpublish or delete')
it('revalidates every tag when a setting changes')
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Queries are GROQ, one constant each, using the `published` perspective for public reads, and `drafts` with `SANITY_API_READ_TOKEN` only when `draft` is true. Fetch with the cache tags from `tagsFor`. Wrap reads in React `cache`. Turn Sanity pictures into `Picture` with `@sanity/image-url`.
- [ ] **Step 4: Add the webhook route.** It reads the raw body, checks the signature with `parseBody` from `next-sanity/webhook` and `SANITY_WEBHOOK_SECRET`, then calls `revalidateTag` for each tag from `tagsFor`. Justin adds the webhook in Sanity (URL `<preview address>/api/revalidate`, projection `{_type, "slug": slug.current}`, trigger on create, update and delete) once there is a preview address.
- [ ] **Step 5: Add draft preview.** `defineEnableDraftMode` from `next-sanity/draft-mode` at `/api/draft-mode/enable`, using the read token, so only a request from the signed-in Studio can switch it on. `/api/draft-mode/disable` turns it off. In `sanity.config.ts`, add `presentationTool` with locations that point a job to `/work/<slug>` and a project to `/projects/<slug>`.
- [ ] **Step 6: Run all tests.** Expected: PASS. **Commit** `feat: site data, rebuild on publish, draft preview`.

---

### Task 7: The current site's content, moved over

**Files:** Create `scripts/seed.ts`, `scripts/seed/content.ts`, `scripts/seed/files/`. Test `tests/unit/seed.test.ts`.

**Produces:** `seed(client: SanityClient, content: SeedContent): Promise<{ created: string[]; skipped: string[] }>`. Run with `npm run seed`, which needs `SANITY_API_WRITE_TOKEN` in `.env.local` only (Editor role, made by Justin, never in Vercel or GitHub). Add its name to `.env.example`.

- [ ] **Step 1: Collect the content** from `https://justin-abuyuan.xyz/` and `reference/mockup/index.html` into `content.ts`: 5 jobs, 3 projects, stats, stack, links, resume and pictures. Leave out the mockup's placeholder jobs, grey "your image" boxes and stand-in pictures (Spec §13). Leave out Jitto's "load time ↑ 20%" line, and list it with the open items the script prints.
- [ ] **Step 2: Write the failing test** against a fake client that stores documents in memory.

```ts
const first = await seed(client, content)
expect(first.created).toEqual(expect.arrayContaining(['job-carta', 'job-jitto', 'project-intro-hub']))
await client.patch('job-carta').set({ summary: 'My edit.' }).commit()
const second = await seed(client, content)
expect(second.created).toEqual([])
expect((await client.getDocument('job-carta'))?.summary).toBe('My edit.')
// unapproved text is saved under a 'drafts.' id, not published
// a site or more setting is filled only while its main field is empty
```

- [ ] **Step 3: Implement.** Fixed IDs `job-<slug>` and `project-<slug>`, plus `site` and `more`, written with `createIfNotExists`. Pictures and the resume upload with `client.assets.upload` and skip if the same filename was already seeded. Draft text uses the `drafts.` ID prefix.
- [ ] **Step 4: Run the tests.** Expected: PASS. Then, with Justin's OK, run it on `development`, check it in `/studio`, and run it on `production` only when Justin says so.
- [ ] **Step 5: Commit** `feat: seed script for existing content`.

---

### Task 8: The scroll and its shareable links

**Files:** Create `src/app/(site)/{layout,page,not-found}.tsx`, `src/app/(site)/work/[slug]/page.tsx`, `src/app/(site)/projects/[slug]/page.tsx`, `src/app/resume.pdf/route.ts`, `src/app/robots.ts`, `src/sections/{Menu,Name,Work,Projects,More,Contact,Details,OpenLink,RichText}.tsx`, `src/lib/neighbours.ts`. Test `tests/unit/neighbours.test.ts`, `tests/e2e/{scroll,details,access}.spec.ts`, `playwright.config.ts`.

**Consumes:** everything in Task 6, `formatRange`.

**Produces, for plan 2 to style:**

```ts
neighbours<T extends { slug: string }>(items: T[], slug: string): { previous: T | null; next: T | null }
OpenLink(props: { href: string; id: string; children: ReactNode })      // opens details, remembers itself for focus
Details(props: { kind: 'work' | 'projects'; slug: string; title: string; previous: Neighbour | null; next: Neighbour | null; children: ReactNode })
type Neighbour = { href: string; shortName: string }
```

Each section takes only its own data (`Work({ jobs })`, `Projects({ projects })`, `More({ more })` and so on) and returns `null` when it has nothing to show.

- [ ] **Step 1: Write the failing `neighbours` test.** Order matches the scroll and wraps around at the ends. One item gives `{ previous: null, next: null }`. With two items, both sides show the other one. An unknown slug gives both `null`.
- [ ] **Step 2: Implement it.** Expected: PASS.
- [ ] **Step 3: Write the failing browser tests,** run at 1440×820 and 375×812 against a production build with fixture content (`CONTENT_SOURCE=fixture`, Task 6). Nothing here may use the real `development` or `production` dataset.

```ts
// scroll.spec.ts
test('shows name, work, projects, more, contact in that order')
test('resume is one click away from the top and the bottom of the page')
test('hides a section and its menu link when it has no content')
test('copy email puts the address on the clipboard and says so')
test('never scrolls sideways')
// details.spec.ts
test('opening a job changes the address and keeps the scroll where it was')
test('Back closes it in one step, even after moving through three neighbours')
test('a shared link opens the same details; closing goes to that job in the scroll')
test('arrow keys move between items; Escape closes; focus returns to the link that opened it')
test('with one job there are no neighbours and arrow keys do nothing')
test('arrow keys inside a code block or a text selection do not switch items')
test('the page behind cannot be reached with Tab while details are open')
test('panels work as plain links without JavaScript')
test('an unknown, renamed or unpublished address gives status 404 with a link home')
// access.spec.ts
test('axe finds no problems on /, a job, a project and the 404 page')
test('/studio and /api are blocked in robots.txt, and /studio sends noindex')
test('/resume.pdf redirects to the newest file, and gives 404 when there is none')
```

- [ ] **Step 4: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 5: Build the layout and sections.** The layout renders the menu and all sections, then `{children}`. `/` renders nothing extra. Set `revalidate = 21600`, so the "currently" line and future jobs update without a save. Unknown slugs call `notFound()`.
- [ ] **Step 6: Build the details behaviour.**
  - `OpenLink` is a Next `Link` with `scroll={false}`. It records its `id` in a React context held by the layout.
  - Neighbour links use `replace`, so history holds one entry for the details, however many are visited.
  - Closing calls `router.back()` if the context says it was opened from the scroll. Otherwise it goes to `/#<kind>-<slug>` with `replace`.
  - While open, the scroll behind is `inert`, and focus starts on the title.
- [ ] **Step 7: Add the rest.** `RichText` (from `@portabletext/react`) renders the four blocks, and skips a picture that no longer exists. `/resume.pdf` is a 307 redirect with `Cache-Control: no-store`, so a new resume shows at once. Each page has its own title and description.
- [ ] **Step 8: Run every check:** `npm test`, `npm run test:e2e`, `npm run typecheck`, `npm run lint`. Expected: all pass. Add `test:e2e` to `checks.yml`.
- [ ] **Step 9: Commit** `feat: scroll page and shareable details`.

---

### Task 9: Justin tries it

- [ ] **Step 1: Deploy to the preview link** (with Justin's OK to push). Justin adds the revalidate webhook in Sanity if Task 6 left it pending.
- [ ] **Step 2: Justin does this without help:** adds a job as a draft, previews it with the Studio's preview, publishes it, sees it on the page, changes the "currently" line, uploads a new resume, reorders projects, and opens a shared link on a phone. Expected: every step works, and nothing needs explaining. Reword any field description that caused a question.
- [ ] **Step 3: Write plan 2** from what now exists.
