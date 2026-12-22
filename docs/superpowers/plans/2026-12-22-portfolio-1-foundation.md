# Portfolio plan 1: foundation, content and links

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working, unstyled portfolio on a private preview link: every job and project editable in `/admin`, every shareable link working, backups proven.

**Architecture:** One Next.js app holds the public site and the Payload editor. Sections receive plain data from `src/lib/content.ts` and never import Payload. The scroll lives in a shared layout, and job and project details are the pages inside it.

**Tech Stack:** Next.js, React, TypeScript, Payload, Neon Postgres, Vercel Blob, Vitest, Playwright, axe.

**Spec:** `docs/2026-12-22-portfolio-architecture.md` (placed there in Task 1). "Spec §5" below means its section 5.

## The three plans

| Plan | Spec build steps | Ends with |
|---|---|---|
| **1 (this one)** | 1 to 3 | Everything works, unstyled, on a private link |
| 2: Look | 4 | The mockup's look on the real site, on computers and phones |
| 3: Services and launch | 5 to 7 | GitHub, Spotify, speed, link previews, real phones, live domain |

Plans 2 and 3 are written when the plan before them is finished, so they build on code that exists. These parts of the spec wait for them on purpose: all styling and motion (2); GitHub, Spotify, the service status on the editor's front page, analytics, link preview images, sitemap, structured data, speed targets, README and launch (3).

## Global Constraints

- Node `24.x`, at least `24.22.3`. Payload also accepts `>=26.13.1`, but not older 26 versions.
- Exact versions, no `^`: every `payload` and `@payloadcms/*` package `3.97.0`; `next` `16.5.3`; `react` and `react-dom` `19.3.1`; `embedded-postgres` `17.12.0-beta.19`. TypeScript stays on the version in Payload's 3.97.0 blank template.
- Package manager is npm. Commit `package-lock.json`.
- No Tailwind, no animation library. This plan adds only the CSS needed to make things usable.
- Text is stored with normal capitalisation. Lowercase and capitals are CSS only.
- Files in `src/sections/` never import from `payload`, `@payloadcms/*` or `payload-types`.
- Keys never go in the code, chat or logs. Justin types them into Vercel, GitHub or `.env.local`. `.env.example` lists names only.
- The database schema updates itself only when `NODE_ENV === 'development'`. Everywhere else uses migrations.
- Any task that changes a collection or global also runs `npm run payload migrate:create <name>` and commits the result.
- Creating a GitHub repo, pushing, or creating anything on Vercel or Neon needs Justin's go-ahead at that moment.

## Review Focus

1. A job's slug changes or it's unpublished: the old link gives the 404 page, and nothing else links to it. (Task 8)
2. A job starts in the future: it doesn't fill the "currently" line until its start month. (Task 3)
3. A picture still in use is deleted: the job or project falls back to having no picture, and the page still loads. (Task 6)
4. Only one job or project is published: its details show no neighbours, and the arrow keys do nothing. (Task 8)
5. A link is typed without `https://`, or starts with `javascript:`: the editor refuses it with a clear message. (Task 5)

## Files

| File | Responsibility |
|---|---|
| `src/payload.config.ts` | Joins collections, globals, database, Blob |
| `src/access.ts` | Who can read and write |
| `src/collections/{Users,Media,Documents,Jobs,Projects}.ts` | One collection each |
| `src/globals/{Site,More}.ts` | Settings |
| `src/fields/{validate,details}.ts` | Shared field rules, and the rich text setup |
| `src/hooks/{revalidate,limitFile}.ts` | Rebuild on save, file size limit |
| `src/lib/dates.ts` | Months, sorting, the "currently" line |
| `src/lib/content.ts` | The only place that turns Payload data into plain data |
| `src/sections/*` | Name, Work, Projects, More, Contact, Menu, Details |
| `src/app/(site)/*` | The scroll layout and the pages inside it |
| `scripts/{set-password,seed,backup-files,restore}.ts` | Jobs run by hand or by GitHub |

