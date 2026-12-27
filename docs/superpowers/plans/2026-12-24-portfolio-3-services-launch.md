# Portfolio Plan 3: Services and Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the two live data blocks to More (weekly GitHub commits, last-played Spotify song), then visitor counts, link previews and search, a README, and launch on the real domain. **No Redis and no database** (Justin's decision, 24 Dec 2026, amending architecture sections 6, 8, 9 and 15).

**Architecture:** Outside services are read on the server through Next's own data cache, which already refreshes on a schedule and keeps the last good copy when a refresh fails. A service that has never answered hides its block. Spotify's long-lived login is one secret in Vercel's settings, made once on Justin's computer by a small script. Plan 2's sections stay as they are: `More` gains two optional blocks in the mockup's `weeks` commits look and Spotify look.

**Tech Stack:** Next.js 16.5.3 (route handlers, ISR, data cache), plain `fetch` to GitHub GraphQL and the Spotify Web API, `next/og` for preview images, a Node script for the Spotify login, Vitest, Playwright. **No new packages planned**; if a task finds it needs one, stop and ask Justin first.

**Spec:** `docs/2026-12-22-portfolio-architecture.md` (sections 6 Outside services, 10 Quality targets and search, 14 Launch, with the amendment at the top of section 6). Looks come from `reference/mockup/index.html` (commits CSS lines 165 to 171 and script 534 to 543, Spotify CSS 182 to 184 and markup 371 to 373); the mockup wins on looks. Plans 1 and 2 are in this folder. Read `docs/HANDOFF.md` first (the scroll-animation rules and watch items apply here too).

## Global Constraints

