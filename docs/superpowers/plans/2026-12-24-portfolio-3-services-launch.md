# Portfolio Plan 3: Services and Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the two live data blocks to More (weekly GitHub commits, last-played Spotify song) with saved answers and a Studio status page, then analytics, link previews and search, a README, and launch on the real domain.

**Architecture:** Outside services are read on the server, never from the visitor's browser (except the song refresh). Every service answer goes through one helper that saves the last good answer in Upstash Redis and returns it when the service fails, so a visitor never sees an error. Plan 2's sections stay as they are: `More` gains two optional blocks whose look is the mockup's `weeks` commits chart and Spotify block. Keys live only in Vercel's settings and `.env.local`.

**Tech Stack:** Next.js 16.5.3 route handlers and ISR, Node `crypto` (AES-256-GCM), plain `fetch` to GitHub GraphQL, Spotify Web API and Upstash's REST API (**no new packages planned**; if a task finds it needs one, stop and ask Justin first), `next/og` for preview images, Sanity Studio custom tool for the status page, Vitest, Playwright.

**Spec:** `docs/2026-12-22-portfolio-architecture.md` (sections 6 Outside services, 8 Accounts, 9 Environments, 10 Quality targets and search, 14 Launch). Looks come from `reference/mockup/index.html` (commits CSS lines 165 to 171 and script 534 to 543, Spotify CSS 182 to 184 and markup 371 to 373); the mockup wins on looks. Plans 1 and 2 are in this folder. Read `docs/HANDOFF.md` first (the scroll-animation rules and watch items apply here too).

## Global Constraints

- Rules of CLAUDE.md apply: ask Justin before pushing, installing, or creating anything on GitHub, Vercel, Sanity or Upstash; the repo is public so no keys, passwords or `.env` files are ever committed; headings ALL CAPS and other text lowercase with periods, in CSS only; keep `.env.example` current (names only, one-line comment, tell Justin what to put in `.env.local`).
- **Saved-answer rule (architecture section 6):** if a service fails, show the saved answer; if there has never been one, hide that part. A visitor never sees an error, a spinner that never ends, or an empty box.
- Spotify and GitHub secrets, tokens and the Redis token never reach the browser, logs, error messages or responses. `/api/*` responses carry only what the page shows.
- Spotify's login is encrypted (AES-256-GCM, random 12-byte nonce, key from `SPOTIFY_TOKEN_KEY`) before it goes in Redis. The key is never in Redis.
- `/api` and `/studio` stay disallowed in `robots.ts`. Sections never import `sanity`, `next-sanity` or `@sanity/*`; they receive plain data. No section adds its own scroll listener or `IntersectionObserver` (use `data-reveal`, `data-scrub`, `subscribeScrub`, or extend `src/lib/triggers.ts` with tests).
- Tailwind v4 conventions from plan 2 (named classes in `src/styles/shapes.css` with a one-line comment, no `@apply`, no unexplained `!important`). Reduced motion and JavaScript-off versions are built with each block. Animate only `transform`, `opacity`, `clip-path`.
- Quality targets stay green: home first-load JavaScript under 170,000 B by the shared helper in `tests/e2e/helpers.ts` (150.8 KB now; each task states what it adds), layout shift under 0.1 including wheel scrolling, LCP test under 2.5 s, axe clean on every page kind at both sizes.
- Tests never call GitHub, Spotify, Upstash or Sanity. Unit tests inject a fake `fetch`. The browser suite keeps `CONTENT_SOURCE=fixture`, which also serves fixture commits and songs.
- Preview links and Justin's computer never touch the live Spotify login (Spotify only returns to registered addresses): they show sample commits and songs (`src/lib/sample.ts`) unless `VERCEL_ENV` is `production`.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

Input classes the spec implies but no task tests by default. Each has a test in the task named in brackets.