---

### Task 1: An app that runs, with a real test database

**Files:** Create the app files from Payload's `templates/blank` at tag `v3.97.0`, plus `src/access.ts`, `src/collections/{Users,Media,Documents}.ts`, `src/hooks/limitFile.ts`, `src/migrations/`, `tests/setup/database.ts`, `tests/int/access.test.ts`, `tests/int/media.test.ts`, `vitest.config.mts`, `.nvmrc`, `.env.example`, `.github/workflows/checks.yml`.

**Produces:**
- `anyone: Access`, `signedIn: Access`, `publishedOrSignedIn: Access` in `src/access.ts`
- `limitFile(maxBytes: number): CollectionBeforeValidateHook`
- Collections `users`, `media` (with required `alt`) and `documents`
- `getTestPayload(): Promise<Payload>` in `tests/setup/database.ts`
- Scripts: `dev`, `build`, `vercel-build`, `test`, `test:e2e`, `typecheck`, `lint`, `payload`

- [ ] **Step 1: Tidy the reference files.** Move `mockup/docs/2026-12-22-portfolio-architecture.md` to `docs/`, and `mockup/index.html` with `mockup/assets/` to `reference/mockup/`. Move `extract-tattoo.py` and `trace-tattoo.py` to `reference/`. Delete the leftovers listed at the end of `docs/HANDOFF.md`; Git history keeps them. Update the paths in `CLAUDE.md` and `docs/HANDOFF.md`, then open the moved mockup and check that it still loads.
- [ ] **Step 2: Check Node.** Run `node --version`. Expected: `v24.22.3` or later in 24. If not, ask Justin before installing it.
- [ ] **Step 3: Start a branch.** The repo already exists. Create branch `foundation` from `feat/favicons`, or from `main` if that has been merged. Commit the tidied files.
- [ ] **Step 4: Add the template,** changed as follows: Postgres instead of MongoDB (`postgresAdapter` from `@payloadcms/db-postgres`, `push: process.env.NODE_ENV === 'development'`, `migrationDir: src/migrations`), `graphQL: { disable: true }` with the two GraphQL routes deleted, `my-route` and the sample frontend and tests removed, `(frontend)` renamed `(site)`. `vercel-build` is `payload migrate && next build`. `.nvmrc` is `24`. Keep the existing `src/app/favicon.ico`, `icon.svg` and `apple-icon.png`: Next.js adds them to every page by itself, so don't let the template replace them.
- [ ] **Step 5: Write the test database.** `tests/setup/database.ts` is Vitest's global setup. It starts `embedded-postgres` on a free port in a temp folder, sets `DATABASE_URL` and a random `PAYLOAD_SECRET`, runs `payload migrate`, and stops and deletes it afterwards. This also proves the migrations on every run.
- [ ] **Step 6: Write the failing tests.**

```ts
// access.test.ts: all calls use overrideAccess: false
it('refuses a visitor reading users', async () => {
  await expect(payload.find({ collection: 'users', overrideAccess: false })).rejects.toThrow()
})
it('refuses creating a second account, even when signed in', async () => {
  await expect(payload.create({ collection: 'users', data: second, user, overrideAccess: false })).rejects.toThrow()
})
it('locks the account after 5 wrong passwords, even for the right one', async () => {
  for (let i = 0; i < 5; i++) await expect(login('wrong')).rejects.toThrow()
  await expect(login(rightPassword)).rejects.toThrow(/locked/i)
})
// media.test.ts
it('accepts png, jpeg, webp and avif')            // resolves with a url
it('refuses svg')                                  // rejects
it('refuses pdf in media, accepts it in documents')
it('refuses a picture over 10 MB')                 // message contains "10 MB"
it('refuses a picture without alt text')
```