- CLAUDE.md applies: ask Justin before pushing, installing, or creating anything on GitHub, Vercel, Sanity or Upstash (none is needed now); the repo is public, so no keys, passwords or `.env` files are ever committed and Justin types keys in himself; headings ALL CAPS and other text lowercase with periods, in CSS only; keep `.env.example` current (names only, one-line comment) and tell Justin what to put in `.env.local`.
- **A visitor never sees an error, a spinner that never ends, or an empty box.** If a service has never answered, that block is simply not there (and, if it was the only content of More, so is the section, its band and nothing else breaks).
- Tokens and secrets never reach the browser, logs, error messages or responses. `/api/song` returns only the fields of `Song` (below).
- `/api` and `/studio` stay disallowed in `robots.ts`. Sections never import `sanity`, `next-sanity` or `@sanity/*`; they receive plain data. No section adds its own scroll listener or `IntersectionObserver` (use `data-reveal`, `data-scrub`, `subscribeScrub`, or extend `src/lib/triggers.ts` with tests).
- Tailwind v4 conventions from plan 2 (named classes in `src/styles/shapes.css` with a one-line comment, no `@apply`, no unexplained `!important`). Reduced motion and JavaScript-off versions are built with each block. Animate only `transform`, `opacity`, `clip-path`.
- Quality targets stay green: home first-load JavaScript under 170,000 B by the shared helper in `tests/e2e/helpers.ts` (150.8 KB now; each task states what it adds), layout shift under 0.1 including wheel scrolling, LCP test under 2.5 s, axe clean on every page kind at both sizes.
- Tests never call GitHub, Spotify or Sanity. Unit tests inject a fake `fetch`. The browser suite keeps `CONTENT_SOURCE=fixture`, which also serves fixture commits and songs.
- With no key set, production hides the block; any other environment (previews, Justin's computer) shows sample data from `src/lib/sample.ts` unless the key is set there too. Keys go in Vercel's Production environment only unless Justin chooses otherwise.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

Input classes the spec implies but no task tests by default. Each has a test in the task named in brackets.

1. **GitHub token expired, revoked or rate-limited, or private contributions off** [Task 2]: the block keeps the last good copy or hides; never zero bars, never an error. A fresh account with fewer than 26 weeks, a year with zero contributions, one huge week.
2. **Spotify:** no Premium or no recent plays; the last item is a podcast episode or local file; a track with no cover, a 60-character title with no spaces; the refresh token revoked (`invalid_grant`); Spotify slow or answering 429 [Tasks 4 and 6].
3. **A refresh that fails after a good one** (the point of the data cache): old data keeps showing; a brand-new deploy with the service down hides the block and the page still renders [Task 1].
4. **Time:** "hours ago" at 0 minutes, 59 minutes, 47 hours and 3 days; month names at the new year and across a time zone (stored dates are UTC; only "ago" uses the visitor's clock) [Tasks 2 and 6].
5. **Abuse and leaks:** `/api/song` hammered by a script (shared 5-minute cache, no upstream call per request); secrets in error bodies; the local login script never writes the token to a file or the repo [Tasks 4 and 5].

## Decisions that need Justin before the tasks that use them

| When | What Justin provides or confirms |
|---|---|
| Before Task 2 | A GitHub token with only `read:user`, and private contributions turned on in the GitHub profile |
| Before Task 4 | A Spotify developer app (client id and secret), confirmation that the account has Premium, and `http://127.0.0.1:8888/callback` registered as a redirect address in that app (Spotify refuses `localhost`) |
| Before Task 8 | The real domain's address (assumed `https://justin-abuyuan.xyz`) |
| Before Task 10 | Everything under "Before launch" in `docs/HANDOFF.md` |

---

### Task 1: Cached service reads (spike, then helper)

**Files:** Create `src/lib/service.ts`, `src/lib/sample.ts`, `tests/unit/service.test.ts`, `tests/e2e/service-cache.spec.ts` (if the spike needs a running build), a short note in `docs/HANDOFF.md`.

**Interfaces:** Produces `cachedService<T>(key: string, load: () => Promise<T>, seconds: number): () => Promise<T | null>`. It wraps Next's data cache (`unstable_cache`, or `'use cache'` with `cacheLife` if that is what Next 16.5.3 documents for route-handler data) with `revalidate: seconds` and tag `key`. `load` throws on any failure. The returned function never throws: it returns the cached value, or `null` when there is none and `load` failed. Produces `sampleCommits` and `sampleSongs` used outside production.

- [ ] **Step 1: Spike (do first, report the result).** Prove with a real `next build` + `next start` against a local fake upstream (a tiny http server the test starts) which of these holds for 16.5.3: (a) after one good load, a later refresh whose `load` throws keeps serving the old value; (b) it serves `null` after the failure. Both are acceptable (Review Focus 3), but the plan's wording and the README must say which is true. Also prove that a failure at build time (no cached value) yields `null` and the page still builds. If neither a Next API keeps the old value, say so and keep (b); do not add a store.
- [ ] **Step 2: Tests (RED).** Unit with a fake clock/loader: first success returns the value; later failure returns the earlier value if Step 1 says (a) or `null` if (b); never throws; a loader that returns the wrong shape (guarded by a caller-supplied `isValid`) counts as a failure; a loader that hangs past 5 s (`AbortSignal.timeout(5000)` in the callers) is a failure.
- [ ] **Step 3: Implement.** Commit `feat: cached reads for outside services`.

### Task 2: GitHub commits data

**Files:** Create `src/lib/contributions.ts`, `src/lib/github.ts`, `tests/unit/contributions.test.ts`, `tests/unit/github.test.ts`. Modify `src/lib/content.ts` (or a new `src/lib/services.ts`), `tests/fixtures/content.ts`, `.env.example`.

**Interfaces:**
- `type Commits = { total: number; weeks: { start: string; total: number }[]; months: { month: string; total: number }[]; sentence: string }`; `start` is a UTC date `YYYY-MM-DD`; `months` are the last 12 calendar months (`month` = `YYYY-MM`).
- Pure, in `contributions.ts`: `toCommits(calendar: GithubCalendar): Commits | null` (null when the total is 0); `lastWeeks(weeks, n: number)`; `busiestWeek(weeks): number` (index of the largest, ties pick the latest); `commitSentence(total, months): string`.
- `commitSentence` (architecture section 6): `"<total> contributions in the last 12 months"`, plus `", most of them in <Month>"` when the busiest month holds more than half of the total, else `", most of them in <Month> and <Month>"` when the two busiest together hold more than half (named in calendar order, ties go to the earlier month), else nothing; always ends with a full stop; `"1 contribution"` when the total is 1. Month names are English full names from the UTC month.
- `github.ts`: `fetchCalendar(token, fetchImpl)` posts GraphQL `viewer { contributionsCollection { contributionCalendar { totalContributions weeks { firstDay contributionDays { date contributionCount } } } } }` to `https://api.github.com/graphql` with `Authorization: Bearer <GITHUB_TOKEN>` and a 5 s timeout; returns the calendar or throws on a non-200, an `errors` array, or missing data.
- `getCommits(): Promise<Commits | null>` = `cachedService('commits', …, 21600)` (the home page already refreshes every six hours); fixture builds return fixture commits; outside production without a token, `sampleCommits`; in production without a token, `null`.

- [ ] **Step 1: Tests (RED).** `commitSentence(764, …)` with October and November over half reads `764 contributions in the last 12 months, most of them in October and November.`; one month over half names only it; a spread with no majority gives only the first clause; total 1 is singular; total 0 gives `null` from `toCommits`; fewer than 26 weeks returns what exists; `busiestWeek` ties pick the latest; `lastWeeks` slices the end for 26 and 16. `github.ts`: 401, 403 with a rate-limit body, a GraphQL `errors` array, a timeout and a body with no `viewer` all throw; the token never appears in a thrown message.
- [ ] **Step 2: Implement.** Add `GITHUB_TOKEN` (scope `read:user` only) to `.env.example`; tell Justin where to put it.
- [ ] **Step 3: Run checks. Commit** `feat: github contributions as plain data`.

### Task 3: Commits block (the mockup's `weeks` chart)

**Files:** Create `src/sections/Commits.tsx`, `src/sections/CommitsTip.tsx` (small client part), `tests/e2e/commits.spec.ts`. Modify `src/sections/More.tsx`, `src/styles/shapes.css`, `src/app/(site)/layout.tsx`, `tests/fixtures/content.ts`, `src/app/(site)/%5F%5Fmore/page.tsx` (add `commits=…` switches).

**Interfaces:** `Commits({ commits })` renders inside `More`, between the stats and the stack: an `h3` "Commits" (`tall`), the sentence, the chart, and the link "See my GitHub" (to `site.github`, hidden when empty). `hasMore(more, commits)` is also true when `more.showCommits && commits`.

Look (mockup CSS 165 to 171, script 537): the last 26 weeks (16 under 800 px wide), bars skewed -11° from a baseline rule, grey `#d8dbdf`, empty weeks dim `#4a4e56` at 3 px, the busiest week red with the label `<n> in one week` above it in League Gothic, hover turns a bar white and shows a tip "Week of <date>: <n> contributions", month names under the bars on the first full week of the month. The server markup is the whole chart (bars as `div`s with `--h`, and a visually hidden table of the 12 monthly totals with a caption); only the tip is client code. The bars grow in once at threshold 0.35 as a `data-reveal` run-to-completion effect (transform only) and are static under reduced motion and without scripts.

- [ ] **Step 1: Tests (RED), e2e at both viewports:** 26 bars on desktop and 16 on phones; exactly one red bar carries `<n> in one week` and it is the fixture's busiest; the hidden table has 12 rows and is readable by a screen reader (not `display:none`); with `showCommits` false or no commits data the block and its heading disappear and the section keeps its other parts (and with only commits, the section still shows); the sentence matches the fixture; hover shows the tip with the right week; no sideways scroll at 375; axe clean (the red label contrast, the bars decorative and `aria-hidden`); reduced motion shows the final bars at once; JS off shows the chart without the tip; layout shift under 0.1 on wheel scrolling through More; the first-load JavaScript growth is reported (the tip is lazy).
- [ ] **Step 2: Implement** markup, CSS and the lazy tip. The 16-week phone cut is done in CSS (hide the first 10 bars and set the axis `--c`), not measured in JavaScript.
- [ ] **Step 3: Screenshots** at both viewports beside the mockup's `weeks` view; state the match.
- [ ] **Step 4: Run all checks. Commit** `feat: weekly commits chart`.

### Task 4: Spotify data and `/api/song`

**Files:** Create `src/lib/spotify.ts`, `src/app/api/song/route.ts`, `tests/unit/spotify.test.ts`, `tests/unit/song-route.test.ts`. Modify `.env.example`.

**Interfaces:**
- `type Song = { title: string; artist: string; cover: string | null; url: string; playedAt: string }` (`playedAt` is ISO UTC). `type Songs = { current: Song | null; before: Song[] }` with at most 4 in `before`.
- `toSongs(recentlyPlayed: unknown): Songs` (pure): keeps tracks only (skips episodes and local files with no Spotify URL), drops consecutive repeats of one track, joins artist names with `, `, picks the 300 px cover (or the nearest size), `null` cover when none; an empty or malformed payload gives `{ current: null, before: [] }`.
- `getSongs(): Promise<Songs | null>` = `cachedService('songs', …, 300)`. `load` exchanges `SPOTIFY_REFRESH_TOKEN` for an access token (`POST https://accounts.spotify.com/api/token`, Basic auth from `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`, 5 s timeout), calls `GET https://api.spotify.com/v1/me/player/recently-played?limit=10`, and throws on any failure including `invalid_grant` and 429. Without the three variables: sample songs outside production, `null` in production. Fixture builds return fixture songs.
- `GET /api/song`: public, read-only, returns `Songs` as JSON with `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600`; always HTTP 200 (`{"current":null,"before":[]}` when there is nothing); the body has no field other than those of `Song`.

- [ ] **Step 1: Tests (RED):** `toSongs` skips a podcast episode and a local file, collapses a track played twice in a row, caps `before` at 4, survives a missing cover, a missing artist array and a 100-character title; a refresh answering 400 `invalid_grant` and one answering 429 both make `load` throw (and `getSongs` returns what Task 1's rule says); the route body with nothing available is exactly `{"current":null,"before":[]}`; the response (headers and body) contains none of the strings `access_token`, `refresh_token`, the client secret or the refresh token (inject distinctive fake values and search); the route sets the shared cache header, so a script hitting it does not reach Spotify more often than once per window.
- [ ] **Step 2: Implement.** Add `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` to `.env.example` (comments: the third is made by `npm run spotify:login`, Task 5).
- [ ] **Step 3: Run checks. Commit** `feat: last played song`.

### Task 5: Spotify login script

**Files:** Create `scripts/spotify-login.ts`, `tests/unit/spotify-login.test.ts`, a section in `README.md` (Task 9) later. Modify `package.json` (`"spotify:login": "node --env-file-if-exists=.env.local --import=tsx/esm scripts/spotify-login.ts"`), `.env.example`.

**Interfaces:** Run on Justin's computer only: `npm run spotify:login`. It reads `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` from `.env.local`, starts a one-shot HTTP server on `127.0.0.1:8888`, prints the Spotify authorise address (scope `user-read-recently-played`, a random `state`) for Justin to open, receives `/callback?code&state`, checks `state`, exchanges the code, and **prints the refresh token once in the terminal** with the exact instruction to paste it into Vercel's Production environment as `SPOTIFY_REFRESH_TOKEN` and redeploy. It writes the token to no file, the repo or logs, then shuts the server down. A wrong or missing `state`, an error from Spotify, or a timeout after 5 minutes prints a plain message and exits non-zero. No visitor-facing route is added.

- [ ] **Step 1: Tests (RED)** for the pure parts (`buildAuthorizeUrl`, `parseCallback(url, expectedState)`, `exchangeBody`): the address carries the right client id, scope, redirect and state; a mismatched state is refused; an error parameter is refused; the token exchange body is correct; nothing is written to disk (assert the module has no `fs` write by injecting a fake file API that fails the test if called).
- [ ] **Step 2: Implement; try it for real with Justin** (his terminal and his Spotify; the agent never sees the token). Commit `feat: spotify login script`.

### Task 6: Spotify block (the mockup's look)

**Files:** Create `src/sections/Song.tsx`, `src/sections/SongLive.tsx` (client), `src/lib/ago.ts`, `tests/unit/ago.test.ts`, `tests/e2e/song.spec.ts`. Modify `src/sections/More.tsx`, `src/styles/shapes.css`, `src/lib/triggers.ts` only if needed, `next.config.ts` (allow the cover host `i.scdn.co`, or a plain `img` with a fixed size), fixtures, the `/__more` test page.

**Interfaces:** `ago(playedAt: string, now: number): string` returns `just now` under 1 minute, `N minute(s) ago` under 60 minutes, `N hour(s) ago` under 48 hours, else `N day(s) ago`; singular for 1; a time in the future returns `just now`. `Song({ songs })` renders only when `more.showSpotify` and `songs.current`: the cover with the slanted clip (mockup `.song img`, polygon `19.4% 0, 100% 0, 80.6% 100%, 0 100%`), "Last played on Spotify, <ago>.", the title in the wide font, the artist, "Open in Spotify" (opens `current.url`, `rel="noopener noreferrer"`), and "Before that" with the four earlier songs as `title artist`. Spotify is named beside the cover and the cover links to the song (their brand rules). It renders on the server from `getSongs()`; `SongLive` refreshes from `/api/song` when the block is near the screen (visibility through the shared mechanism, never its own observer) and computes "ago" in the browser; if the fetch fails it keeps what is on screen. Phones stack the block as in the mockup (cover 72vw). `hasMore` stays as in Task 3 (Spotify alone keeps the section when `songs.current` exists).

- [ ] **Step 1: Tests (RED):** `ago` at 0 s, 59 s, 60 s, 59 minutes, 60 minutes, 47 hours, 48 hours, 5 days and a future time. e2e at both viewports: renders from fixture songs with the right text; "Before that" shows 4 items; a 60-character no-space title and artist wrap inside their column with no sideways scroll at 375; no cover shows no empty frame; `showSpotify` false or no songs hides the block and leaves no gap; the refresh happens once when near the screen (count requests to `/api/song`, answered by a route stub) and a failing `/api/song` keeps the saved text; reduced motion and JS off (state the exact no-JS wording of the "ago" line in the test); axe; layout shift under 0.1 including when the refreshed song replaces the first.
- [ ] **Step 2: Implement; screenshots** at both viewports beside the mockup. **Commit** `feat: spotify block`.

### Task 7: Visitor counts

**Files:** Create `src/sections/Analytics.tsx`. Modify `src/app/(site)/layout.tsx`, `tests/e2e/budget.spec.ts`, `docs/HANDOFF.md`.

**Interfaces:** Vercel Web Analytics: no cookies, no banner. Prefer the plain script Vercel documents (`/_vercel/insights/script.js` via `next/script` `strategy="afterInteractive"`, with the `window.va` queue stub) over the `@vercel/analytics` package to keep the budget; if the package is the only reliable way, stop and ask Justin before installing. Mounted only when `process.env.VERCEL_ENV === 'production'`; never on `/studio`, in fixture builds, on previews or on `/__*` pages. Each job and project already has its own address, so page views are enough.

- [ ] **Step 1: Tests (RED):** the script is absent in the fixture build, on the Studio route and on every `/__*` page; a unit test of the component with `VERCEL_ENV=production` shows it renders the script exactly once; the script is not in the first-load JavaScript the budget test measures, and the budget still passes; the page sets no cookie (`context.cookies()` is empty after load).
- [ ] **Step 2: Implement.** Tell Justin to turn on Web Analytics in the Vercel project settings (his click). Commit `feat: visitor counts`.

### Task 8: Link previews, search and structured data

**Files:** Create `src/app/sitemap.ts`, `src/app/opengraph-image.tsx`, `src/app/(site)/work/[slug]/opengraph-image.tsx`, `src/app/(site)/projects/[slug]/opengraph-image.tsx`, `src/lib/seo.ts`, `src/sections/JsonLd.tsx`, `tests/unit/seo.test.ts`, `tests/e2e/seo.spec.ts`, League Gothic font files for the images under `src/app/og-fonts/` (OFL). Modify `src/app/robots.ts`, `src/app/(site)/layout.tsx`, the two `[slug]/page.tsx` files, `.env.example` (`NEXT_PUBLIC_SITE_URL`).

**Interfaces:** `metadataBase` from `NEXT_PUBLIC_SITE_URL`; every address has its own title, description, canonical URL and Open Graph and Twitter card data (work and project pages use company or name plus role or year, and the stored summary; `/` uses the site's search title and description). `next/og` `ImageResponse` makes a 1200×630 image in the site's style (black, the slanted red cut, the name in League Gothic, no remote pictures so the image never fails). `sitemap.ts` lists `/` and every published job and project address with `lastModified` from the document's update time; `/studio`, `/api`, the `/__*` pages and `/resume.pdf` are not listed. `robots.ts` keeps its disallows and adds the sitemap line. `JsonLd` writes one `Person` object (`name`, `jobTitle` from the newest role, `url`, `sameAs` = GitHub and LinkedIn when set, no email) on `/`, escaped so a `<` in content cannot close the script.

- [ ] **Step 1: Tests (RED):** pure `seo.ts` helpers (title and description trimming to sensible lengths, never empty, normal capitals kept); e2e at both viewports: `/`, a job and a project each have one `<title>`, one `description`, one canonical, `og:title`, `og:description`, `og:image`; the image URLs answer 200 with `image/png` at the right size; the sitemap lists exactly the fixture's addresses and no `/__*`; `robots.txt` has the sitemap line and the disallows; JSON-LD parses, has the expected keys and no email, and a name containing `</script>` stays inert; an unknown slug is `noindex` in the 404 style; a job with no picture and a 120-character summary still gives a valid image.
- [ ] **Step 2: Implement. Commit** `feat: link previews, sitemap and structured data`.

### Task 9: README, a service check, and CI leftovers

**Files:** Create `README.md`, `.github/workflows/service-check.yml`, `.github/dependabot.yml`. Modify `.github/workflows/checks.yml`, `docs/HANDOFF.md`.

- [ ] **Step 1: README** (one page, plain words): what the site is, how to run it, how Justin edits content (jobs, projects, settings, drafts, preview, publish), how to make a new Spotify login (`npm run spotify:login`, paste into Vercel, redeploy; do this when the song block disappears, and set a calendar reminder at five months because Spotify logins last about six), how to restore a backup (link to `docs/restore.md`), every environment variable name and where each lives (Vercel, `.env.local`, GitHub), the note that scheduled backups and the service check pause after 60 days without repo activity, and what to do when GitHub or Spotify stops updating.
- [ ] **Step 2: Service check** (replaces the old status page): a weekly GitHub Action (Mondays) that fetches `<SITE_URL>/api/song` and the home page from the live site and fails (so GitHub emails Justin, as it does for failed backups) when `current` is `null` or the home page has no commits block marker while `showCommits` is on. `SITE_URL` is a repository variable Justin sets; nothing secret is used. It must not fail while the live site is not set up yet (skip with a clear message when `SITE_URL` is empty).
- [ ] **Step 3: CI.** Upload Playwright traces and the report as an artifact when the suite fails; cancel superseded runs with a `concurrency` group; run on `pull_request` only for `main` so a branch with an open pull request does not run twice; keep actions pinned to commit SHAs. Add `dependabot.yml` for npm and GitHub Actions (weekly, grouped, title prefix `chore:`).
- [ ] **Step 4: Small leftovers from plan 2** still open then: the fourth and fifth Escape-race edge tests found in the final review (Escape after a failed move; Escape then a second arrow) and per-label minimums in `MOCKUP_LABELS`. Skip any that Justin's decisions made moot, and say so.
- [ ] **Step 5: Commit** `docs: readme, service check, ci artifacts and dependency updates`.

### Task 10: Launch

Mostly Justin's hands. The agent prepares the checklist, runs every automated check, and does nothing on Vercel, Sanity, GitHub or the domain without Justin's explicit go-ahead for that step.

- [ ] **Step 1: Pre-flight (automated).** Full unit and browser suites green on `dev` in GitHub Actions; `npm run build` clean; the JavaScript, layout shift, LCP, axe and sweep checks green; `.env.example` complete against every `process.env` read in the code (a grep list in the report); no `__*` page reachable in a production build (curl each address against `next start` built without `CONTENT_SOURCE`); `robots.txt`, sitemap and previews correct.
- [ ] **Step 2: Content (Justin).** Publish the real drafts (keep "Black Magic II" as its short name: the limit is now 14 characters, alt text for pictures, the Jitto line, the blurb, the graduating year, the "currently" line, search title and description). Run the seed or enter content in `production` only on Justin's go-ahead. Confirm the email to show and picture permissions.
- [ ] **Step 3: Services (Justin).** Add every variable in `.env.example` that the live site reads to the Vercel Production environment (the report lists the names; Justin types the values); run `npm run spotify:login` once and paste the token into Vercel; turn on Web Analytics; set the `SITE_URL` repository variable for the service check; add the Sanity webhook for the live address and `production` dataset; register the Studio for the real domain. Confirm the commits chart and the song appear on the live domain.
- [ ] **Step 4: Backups.** Re-run the text and full backup workflows against the filled `production` dataset (the earlier "under 1 KB" failure was only the empty dataset); do the one real restore into an emptied `development` dataset following `docs/restore.md` and record it in its "Restore test log".
- [ ] **Step 5: Real devices (Justin).** The by-hand list in `docs/HANDOFF.md` ("Checks only a person can do"): real iPhone in Safari, real Android in Chrome, Firefox; list differences; each becomes a scoped fix commit before launch.
- [ ] **Step 6: Merge and domain.** Merge `dev` into `main` (Justin's go-ahead); freeze edits on the old site; move the domain to the new project (assumed `justin-abuyuan.xyz`); keep the old site and its content for 30 days at its own address; on the live domain check every address (`/`, each `/work/<slug>`, each `/projects/<slug>`, `/resume.pdf`, `/studio`, `/api/song`, a 404), the previews (paste links into a chat app), the editor, a publish that updates the live page without a deploy, and the service check workflow once by hand. If something is badly wrong, point the domain back to the old site.
- [ ] **Step 7: After launch.** Update `docs/HANDOFF.md`; note the date 30 days on when the old site can go; decide whether the repo stays public.

## Self-review notes

- **Spec coverage (with the amendment):** commits (section 6) Tasks 2 and 3; Spotify (section 6) Tasks 4 to 6, with the in-Studio Reconnect button, the Studio status page, Redis saved answers and login encryption replaced by Task 1's cache, Task 5's local script and Task 9's weekly service check (their cost: no live status page, a new Spotify login is a manual step about every six months, and a brand-new deploy with a service down hides the block until the next refresh); analytics (section 8) Task 7; search, previews, sitemap and structured data (section 10) Task 8; README (section 16) Task 9; hardening is in plan 2 and Task 9; launch (section 14) Task 10.
- **Names across tasks:** `cachedService` and `sampleCommits`/`sampleSongs` (Task 1) are used by Tasks 2, 4 and 6; `Commits` and `getCommits` (Task 2) by Task 3; `Songs`, `getSongs` (Task 4) by Task 6; `spotify:login` (Task 5) by the README (Task 9) and launch (Task 10).
- **Open risk, front-loaded:** whether Next keeps the old value after a failed refresh (Task 1 step 1). Either answer is acceptable; the README must state the one that is true.