1. **GitHub token expired, revoked or rate-limited, or the profile has private contributions off** [Task 3]: saved answer, or the commits block hides; never zero bars, never an error. A fresh account with fewer than 26 weeks, a year with zero contributions, or one huge week.
2. **Spotify:** the owner has no Premium or no recent plays; the last item is a podcast episode or a local file; a track with no cover, a very long title (60+ characters, no spaces) or artist list; the refresh token revoked (`invalid_grant`); Spotify slow or answering 429 [Tasks 5 and 7].
3. **Redis down or empty** (first ever request, wrong credentials): the page still renders, the saved answer is simply absent [Task 1].
4. **Time:** "hours ago" at 0 minutes, 59 minutes, 47 hours and 3 days; month names at the new year and at a time zone boundary (use UTC for stored dates, the visitor's clock only for "ago") [Tasks 3 and 7].
5. **Abuse and leaks:** `/api/song` hammered by a script (shared 5-minute cache, no per-request upstream call); a malformed Spotify callback `code` or `state`; secrets in error bodies [Tasks 5 and 6].

## Decisions that need Justin before the tasks that use them

| When | What Justin provides or confirms |
|---|---|
| Before Task 1 | An Upstash Redis database added from Vercel's Marketplace (names of its environment variables are confirmed in Task 1) |
| Before Task 3 | A GitHub fine-grained or classic token with only `read:user`, and private contributions turned on in the GitHub profile |
| Before Task 5 | A Spotify developer app (client id and secret), confirmation that the account has Premium, and the app's redirect addresses registered: the live domain and `http://127.0.0.1:3000` (Spotify refuses `localhost`) |
| Before Task 10 | The real domain's address (assumed `https://justin-abuyuan.xyz`) |
| Before Task 12 | Everything under "Before launch" in `docs/HANDOFF.md` |

---

### Task 1: Saved answers (Redis helper, no package)

**Files:** Create `src/lib/redis.ts`, `src/lib/saved.ts`, `src/lib/sample.ts`, `tests/unit/saved.test.ts`. Modify `.env.example`.

**Interfaces:**
- Produces `redisGet(key): Promise<string | null>` and `redisSet(key, value, ttlSeconds?): Promise<void>` over Upstash's REST API with plain `fetch` (`POST` to the REST URL with the command as a JSON array, `Authorization: Bearer <token>`). Both return quietly (`null` / no-op) when the variables are missing or the request fails or takes over 2 s (`AbortSignal.timeout(2000)`).
- Produces `getSaved<T>(key: string, fetchFresh: () => Promise<T>, isValid: (v: unknown) => v is T, now?: () => number): Promise<{ value: T | null; fresh: boolean }>`: runs `fetchFresh`; if it returns a valid value, stores `{value, at}` under `saved:<key>` and records `status:<key>` = `{ okAt, failAt: null }`; if it throws or returns something invalid, stores `failAt` and returns the saved value (`fresh: false`), or `null` if there never was one. Never throws.
- Produces `getStatus(key): Promise<{ okAt: number | null; failAt: number | null }>` for Task 8.
- Produces `sample` data (`sampleCommits`, `sampleSongs`) used when `VERCEL_ENV !== 'production'`.

- [ ] **Step 1: Tests (RED)** with an injected fake `fetch` standing in for Redis and the service: fresh success stores and returns it; service throws with a saved answer returns the saved one with `fresh: false` and records `failAt`; service throws with nothing saved returns `{ value: null }`; Redis unreachable (fetch rejects, times out) with a good fresh answer still returns the fresh answer; an invalid shape from the service is treated as a failure and never stored; the value read back is validated before use (a corrupted saved value is ignored).
- [ ] **Step 2: Implement** `redis.ts`, `saved.ts`. Read `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, falling back to `KV_REST_API_URL` and `KV_REST_API_TOKEN` (the Marketplace integration may use either; confirm with Justin which names appear in Vercel and keep only those, listing them in `.env.example`).
- [ ] **Step 3: `.env.example`** gets the Redis names with one-line comments; tell Justin to add them to `.env.local` (Vercel gets them from the Marketplace integration).
- [ ] **Step 4: Run** `npm test`, typecheck, lint. Commit `feat: saved answers for outside services`.

### Task 2: Encryption

**Files:** Create `src/lib/encryption.ts`, `tests/unit/encryption.test.ts`. Modify `.env.example`.

**Interfaces:** Produces `encrypt(plain: string, key?: string): string` and `decrypt(sealed: string, key?: string): string`. The key is `SPOTIFY_TOKEN_KEY`: 32 random bytes, base64. The sealed form is `v1.<nonce>.<ciphertext+tag>` (base64url). `decrypt` throws a generic `Error('Cannot decrypt.')` for every failure (wrong key, tampered text, wrong version, missing key) so nothing leaks.

- [ ] **Step 1: Tests (RED):** round trip; two encryptions of the same text differ (random nonce); one flipped character fails; the wrong key fails; a missing or short key fails with the generic message; the message never contains the plain text or the key.
- [ ] **Step 2: Implement** with `node:crypto` `aes-256-gcm`. Document in a comment how to make a key: `openssl rand -base64 32`; tell Justin to put it in `.env.local` and Vercel (never in the repo).
- [ ] **Step 3: Commit** `feat: encrypt saved logins`.

### Task 3: GitHub commits data

**Files:** Create `src/lib/contributions.ts`, `src/lib/github.ts`, `tests/unit/contributions.test.ts`, `tests/unit/github.test.ts`. Modify `src/lib/content.ts` (or a new `src/lib/services.ts`), `tests/fixtures/content.ts`, `.env.example`.

**Interfaces:**
- `type Commits = { total: number; weeks: { start: string; total: number }[]; months: { month: string; total: number }[]; sentence: string }` where `start` is a UTC date `YYYY-MM-DD` and `months` are the last 12 calendar months (`month` = `YYYY-MM`).
- Pure, in `contributions.ts`: `toCommits(calendar: GithubCalendar): Commits | null` (null when `total` is 0); `lastWeeks(weeks, n: number)`; `busiestWeek(weeks): number` (index of the largest; ties pick the latest); `commitSentence(total: number, months: {month: string; total: number}[]): string`.
- `commitSentence` rule from the architecture: `"<total> contributions in the last 12 months"`, plus `", most of them in <Month>"` when the busiest month holds more than half of the total, else `", most of them in <Month> and <Month>"` when the two busiest together hold more than half (named in calendar order, ties go to the earlier month), else nothing; always ends with a full stop. Month names are English full names from the UTC month. One contribution reads `"1 contribution"`.
- `github.ts`: `fetchCalendar(token, fetchImpl)` posts the GraphQL query `viewer { contributionsCollection { contributionCalendar { totalContributions weeks { firstDay contributionDays { date contributionCount } } } } }` to `https://api.github.com/graphql`, `Authorization: Bearer <GITHUB_TOKEN>`, 5 s timeout, and returns the calendar or throws on any non-200 / `errors` / missing data.
- `getCommits(): Promise<Commits | null>` = `getSaved('commits', …)`; fixture builds return fixture commits; non-production returns `sampleCommits`; the home page's existing six-hour `revalidate` refreshes it.

- [ ] **Step 1: Tests (RED).** Pure: `commitSentence(764, …)` with October and November holding more than half reads `764 contributions in the last 12 months, most of them in October and November.`; one month over half names only that month; a spread with no majority gives just the first clause; total 1 is singular; total 0 returns `null` from `toCommits`; fewer than 26 weeks returns the weeks it has; `busiestWeek` ties pick the latest; `lastWeeks(weeks, 26)` and `lastWeeks(weeks, 16)` slice the end. `github.ts`: 401, 403 with a rate-limit body, a GraphQL `errors` array, a timeout and a body with no `viewer` all throw; the token is never in a thrown message.
- [ ] **Step 2: Implement.** Add `GITHUB_TOKEN` to `.env.example` (scope `read:user` only) and tell Justin where it goes.
- [ ] **Step 3: Run checks. Commit** `feat: github contributions as plain data`.

### Task 4: Commits block (the mockup's `weeks` chart)

**Files:** Create `src/sections/Commits.tsx`, `src/sections/CommitsTip.tsx` (small client part), `tests/e2e/commits.spec.ts`. Modify `src/sections/More.tsx`, `src/styles/shapes.css`, `src/app/(site)/layout.tsx`, `tests/fixtures/content.ts`, `src/app/(site)/%5F%5Fmore/page.tsx` (add `commits=…` switches).

**Interfaces:** `Commits({ commits }: { commits: Commits })` renders, inside `More`, between the stats and the stack: an `h3` "Commits" (`tall`), the sentence, the chart, and the link "See my GitHub" (to `site.github`, hidden when empty). `hasMore(more, commits)` becomes true also when `more.showCommits && commits`.

Look (mockup CSS 165 to 171, script 537): the last 26 weeks (16 under 800 px wide), bars skewed -11° from a baseline rule, grey `#d8dbdf`, empty weeks dim `#4a4e56` at 3 px, the busiest week red with the label `<n> in one week` above it in League Gothic, hover turns a bar white and shows a tip "Week of <date>: <n> contributions", month names under the bars on the first full week of the month. The server markup is the whole chart (bars as `div`s with `--h`, a visually hidden table of the 12 monthly totals with a caption); only the tip is client code. The bars grow in once at threshold 0.35 as a `data-reveal` run-to-completion effect (transform only), and are static under reduced motion and without scripts.

- [ ] **Step 1: Tests (RED), e2e at both viewports:** 26 bars on desktop and 16 on phones; exactly one red bar carries the label `<n> in one week` and it is the fixture's busiest; the hidden table has 12 rows and is readable by a screen reader (not `display:none`); with `showCommits` false or no commits data the block and its heading disappear and the section keeps its other parts (and with only commits, the section still shows); the sentence matches the fixture; hover shows the tip with the right week; no sideways scroll at 375; axe clean (the red label contrast, the dim bars are decorative `aria-hidden`); reduced motion shows the final bars at once; JS off shows the chart without the tip; layout shift under 0.1 on wheel scrolling through More; first-load JavaScript growth reported (the tip is lazy).
- [ ] **Step 2: Implement** markup, CSS and the lazy tip. Phones need the 16-week cut done on the server (a CSS-only hide of 10 bars plus the axis `--c` variable) so nothing is measured in JavaScript.
- [ ] **Step 3: Screenshots** at both viewports next to the mockup's `weeks` view; state the match.
- [ ] **Step 4: Run all checks. Commit** `feat: weekly commits chart`.

### Task 5: Spotify data and `/api/song`

**Files:** Create `src/lib/spotify.ts`, `src/app/api/song/route.ts`, `tests/unit/spotify.test.ts`, `tests/unit/song-route.test.ts`. Modify `.env.example`.

**Interfaces:**
- `type Song = { title: string; artist: string; cover: string | null; url: string; playedAt: string }` (`playedAt` is an ISO UTC time). `type Songs = { current: Song | null; before: Song[] }` with at most 4 in `before`.
- `toSongs(recentlyPlayed: unknown): Songs` (pure): keeps tracks only (skips episodes and local files with no Spotify URL), drops consecutive repeats of one track, joins artist names with `, `, picks the 300 px cover (or the nearest size), `null` cover when none; an empty or malformed payload returns `{ current: null, before: [] }`.
- `getSongs(): Promise<Songs | null>`: reads the encrypted login from Redis (`spotify:login`), exchanges the refresh token for an access token, calls `GET https://api.spotify.com/v1/me/player/recently-played?limit=10`, wraps in `getSaved('songs', …)`. A refresh failing with `invalid_grant` records `needsReconnect` in Redis (Task 8 shows it) and falls back to the saved answer. Never logs tokens.
- `GET /api/song`: public, read-only, returns `Songs` as JSON with `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600`; always HTTP 200 (`{ "current": null, "before": [] }` when nothing is saved); the body has no field other than those of `Song`. Non-production and fixture builds return the sample songs.

- [ ] **Step 1: Tests (RED):** `toSongs` skips a podcast episode and a local file, collapses a track played twice in a row, caps `before` at 4, survives a missing cover, a missing artist array and a 100-character title; a refresh that answers 400 `invalid_grant` sets `needsReconnect` and returns the saved songs; 429 returns the saved songs; the route body for a failing service and an empty Redis is exactly `{"current":null,"before":[]}`; the response (headers and body) contains none of the strings `access_token`, `refresh_token`, the client secret or the encryption key (inject distinctive fake values and search); a second request within the cache window does not call the service again (assert on the cache header; the shared cache is Vercel's).
- [ ] **Step 2: Implement.** Env: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_TOKEN_KEY` (Task 2) in `.env.example`.
- [ ] **Step 3: Run checks. Commit** `feat: last played song`.

### Task 6: Spotify connect and callback

**Files:** Create `src/app/api/spotify/connect/route.ts`, `src/app/api/spotify/callback/route.ts`, `src/lib/spotifyAuth.ts`, `tests/unit/spotify-auth.test.ts`. Modify `.env.example`.

**Interfaces:** `GET /api/spotify/connect` sends the signed-in owner to Spotify's authorise page with the scope `user-read-recently-played`, a random `state` stored in Redis for 10 minutes, and the redirect address `<site address>/api/spotify/callback` (`SPOTIFY_REDIRECT_URI`, or `NEXT_PUBLIC_SITE_URL` + the path). `GET /api/spotify/callback?code&state` checks `state` (one use, 10 minutes), exchanges `code`, encrypts the refresh token (Task 2) and saves `{ sealed, connectedAt }` in Redis under `spotify:login`, clears `needsReconnect`, then redirects to `/studio` with a short `?spotify=connected` (or `=failed`) so the status page (Task 8) can say so. Both routes answer 404 in production unless the caller is the signed-in owner, and are disabled outside `production` and `127.0.0.1` (Spotify refuses `localhost` and preview links).
- **How "signed in" is decided (do this first, step 1):** the architecture says "only when signed in", and Sanity handles sign-in. Spike: can the Studio tool (Task 8) pass something the server can verify against Sanity (for example the Studio's own session token, checked with `GET https://<projectId>.api.sanity.io/v2021-06-07/users/me` and compared with the owner's Sanity user id kept in `SPOTIFY_OWNER_SANITY_ID`)? Decide and record which of these works, in this order of preference: (a) the Sanity session check above; (b) a one-time connect link signed by a secret that only a Studio tool action running the owner's session can request. If neither is reliable, fall back to (c): a long random `SPOTIFY_CONNECT_KEY` that Justin types into a field in the Studio tool; the route compares it in constant time. State the choice and why in the report. Whatever is chosen, an anonymous visitor to `/api/spotify/connect` gets a 404 and a visit to `/api/spotify/callback` without a valid stored `state` changes nothing.

- [ ] **Step 1: Spike and decision** as above (write it into the task report and `docs/HANDOFF.md`). No code is shared before it is made.
- [ ] **Step 2: Tests (RED):** an anonymous call to connect is 404 and sets nothing; callback with a wrong, reused, expired or missing `state` is refused and writes nothing; a valid callback stores a sealed login (decryptable with the key, not readable without it) and `connectedAt`; a failing token exchange writes nothing and redirects with `?spotify=failed`; no response or redirect contains the code, token or secret; routes are inert outside production and `127.0.0.1`.
- [ ] **Step 3: Implement. Commit** `feat: reconnect spotify`.

### Task 7: Spotify block (the mockup's look)

**Files:** Create `src/sections/Song.tsx`, `src/sections/SongLive.tsx` (client), `src/lib/ago.ts`, `tests/unit/ago.test.ts`, `tests/e2e/song.spec.ts`. Modify `src/sections/More.tsx`, `src/styles/shapes.css`, `src/lib/triggers.ts` only if needed, `next.config.ts` (allow the cover host `i.scdn.co` for images, or use a plain `img` with fixed size), fixtures, `/__more` test page.

**Interfaces:** `ago(playedAt: string, now: number): string` returns `just now` under 1 minute, `N minute(s) ago` under 60 minutes, `N hour(s) ago` under 48 hours, else `N day(s) ago`; singular for 1; a time in the future returns `just now`. `Song({ songs })` renders only when `more.showSpotify` and `songs.current`: the cover with the slanted clip (mockup `.song img`, polygon 19.4% 0 / 100% 0 / 80.6% 100% / 0 100%), "Last played on Spotify, <ago>.", the title in the wide font, the artist, "Open in Spotify" (opens `current.url`, `rel="noopener noreferrer"`), and under "Before that" the four earlier songs as `title artist`. Spotify is named beside the cover and the cover links to the song (their brand rules). Server-render from the saved songs; `SongLive` refreshes from `/api/song` when the block is near the screen (shared mechanism: visibility via `subscribeScrub` or `data-reveal`, never its own observer) and computes "ago" in the browser; if the fetch fails it keeps what is on screen. Phones stack the block as in the mockup (cover 72vw).

- [ ] **Step 1: Tests (RED):** `ago` at 0 s, 59 s, 60 s, 59 minutes, 60 minutes, 47 hours, 48 hours, 5 days and a future time. e2e at both viewports: block renders from fixture songs with the right text; `Before that` shows 4 items; a 60-character no-space title and artist wrap inside their column with no sideways scroll at 375; no cover shows no empty frame; `showSpotify` false or no songs hides the block and leaves no gap; the refresh happens once when near the screen (count requests to `/api/song`, answered by a route stub) and a failing `/api/song` keeps the saved text; reduced motion and JS off (the server text, "ago" shown as a time such as the saved `Last played on Spotify.` without a relative time when scripts are off: state the exact no-JS wording in the test); axe; layout shift under 0.1 including when the refreshed song replaces the first.
- [ ] **Step 2: Implement; screenshots** at both viewports beside the mockup. **Commit** `feat: spotify block`.

### Task 8: Studio status page and Reconnect button

**Files:** Create `src/sanity/tools/status.tsx` (a Studio tool), `src/app/api/status/route.ts`, `tests/unit/status.test.ts`. Modify `sanity.config.ts`, `src/lib/saved.ts` (only if `getStatus` needs more), `docs/HANDOFF.md`.

**Interfaces:** A Studio tool "Status" is the first tool and the front page. It shows: GitHub "last updated <date and time>" (turns red after 3 days without a success, using `status:commits.okAt`); Spotify "last updated" the same way; the date the Spotify login ends (`connectedAt` + 6 months) and, from 14 days before, a warning line; "Spotify needs reconnecting" in red when `needsReconnect` is set; and the button **Reconnect Spotify** (opens `/api/spotify/connect` using the decision from Task 6). `/api/status` returns only those timestamps and booleans, and only to the verified owner (same check as Task 6); anonymous callers get 404. Pure helper `statusLevel(okAt: number | null, now: number): 'ok' | 'stale' | 'never'` and `loginEnds(connectedAt): number`, `loginWarning(connectedAt, now): boolean`.

- [ ] **Step 1: Tests (RED):** `statusLevel` at 2 days 23 hours and 3 days 1 minute; `loginWarning` at 15 days and at 13 days before the end and after it; `/api/status` is 404 anonymously and its body for the owner holds no token, key or secret.
- [ ] **Step 2: Implement.** The Studio tool is plain React with the Sanity UI already in the Studio; it adds no package. Verify by hand in `/studio` on `localhost` that it renders (screenshot into the report; automated tests do not run the Studio).
- [ ] **Step 3: Run checks. Commit** `feat: studio status page`.

### Task 9: Visitor counts

**Files:** Modify `src/app/(site)/layout.tsx`, `tests/e2e/budget.spec.ts`, `.env.example` (only if a variable is needed), `docs/HANDOFF.md`. Create `src/sections/Analytics.tsx`.

**Interfaces:** Vercel Web Analytics with no cookies and no banner. Prefer the plain script Vercel documents (`/_vercel/insights/script.js` loaded with `next/script` `strategy="afterInteractive"` plus the `window.va` queue stub) over the `@vercel/analytics` package, to keep the JavaScript budget; if the package is the only reliable way, stop and ask Justin before installing. Mounted only when `process.env.VERCEL_ENV === 'production'`; never on `/studio`, never in fixture builds or previews, never on `/__*` pages. Each job and project already has its own address, so page views are enough (no custom events).

- [ ] **Step 1: Tests (RED):** the script tag is absent in the fixture build and on the Studio route and every `/__*` page; with `VERCEL_ENV=production` set in a unit test of the component, it renders the script exactly once; the script is not part of the first-load JavaScript budget (loaded after interactive) and the budget test still passes; the page sets no cookie (`context.cookies()` is empty after load in the e2e).
- [ ] **Step 2: Implement. Tell Justin to turn on Web Analytics in the Vercel project settings (his click, outside the code).** Commit `feat: visitor counts`.

### Task 10: Link previews, search and structured data

**Files:** Create `src/app/sitemap.ts`, `src/app/opengraph-image.tsx`, `src/app/(site)/work/[slug]/opengraph-image.tsx`, `src/app/(site)/projects/[slug]/opengraph-image.tsx`, `src/lib/seo.ts`, `src/sections/JsonLd.tsx`, `tests/unit/seo.test.ts`, `tests/e2e/seo.spec.ts`, font files for the images under `src/app/og-fonts/` (League Gothic, OFL, from the same family the site uses). Modify `src/app/robots.ts`, `src/app/(site)/layout.tsx`, `src/app/(site)/work/[slug]/page.tsx`, `src/app/(site)/projects/[slug]/page.tsx`, `.env.example` (`NEXT_PUBLIC_SITE_URL`).

**Interfaces:** `metadataBase` from `NEXT_PUBLIC_SITE_URL`; every address has its own title, description, canonical URL and Open Graph and Twitter card data (`generateMetadata` for work and project pages uses company or name plus role or year, and the stored summary; search title and description from the site settings for `/`). `next/og` `ImageResponse` makes a 1200×630 image in the site's style (black, the slanted red cut, League Gothic name, no remote pictures so the image never fails). `sitemap.ts` lists `/` and every published job and project address with `lastModified` from the document's update time; `/studio`, `/api`, the `/__*` pages and `/resume.pdf` are not listed. `robots.ts` keeps its disallows and adds the `sitemap` line. `JsonLd` writes one `Person` object (`name`, `jobTitle` from the newest role, `url`, `sameAs` = GitHub and LinkedIn when set, no email) on `/`, escaped so a `<` in content cannot close the script.

- [ ] **Step 1: Tests (RED):** pure `seo.ts` helpers (title and description trimming to sensible lengths, never empty, normal capitals kept); e2e at both viewports: `/`, a job and a project each have one `<title>`, one `description`, one canonical, and `og:title`, `og:description`, `og:image`; the image URLs answer 200 with `image/png` and the right size; the sitemap lists exactly the fixture's addresses and no `/__*`; `robots.txt` has the sitemap line and the disallows; JSON-LD parses, has the expected keys and no email, and a job name containing `</script>` stays inert; an unknown slug has `noindex` and the 404 style; a job with no picture and a 120-character summary still produce a valid image.
- [ ] **Step 2: Implement. Commit** `feat: link previews, sitemap and structured data`.

### Task 11: README and hardening leftovers

**Files:** Create `README.md`. Modify `.github/workflows/checks.yml`, `.github/dependabot.yml` (create), `docs/HANDOFF.md`.

- [ ] **Step 1: README** (one page, plain words): what the site is, how to run it, how Justin edits content (jobs, projects, settings, drafts, preview, publish), how to reconnect Spotify (Studio front page), how to restore a backup (link to `docs/restore.md`), the list of environment variable names and where each lives (Vercel, `.env.local`, GitHub), the note that scheduled backups pause after 60 days without repo activity, and what to do when GitHub or Spotify stops updating.
- [ ] **Step 2: CI.** Upload Playwright traces and the report as an artifact when the suite fails; cancel superseded runs with a `concurrency` group; run on `pull_request` only for `main` so a branch with an open pull request does not run twice; keep actions pinned to commit SHAs. Add `dependabot.yml` for npm and GitHub Actions (weekly, grouped, with the PR title prefix `chore:`).
- [ ] **Step 3: Small leftovers from plan 2** that are still open then: add the fourth and fifth Escape-race edge tests found in the final review (Escape after a failed move; Escape then a second arrow), and the idle `MOCKUP_LABELS` tightening (per-label minimums). Skip any that Justin's decisions made moot, and say so.
- [ ] **Step 4: Commit** `docs: readme, ci artifacts and dependency updates`.

### Task 12: Launch

Mostly Justin's hands. The agent prepares the checklist, runs every automated check, and does nothing on Vercel, Sanity, GitHub or the domain without Justin's explicit go-ahead for that step.

- [ ] **Step 1: Pre-flight (automated).** Full unit and browser suites green on `dev` in GitHub Actions; `npm run build` clean; the JavaScript, layout shift, LCP, axe and sweep checks green; `.env.example` complete against every `process.env` read in the code (a grep list in the report); no `__*` page reachable in a production build (curl each address against `next start` built without `CONTENT_SOURCE`); `robots.txt`, sitemap, previews correct.
- [ ] **Step 2: Content (Justin).** Publish the real drafts (fix the Black Magic II short name over 12 characters, alt text for pictures, the Jitto line, the blurb, the graduating year, the "currently" line, search title and description). Run the seed or enter content in `production` only on Justin's go-ahead. Confirm the email to show and picture permissions.
- [ ] **Step 3: Services (Justin).** Add every variable in `.env.example` to the Vercel Production environment (names listed in the report; Justin types the values); connect Spotify once on the live domain from the Studio status page; confirm GitHub and Spotify show as updated; turn on Web Analytics; add the Sanity webhook for the live address and `production` dataset; register the Studio for the real domain; add the live redirect address in the Spotify app.
- [ ] **Step 4: Backups.** Re-run the text and full backup workflows against the filled `production` dataset (the earlier "under 1 KB" guard was only the empty dataset); do the one real restore into an emptied `development` dataset following `docs/restore.md` and record the result in its "Restore test log".
- [ ] **Step 5: Real devices (Justin).** The by-hand list in `docs/HANDOFF.md` ("Checks only a person can do"): real iPhone in Safari, real Android in Chrome, Firefox; list differences; each becomes a scoped fix commit before launch.
- [ ] **Step 6: Merge and domain.** Merge `dev` into `main` (Justin's go-ahead); freeze edits on the old site; move the domain to the new project (assumed `justin-abuyuan.xyz`); keep the old site and its content for 30 days with its own address; on the live domain check every address (`/`, each `/work/<slug>`, each `/projects/<slug>`, `/resume.pdf`, `/studio`, `/api/song`, a 404), the previews (paste links into a chat app), the editor, a publish that updates the live page without a deploy, and the status page. If something is badly wrong, point the domain back to the old site.
- [ ] **Step 7: After launch.** Update `docs/HANDOFF.md`; note the 30-day date after which the old site can go; decide whether the repo stays public.

## Self-review notes

- **Spec coverage:** commits (section 6) Tasks 3 and 4; Spotify with reconnect and warnings (section 6) Tasks 5 to 8; encryption (section 6 and 8) Task 2; saved answers and status page (section 6) Tasks 1 and 8; analytics (section 8) Task 9; search, link previews, sitemap and structured data (section 10) Task 10; README (section 16) Task 11; hardening is in plan 2 and Task 11; launch (section 14) Task 12. Left for later and not built: nothing from the architecture.
- **Names used across tasks:** `getSaved`, `getStatus` (Task 1) are used by Tasks 3, 5 and 8; `encrypt`/`decrypt` (Task 2) by Tasks 5 and 6; `Commits` and `getCommits` (Task 3) by Task 4; `Songs`, `getSongs`, `needsReconnect` (Task 5) by Tasks 6 to 8; the owner check chosen in Task 6 is reused by Task 8.
- **Open risk, deliberately front-loaded:** the "signed in" check for the connect route (Task 6 step 1), because the architecture asks for it but does not say how Sanity can prove it to our server.