- [ ] **Step 7: Run `npm test`.** Expected: FAIL, because the rules don't exist yet.
- [ ] **Step 8: Implement.** `users`: `auth: { maxLoginAttempts: 5, lockTime: 600_000 }`, `create` and `delete` return `false`, everything else `signedIn`. `media` and `documents`: `read: anyone`, writes `signedIn`, `mimeTypes` as in Spec §7. `media` keeps the focal point selector on, which needs `imageSizes` set: one size, `thumb`, 480 wide. `limitFile` checks `data.filesize`, so it also covers files the browser sends straight to Blob.
- [ ] **Step 9: Create the first migration,** then run `npm test`, `npm run typecheck`, `npm run lint`. Expected: all pass.
- [ ] **Step 10: Add `checks.yml`:** the same three commands on every pull request, Node from `.nvmrc`.
- [ ] **Step 11: Commit** `feat: payload app with tested accounts and uploads`.

---

### Task 2: A private preview link, with uploads that work

This proves the riskiest part of the stack, so it comes before any content work.

**Files:** Modify `src/payload.config.ts`, `next.config.ts`, `.env.example`. Create `scripts/set-password.ts`, `tests/int/set-password.test.ts`.

**Produces:** `setPassword(payload: Payload, email: string, password: string): Promise<'created' | 'updated'>`, and a working preview address.

- [ ] **Step 1: Justin sets up the accounts:** the GitHub repo `jasooh/portfolio-v.4` exists already, but is public, so ask Justin whether to make it private; a Neon project on Postgres 17 with branches `main`, `preview` and `dev`; a Vercel Hobby project linked to the repo; two Blob stores, live and test. Justin enters `DATABASE_URL`, `PAYLOAD_SECRET` and `BLOB_READ_WRITE_TOKEN` in Vercel, with different values for Production and Preview, and puts the `dev` ones in `.env.local`. Vercel's login protection stays on for previews.
- [ ] **Step 2: Write the failing test.**

```ts
it('creates the account when there is none', async () => {
  expect(await setPassword(payload, email, 'a-long-password-1')).toBe('created')
})
it('updates the password and unlocks a locked account', async () => {
  expect(await setPassword(payload, email, 'a-long-password-2')).toBe('updated')
  await expect(login(email, 'a-long-password-2')).resolves.toBeDefined()
})
it('refuses a password under 14 characters')
it('refuses a second email once an account exists')
```

- [ ] **Step 3: Implement `setPassword`** and a command that asks for the email and password without showing the password. Run with `npm run payload run scripts/set-password.ts`. Expected: tests pass.
- [ ] **Step 4: Add Blob.** `vercelBlobStorage` for `media` and `documents`, each with `disablePayloadAccessControl: true` so pictures load straight from Blob. Options: `clientUploads: true`, `alwaysInsertFields: true`, and `addRandomSuffix: true`, because `dev` and `preview` share a store and could otherwise overwrite each other's files. In `next.config.ts`, allow the Blob host in `images.remotePatterns` and set `deviceSizes: [640, 1080, 1920]`, `imageSizes: [96, 384]`. Also send `X-Robots-Tag: noindex` on every `*.vercel.app` address: once `main` is deployed, that address is public before launch. Create a migration.
- [ ] **Step 5: Create Justin's account before anything is public.** Payload lets the first visitor to `/admin` register if there's no account. Justin runs `set-password` against `preview` and `main` before the first deploy to each.
- [ ] **Step 6: Push and open a pull request** (with Justin's OK). Expected: checks pass, and the build log shows the migration ran before `next build`.
- [ ] **Step 7: Check it by hand on the preview.** Sign in, upload a 9 MB JPEG and a PDF, and confirm the page sends `noindex` and each address is on `blob.vercel-storage.com` and opens. Try an 11 MB picture. Expected: refused with the 10 MB message. If the large file reaches Blob before being refused, delete it in a hook and add a test.
- [ ] **Step 8: Commit** `feat: blob uploads and account script`.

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

### Task 4: Backups that are proven to restore

Done early because it needs only the database from Task 2, and because Neon's free plan keeps just 6 hours of history.

**Files:** Create `.github/workflows/backup-database.yml`, `.github/workflows/backup-files.yml`, `scripts/backup-files.ts`, `scripts/restore.ts`, `docs/restore.md`. Test `tests/int/backup-files.test.ts`.

**Produces:** `backupFiles(databaseUrl: string, blobBaseUrl: string, outDir: string): Promise<{ saved: number; failed: string[] }>`

- [ ] **Step 1: Justin makes the keys.** Install `age` and the Postgres 17 command line tools (with Justin's OK), and run `age-keygen`. The private key goes in Justin's password manager. GitHub gets the plain setting `BLOB_BASE_URL` and two secrets: `BACKUP_PUBLIC_KEY`, and `BACKUP_DATABASE_URL` for a Neon role on `main` that can only read.
- [ ] **Step 2: Write the failing test** against a small local file server.

```ts
expect(await backupFiles(databaseUrl, serverUrl, dir)).toEqual({ saved: 2, failed: [] })
// one file missing: still saves the rest, lists the missing one, and the command exits with code 1
```

- [ ] **Step 3: Implement.** It reads `prefix` and `filename` from `media` and `documents` and adds them to the store's public address, because Payload may work out `url` on read instead of storing it. GitHub never needs the Blob key. Run the test. Expected: PASS.
- [ ] **Step 4: Add the two workflows,** both also startable by hand. Database: Mondays 08:00 UTC, `pg_dump --format=custom` with version 17 tools, piped straight into `age`, kept 90 days. Files: 1st of the month 09:00 UTC, tar piped into `age`, kept 62 days, so about two copies exist. Set `pipefail`, and fail if the output is under 1 KB, so an empty backup can't pass.
- [ ] **Step 5: Write `restore.ts` and `docs/restore.md`.** `restore.ts <file> <target url>` unlocks and restores a copy. It refuses a target that already has tables, so it can't overwrite the live site.
- [ ] **Step 6: Do a real restore.** Run the backup by hand, download it, and restore it into an empty Neon branch. Expected: row counts for `users` and `media` match `main`. Write the date and result in `docs/restore.md`, then delete the test branch.
- [ ] **Step 7: Commit** `feat: encrypted backups with a tested restore`.

GitHub runs scheduled jobs only from `main`, so merge Tasks 1 to 4 (with Justin's OK) once they pass.

---

### Task 5: Everything Justin can edit

**Files:** Create `src/collections/{Jobs,Projects}.ts`, `src/globals/{Site,More}.ts`, `src/fields/{validate,details}.ts`. Test `tests/unit/validate.test.ts`, `tests/int/collections.test.ts`.

**Consumes:** `isMonth`, access rules, `media`, `documents`.

**Produces:** these exact field names, which Tasks 6 and 7 rely on.

| Where | Fields |
|---|---|
| `jobs` | `company`, `shortName`, `slug`, `role`, `start`, `end`, `summary`, `stack` (text, many), `picture`, `details` |
| `projects` | `name`, `shortName`, `slug`, `year` (number), `summary`, `stack`, `picture`, `links[]{label,url}`, `details`; `orderable: true` |
| `site` | `name`, `phrases[]{text}`, `status`, `currently`, `email`, `github`, `linkedin`, `webring`, `resume` (to `documents`), `searchTitle`, `searchDescription` |
| `more` | `blurb`, `stats[]{value,label}`, `stack[]{group,items}`, `showCommits`, `showSpotify` |

Validators, each returning `true` or a message: `validateMonth`, `validateEnd(end, start)`, `validateUrl`, `validateSlug`. Also `toSlug(name: string): string`.

- [ ] **Step 1: Write the failing tests.**

```ts
expect(toSlug('Caution Tape Robotics')).toBe('caution-tape-robotics')
expect(toSlug('Café & Co.')).toBe('cafe-co')
expect(validateUrl('https://example.com')).toBe(true)
expect(validateUrl('example.com')).toBe('Start the address with https://')
expect(validateUrl('javascript:alert(1)')).toBe('Start the address with https://')
expect(validateEnd('2025-01', '2025-05')).toBe("The end month can't be before the start month.")
expect(validateMonth('Jan 2026')).toBe('Write the month like 2026-01.')
// collections.test.ts
it('refuses publishing a job without a summary, but saves it as a draft')
it('refuses a 13 character short name, a 141 character job summary and a 161 character project summary')
it('refuses two jobs with the same slug')
it('refuses a fourth project link and a ninth fun stat')
it('hides drafts and old versions from visitors')   // find and findVersions, overrideAccess: false
it('keeps 10 versions of a job')                    // save 12 times, expect 10
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Jobs and projects use `versions: { drafts: true, maxPerDoc: 10 }`, `read: publishedOrSignedIn` and `readVersions: signedIn`. The slug fills from the name only when it's empty, so renaming a company never breaks a shared link. Every limit has an `admin.description` that explains why it exists. The short name one says: `12 characters at most. Words over 10 letters may be cut on phones.`
- [ ] **Step 4: Set up rich text** in `details.ts`: `lexicalEditor` with exactly headings (h3, h4), bold, italic, links (using `validateUrl`), bulleted and numbered lists, and blocks `picture {image, caption}`, `picturePair {left, right, caption}`, `quote {text}`, `code {language, code}`. Remove every other default feature.
- [ ] **Step 5: Create the migration, run all tests.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: jobs, projects and settings`.

---

### Task 6: Plain data for the site, rebuilt on save

**Files:** Create `src/lib/content.ts`, `src/lib/types.ts`, `src/hooks/revalidate.ts`, `src/app/(site)/preview/route.ts`. Modify the collections and globals to use them. Test `tests/int/content.test.ts`, `tests/int/revalidate.test.ts`.

**Produces:**

```ts
export type Picture = { url: string; width: number; height: number; alt: string; focalX: number; focalY: number }
export type Job = { slug: string; company: string; shortName: string; role: string; start: Month; end: Month | null; summary: string; stack: string[]; picture: Picture | null }
export type Project = { slug: string; name: string; shortName: string; year: number; summary: string; stack: string[]; picture: Picture | null; links: { label: string; url: string }[] }
export type SiteInfo = { name: string; phrases: string[]; status: string | null; currently: string | null; email: string | null; github: string | null; linkedin: string | null; webring: string | null; hasResume: boolean; searchTitle: string; searchDescription: string }
export type More = { blurb: string | null; stats: { value: string; label: string }[]; stack: { group: string; items: string[] }[]; showCommits: boolean; showSpotify: boolean }

getJobs(): Promise<Job[]>                 // newest first
getProjects(): Promise<Project[]>         // Justin's order
getSite(): Promise<SiteInfo>              // currently already worked out
getMore(): Promise<More>
getJobDetails(slug: string, draft: boolean): Promise<{ job: Job; body: SerializedEditorState | null } | null>
getProjectDetails(slug: string, draft: boolean): Promise<{ project: Project; body: SerializedEditorState | null } | null>
getResumeUrl(): Promise<string | null>
```

- [ ] **Step 1: Write the failing tests.**

```ts
it('returns published jobs only, newest first')
it('returns projects in dragged order')
it('returns picture: null after the picture is deleted, and still returns the job')
it('returns null for an unknown slug, and for a draft unless draft is true')
it('leaves out empty stack groups and blank phrases')
it('returns usable defaults when nothing has been filled in')  // name '', phrases [], no throw
// revalidate.test.ts, with next/cache mocked
it('rebuilds after publish, unpublish, delete of a published item, and saving a setting')  // revalidatePath('/', 'layout')
it('does not rebuild when only a draft is saved')
it('does not rebuild when context.skipRebuild is true')        // used by scripts
```

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Reads use `overrideAccess: false` unless `draft` is true, so a mistake here can't leak a draft. Wrap reads in React `cache`.
- [ ] **Step 4: Add draft preview.** `/preview?type=work|projects&slug=` checks the Payload login with `payload.auth`, turns on Next's draft mode, and redirects to the item. Anyone else gets 401. An unknown `type` gets 400, so it can't redirect elsewhere. Set `admin.preview` on both collections. Test all three outcomes.
- [ ] **Step 5: Run all tests.** Expected: PASS. **Commit** `feat: site data, rebuild on save, draft preview`.

---

### Task 7: The current site's content, moved over

**Files:** Create `scripts/seed.ts`, `scripts/seed/content.ts`, `scripts/seed/files/`. Test `tests/int/seed.test.ts`.

**Produces:** `seed(payload: Payload): Promise<{ created: string[]; skipped: string[] }>`

- [ ] **Step 1: Collect the content** from `https://justin-abuyuan.xyz/` and the mockup into `content.ts`: 5 jobs, 3 projects, stats, stack, links, resume and pictures. Leave out the mockup's placeholder jobs, grey "your image" boxes and stand-in pictures (Spec §13). Leave out Jitto's "load time ↑ 20%" line, and list it with the open items the script prints.
- [ ] **Step 2: Write the failing test.**

```ts
const first = await seed(payload)
expect(first.created).toEqual(expect.arrayContaining(['jobs/carta', 'jobs/jitto', 'projects/intro-hub']))
await payload.update({ collection: 'jobs', where: { slug: { equals: 'carta' } }, data: { summary: 'My edit.' } })
const second = await seed(payload)
expect(second.created).toEqual([])
expect((await getJobs()).find(j => j.slug === 'carta')?.summary).toBe('My edit.')
```

- [ ] **Step 3: Implement.** Existing slugs are skipped, never overwritten. A setting is filled only while its main field is empty (`site.name`, `more.blurb`). Drafted text that Justin hasn't approved is saved as a draft, not published. Pass `context: { skipRebuild: true }`.
- [ ] **Step 4: Run the tests.** Expected: PASS. Then run it on `dev`, check it in `/admin`, and run it on `preview`.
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
- [ ] **Step 3: Write the failing browser tests,** run at 1440×820 and 375×812 against a production build with seeded test data. Nothing here may use the real `dev`, `preview` or `main` database.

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
test('/admin and /api are blocked in robots.txt, and /admin sends noindex')
test('/resume.pdf redirects to the newest file, and gives 404 when there is none')
```

- [ ] **Step 4: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 5: Build the layout and sections.** The layout renders the menu and all sections, then `{children}`. `/` renders nothing extra. Set `revalidate = 21600`, so the "currently" line and future jobs update without a save. Unknown slugs call `notFound()`.
- [ ] **Step 6: Build the details behaviour.**
  - `OpenLink` is a Next `Link` with `scroll={false}`. It records its `id` in a React context held by the layout.
  - Neighbour links use `replace`, so history holds one entry for the details, however many are visited.
  - Closing calls `router.back()` if the context says it was opened from the scroll. Otherwise it goes to `/#<kind>-<slug>` with `replace`.
  - While open, the scroll behind is `inert`, and focus starts on the title.
- [ ] **Step 7: Add the rest.** `RichText` renders the four blocks, and skips a picture that no longer exists. `/resume.pdf` is a 307 redirect with `Cache-Control: no-store`, so a new resume shows at once. Each page has its own title and description.
- [ ] **Step 8: Run every check:** `npm test`, `npm run test:e2e`, `npm run typecheck`, `npm run lint`. Expected: all pass. Add `test:e2e` to `checks.yml`.
- [ ] **Step 9: Commit** `feat: scroll page and shareable details`.

---

### Task 9: Justin tries it

- [ ] **Step 1: Deploy to the preview link** (with Justin's OK to push) and run `trail check`.
- [ ] **Step 2: Justin does this without help:** adds a job as a draft, previews it, publishes it, sees it on the page, changes the "currently" line, uploads a new resume, reorders projects, and opens a shared link on a phone. Expected: every step works, and nothing needs explaining. Reword any field description that caused a question.
- [ ] **Step 3: Write plan 2** from what now exists.
