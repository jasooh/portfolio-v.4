# Handoff: what's done and what's left

Written 22 December 2026, when the work moved to a new computer.

## Where things stand

| Part | Status |
|---|---|
| Functionality, tech and style | Settled |
| Architecture plan | **Approved by Justin** |
| Mockup of the whole site | Finished, all style choices locked in |
| Logo and favicons | Finished, in `brand/` and `src/app/` |
| Build plan 1 (foundation, content, links) | Code built and merged to `main`; hand steps still open (below) |
| Build plan 2 (look) | Written (`docs/superpowers/plans/2026-12-23-portfolio-2-look.md`), styling in Tailwind v4. On branch `dev`: Task 1 (type, colour, menu, 404), Task 1b (move to Tailwind) and Task 2 (name, phrase line, drawn lily, strip entrance), Task 2b (shared scroll triggers), Task 3 (bands and the wipe between sections), Task 4 (work panels and the tattoo), Task 5 (project slides), Task 6 (More: blurb, stats poster, stack badges), Task 7 (Contact: copy email button, links, background drawing), Task 8 (details sheet: column layout, rich text, neighbour edges and phone bar, grow and shrink transition) and Task 9 (lens cursor on computers) done. Task 3b fixed the bands' layout shift while scrolling: the red row's 12 repeats are one text run when moving, so its widening moves no box (measured CLS 0 on wheel scrolling and jumps; the bands are no longer left out of any CLS test), and `--v` now counts 60 Hz frames on every screen rate. Task 10 (speed, access, phones) done: the home page downloads 150.6 KB of JavaScript (gzip -9; 129.2 KB brotli) on a phone, under the 170 KB budget (see Watch items for why the old 188 KB figure was wrong); layout shift 0.00 on load and while wheel-scrolling the whole page; axe clean on every page kind at both sizes; reduced-motion, no-JavaScript and phone sweeps pass. Fixed: the menu's focus ring (1.5:1 under the blend, now white), white rings inside the dark work panels and the details' edge panels, 44 px tap targets for the menu and the "see details" and project links (no visible change), Close first in the details' Tab order again, the lens stops its frames at rest and is skipped without `backdrop-filter`, and the carried small findings. Final review fixes (23 Dec): the Checks workflow now also runs on every push to `dev` and `main`, its actions are pinned to commits, CI retries a failed browser test once and lists any that passed only then as "flaky"; quiet scrubs (`data-scrub-quiet`) on Contact and the work stage, one layout per scroll frame, `--p`/`--pin` updated on resize; the home page's scroll listener and observers are counted exactly; `tan()` and `overflow-x: clip` have fallbacks for older browsers; new tests: LCP on an emulated mid-range phone, first visit (about 1.6 s, limit 2.5 s, `tests/e2e/lcp.spec.ts`) and no layout shift when the web fonts arrive 3 s late or never (`tests/e2e/fonts.spec.ts`). Home page JavaScript 150.8 KB gzip. The phone details bar stays 52 px: the mockup's 62 px is its wide-screen bar, its phone rule is 52 px. **Plan 2 is finished in code; the by-hand checks below are next, then plan 3** |
| Build plan 3 (services and launch) | Written 24 Dec 2026 (`docs/superpowers/plans/2026-12-24-portfolio-3-services-launch.md`): no Redis (Justin's decision): cached reads, GitHub commits chart, Spotify (data, local login script, block), weekly service check, visitor counts, link previews and search, README, launch. On branch `dev`: Task 1 (cached reads: `cachedService` in `src/lib/service.ts`, sample data in `src/lib/sample.ts`, the shared types in `src/lib/services-types.ts`) done. Task 2 (GitHub commits as plain data: `getCommits()` in `src/lib/services.ts`, the pure rules and sentence in `src/lib/contributions.ts`, the GraphQL request in `src/lib/github.ts`; not on a page yet) done; it shows sample data until `GITHUB_TOKEN` (scope `read:user` only) is in `.env.local`, and production hides the chart until it is in Vercel. An empty year or a failed GitHub answer keeps the last good copy, or hides the chart. Task 3 (the commits chart in More, the mockup's `weeks` view: `src/sections/Commits.tsx`, numbers in `src/lib/commitsChart.ts`; 26 weeks, 16 on phones by CSS; the busiest week red with `<n> in one week`; a hidden table of the 12 monthly totals for screen readers; the bars grow once through `data-reveal="grow"`; the hover tip's code loads on the first pointer over the chart) done. `hasMore(more, commits)` now takes the commits. Test page `/__more?commits=1|off|none&empty=1&early=1&peak=last|second&big=1&github=0`; the browser suite also builds a fourth fixture server (port 3103, `FIXTURE_VARIANT=commits-only`, folder `.next-commits`) for More with only the chart. Home page JavaScript 150.9 KB gzip (150,921 B, +130 B; the tip itself is a separate chunk). Task 4 (Spotify as plain data and `/api/song`: `getSongs()` in `src/lib/services.ts`, the pure `toSongs` and the two Spotify requests in `src/lib/spotify.ts`, fixture songs in `tests/fixtures/content.ts`; not on a page yet) done. It shows sample songs until `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` and `SPOTIFY_REFRESH_TOKEN` are all set (the third comes from Task 5's `npm run spotify:login`); production hides the block without them. A revoked login (`invalid_grant`), a 429 or a timeout keeps the last good copy, or hides the block. `GET /api/song` is public, read-only, rendered per request (`force-dynamic`, so it never asks Spotify at build time and Next does not overwrite its header), always 200 (`{"current":null,"before":[]}` when there is nothing) and sends only the fields of `Song`. Its `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600` is what protects Spotify: during an outage Next retries on every request that finds the data cache stale, so without the edge sharing one answer for 5 minutes, a script hammering the route would reach Spotify on every hit. Checked on a real `next build` + `next start`: `ƒ /api/song`, the header arrives unchanged, POST answers 405. Task 5 (Spotify login script: `npm run spotify:login`, `scripts/spotify-login.ts`; see "How to make a new Spotify login" below) done in code; Justin's real try-out with his Spotify app is still open. Task 6 (the song block at the end of More, the mockup's `.song`: `src/sections/Song.tsx` and the client `SongLive.tsx`; slanted cover linking to the song, "Last played on Spotify, <ago>.", title in the wide font, artist, "Open in Spotify", "Before that" with up to 4 earlier songs; phones stack, cover 72vw; no cover drops the column) done. "Ago" (`src/lib/ago.ts`) is written in the browser only; without scripts the line reads "Last played on Spotify.". `SongLive` asks `/api/song` once when the block nears the screen, through a new `subscribeReveal` in `src/lib/triggers.ts` (Triggers passes every `data-in` change on; works under reduced motion; no new observer), and never swaps songs while the block is on screen (it waits until it has left). A live copy older than 30 days hides the block (`recentSongs` in `src/lib/songs.ts`, used by `getSongs`). Covers are a plain `img` (Spotify's 300 px file, no Next resizing). `hasMore(more, commits, songs)`. Test page `/__more?songs=1|off|none|empty|nocover|long&before=0..4&top=1`; the full fixture now shows the block on the home page. Home page JavaScript 152.2 KB gzip (152,163 B, +1,242 B). Task 7 (visitor counts: `src/sections/Analytics.tsx`, mounted in the site layout) done: Vercel Web Analytics through Vercel's plain script, no package, no cookies, no banner, no environment variable (`.env.example` unchanged). It is a small inline script that only the production deployment renders (`VERCEL_ENV=production` and not a fixture build); previews, Justin's computer, fixture builds and `/studio` (its own layout) never get it. It waits for the page's `load` event and then adds `/_vercel/insights/script.js`, so it is not part of the first load; its `beforeSend` drops page views of `/__*` (in production those are 404s inside the site layout) and `/studio`. Not `next/script`: importing it added 1,401 B gzip to every build's home page even with nothing rendered. Home page JavaScript unchanged at 152,163 B in the test build (forced on, 152,183 B; on the live site Vercel's own script, about 1 to 2 KB, comes after load). **Justin: after the first production deploy, turn on Web Analytics in the Vercel project (Analytics in the sidebar, then Enable); counts start with the deploy after that.** Task 8 (link previews, search and structured data) done: `metadataBase` from `NEXT_PUBLIC_SITE_URL` (`siteUrl()` in `src/lib/seo.ts`, never throws: without it, `https://justin-abuyuan.xyz` on the production deployment, the deployment's address on previews, `http://localhost:3000` elsewhere); `/`, each job and each project have their own title (`Company: Role | Name`, `Project (year) | Name`, 70 characters at most), description (the stored summary, 160 at most, cut at a word), canonical, Open Graph and a large Twitter card (`pageMetadata`). Preview pictures (`opengraph-image.tsx` in `(site)`, `work/[slug]` and `projects/[slug]`, drawn by `src/lib/og.tsx`): 1200 × 630 PNG, black, faint grid lines, the slanted red cut, the title in League Gothic sized to fit two lines, no outside pictures or fonts; all built with the pages (static, 6 h refresh). The home picture sits in `(site)/`, next to the home page: a picture file in `app/` is inherited, and the home page's own `openGraph` replaces inherited Open Graph data, picture included. The font is `src/app/og-fonts/LeagueGothic-Regular.ttf` (OFL, `OFL.txt` beside it), made from the WOFF2 next/font downloads by `scripts/woff2-to-ttf.ts --static` (no package; the picture renderer reads neither WOFF2 nor the width axis, so it is the normal width only). Every text in a picture is first cut to the letters the two local fonts have (League Gothic, then next/og's own Geist): emoji removed, arrows become words (`↑` is "up"), other missing letters dropped, because next/og would otherwise fetch fonts or emoji from the internet and fail. An unknown slug's picture is a 404. `src/app/sitemap.ts` lists `/` and every published job and project with `_updatedAt` (`getSitemapEntries` in `content.ts`, one query, all tags); `robots.txt` adds the `Sitemap:` line. `src/sections/JsonLd.tsx` writes one `Person` (name, newest role, address, GitHub and LinkedIn; never the email) on `/` only, every `<` escaped. The browser servers now get `NEXT_PUBLIC_SITE_URL` = their own address; the `commits-only` fixture also carries the edge cases (a role with `</script>`, a very long company name, a 120-character summary, no picture). Home page JavaScript unchanged (152,163 B before and after). **Justin: put `NEXT_PUBLIC_SITE_URL=https://justin-abuyuan.xyz` in Vercel's Production environment (optional while that is the address; leave it out of `.env.local`).** Task 9 (README, service check, CI) done: `README.md` (running it, editing, Spotify login, failures, backups, every environment variable and where it lives). Weekly service check `.github/workflows/service-check.yml` (Mondays 10:00 UTC and by hand; `scripts/service-check.ts`, run by plain Node with no `npm ci`, tested in `tests/unit/service-check.test.ts`): it reads the More switches from Sanity's public CDN (the page alone cannot tell "switched off" from "GitHub or Spotify failed"), then fails when the home page does not answer, when Show commits is on and the page lacks `data-commits`, or when Show Spotify is on and `/api/song` has no current song; it passes with a SKIP line while the `SITE_URL` repository variable is empty. Uses repository variables `SITE_URL`, `SANITY_PROJECT_ID`, `SANITY_DATASET`; no secrets. Checks workflow: pull requests only into `main`, a `concurrency` group cancels superseded runs, `timeout-minutes: 45`, the Playwright HTML report and retry traces uploaded as `playwright-report` (7 days) when the suite fails (CI reporter adds `html`). `.github/dependabot.yml`: npm and GitHub Actions, weekly, `chore` prefix, minor and patch grouped. Two Escape-race tests added (Escape, then an arrow either way before the move arrives; 400/400 at 6x CPU, both sizes); the third, Escape after a move that never arrives, fails today and needs a `Details.tsx` change (Waiting on Justin). `MOCKUP_LABELS` now has a floor per label (menu 15, badges 15.5, code and captions 15, details bar names 13). Next: Task 10 (launch) |
| Website code | **Editor changed from Payload to Sanity on 22 Dec 2026** (Payload would not run for Justin). Plan 1 code is built, reviewed and merged to `main` (Tasks 1 to 8, plus the code of Task 4). Open hand steps: Studio upload checks, seeding content, the backup workflows and one real restore, Justin's trial (Task 9). Sanity project `hvobw0bj`, Vercel preview and the publish webhook work |

**Next action:** Plan 2: the by-hand checks for Justin (below, "Checks only a person can do"). Plan 1 hand steps: (1) Studio hand-check: bad link, SVG, 11 MB picture, details pictures need alt text. (2) Make a `portfolio-seed` Editor token, add `SANITY_API_WRITE_TOKEN` to `.env.local`, run `npm run seed -- --dataset development`, check it in `/studio`, then production with `--yes-production`. (3) Rerun the backup workflows (the text one failed only because production was empty, under 1 KB) and do the real restore into `development` (see `docs/restore.md`). (4) Task 9.

## How to make a new Spotify login

Needed once at setup, and again whenever Spotify ends the login (about every 6 months, or if access is removed; the song block then hides or keeps its last songs). First, in the Spotify app's settings at developer.spotify.com, add `http://127.0.0.1:8888/callback` as a Redirect URI and save: Spotify refuses `localhost`, so it must be exactly this address. Put `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `.env.local`, then run `npm run spotify:login` on your own computer. It prints an address; open it, allow access, and the terminal shows the refresh token once (it is saved nowhere). Paste it into Vercel's Production environment as `SPOTIFY_REFRESH_TOKEN` and redeploy. Put it in `.env.local` only if you want real songs locally, typing it in yourself. The script listens on `127.0.0.1:8888` only, accepts one answer, and stops with a plain message after a wrong answer or 5 minutes without one.

## How to add a scroll animation

Scrubbed = follows scroll position. Reveal = fires once past a threshold and runs to the end, whatever the visitor does next.

1. Reveal: `<div data-reveal="up">` (presets: `fade`, `up`, `left`, `right`, `slant`, and `bar`, which leaves the element in place and slides its child in from `--bar-from` along the slant: the project names). Extras: `data-threshold="0.3"`, `data-delay="120"` (ms), `data-reveal-repeat` (plays out and in, never half-way), `style="--reveal-ms:900"` (duration, default 600). Styles can key on `data-[in=true]:`.
2. Scrub: `<div data-scrub style={{ transform: 'translateX(calc(var(--p, 0) * 40vw))' }}>`. `--p` runs 0 to 1 while it crosses the screen. `--v` is the smoothed scroll speed (px per 60 Hz frame on any screen rate, signed, 0 at rest; only updated while on screen). Pinned effects: make the tall element `.stage` (a hook for the script only; it has no CSS of its own) and put `data-scrub="sticky"` on its sticking child; `--p` then follows the `.stage`, and `--pin` runs 0 to 1 through the pinned part (top at the top edge to bottom at the bottom edge). See `Band.tsx`. The numbers update on scroll and on resize (a phone turning). Under reduced motion none of these are set, so always write `var(--p, 0)` (and `--pin`, `--v` the same way). For styles that should exist only when moving (scripts on, screen, motion allowed) use the `moving:` variant.
3. Progress as a number in code (not only as `--p`): `subscribeScrub(el, (p, visible) => ...)` from `src/lib/triggers.ts`, where `el` is a `data-scrub` element or a `.stage` with a `data-scrub="sticky"` child (then `p` is the pinned progress). Called on every update while on screen and once on leaving; never under reduced motion. Return value unsubscribes. `WorkPanels.tsx` uses it to pick the open panel, `ContactInk.tsx` to know when Contact is on screen. For "has it come near" in code that must also work under reduced motion, put an empty `data-reveal` marker where it should fire and use `subscribeReveal(el, (shown) => ...)` (called on every `data-in` change, and at once if already shown): `SongLive.tsx` does this. If nothing in the CSS reads the variables, add `data-scrub-quiet` too (as `Work.tsx` and `Contact.tsx` do): Triggers then writes no `--p`, `--pin` or `--v` there, which would otherwise restyle the whole section on every scroll frame.
4. Rule: no per-section scroll listeners or observers. Use `data-reveal` or `data-scrub`. If a new effect needs more, extend `src/lib/triggers.ts` and its tests (`src/sections/Triggers.tsx` is the only code that watches the scroll: one scroll listener, one resize listener, one IntersectionObserver for everything, one MutationObserver on `<body>` for elements that come and go; each frame measures every visible element first, then writes). The one exception is the hero (`NameEnhancer.tsx`), which is older than the shared triggers: it keeps its own IntersectionObserver to run its frame loop only while on screen and sets the name's `--p` from the scroll position inside that loop. Do not copy it. `tests/e2e/triggers.spec.ts` counts the home page's window scroll listeners (exactly 1) and IntersectionObservers (exactly 3: Triggers, the hero, Next's link prefetching), so a new one fails the suite. Three small MutationObservers (hero, work tattoo, contact drawing) watch only `inert` on `#scroll`, to pause under the details sheet.
5. Animate only `transform`, `opacity`, `clip-path` and CSS variables, never width, height or top. Layout changes on scroll count as layout shift (the bands test checks it): the work panels slide by transform and clip-path driven by registered (`@property`) variables for this reason. A font axis that changes on scroll (the red band row's width) moves every inline box after it in the line, so that row is one text run with no inner boxes.

## Setting up the new computer

1. Install Git, Node 24 (`24.22.3` or later in 24) and Claude Code. Sign in to GitHub with `gh auth login`.
2. Get the project:

   ```
   git clone https://github.com/jasooh/portfolio-v.4.git
   cd portfolio-v.4
   claude
   ```

3. Optional: the plan was written for the Superpowers plugin (`executing-plans`). Without it, follow the tasks in order, writing the tests first.
4. Say: `Read docs/HANDOFF.md and start Task 1.`

To see the mockup, run `python -m http.server 4173` inside `reference/mockup/` and open `http://localhost:4173`. It needs internet for fonts and pictures.

## Running it locally

1. `source ~/.nvm/nvm.sh && nvm use 24`, then `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the names (the file is ignored by Git). `NEXT_PUBLIC_SANITY_PROJECT_ID` and `NEXT_PUBLIC_SANITY_DATASET` (`development`) come from the Sanity project Justin makes in Task 2.
3. `npm run dev`, then open `http://localhost:3000/studio`.

## What's left

### Plan 1: foundation, content and links

The plan has the full steps and tests.

- [x] **Task 1.** Remove Payload, add the Sanity Studio at `/studio`, with upload rules (the Payload version of Task 1 was built and reviewed, then replaced)
- [ ] **Task 2.** Private preview link, with uploads working. Done: preview, noindex header, draft check, token and webhook all proven. Open: the upload checks by hand (SVG and 11 MB picture refused)
- [x] **Task 3.** Dates, job order and the "currently" line
- [ ] **Task 4.** Encrypted backups, with one real restore. Code merged. Export and encryption work (key must be a classic age key: `age-keygen -pq=false`). Open: back up a non-empty dataset and do one real restore
- [x] **Task 5.** Every field Justin can edit (Justin's hand check in `/studio` still to do)
- [x] **Task 6.** Site data, rebuild on publish, draft preview
- [ ] **Task 7.** Content moved from the current site. Code merged. Open: run the seed on `development`, then `production`, and fix its open items in the Studio
- [x] **Task 8.** The scroll page and shareable links, unstyled
- [ ] **Task 9.** Justin tries it without help

### Plan 2: look (architecture plan, build step 4)

- [x] Write the plan from the code that exists by then
- [x] Task 1: type, colour, menu and base page. Task 1b: base look moved to Tailwind
- [x] Task 2: name (the hero), phrase line, drawn lily, strip entrance
- [x] Task 2b: shared scroll triggers
- [x] Task 3: bands and the wipe between sections
- [x] Task 4: work panels (slanted, newest open, scroll and buttons pick the open one, phone stack, tattoo on desktop). Test-only page `/__panels?n=…` (fixture builds only)
- [x] Task 5: project slides (slides behind a slanted red edge at every width with scripts, sticking only above 800 by 560 with motion, plain cards without scripts, "panel" picture, name bar slide-in as the `bar` reveal preset, initials drawn in characters for projects without a picture, shared `Badges`). Test-only page `/__projects?n=…` (fixture builds only)
- [x] Task 6: More (black on the dark grid lines, the blurb as one large statement, the stats as a poster set to the full width by CSS alone from widths worked out in `src/lib/poster.ts`, two a line with a red cut, one a line on phones, the stack as large badges by group; no scripts needed, no motion in the mockup for it). Test-only page `/__more?stats=…` (fixture builds only)
- [x] Task 7: Contact (full screen on the grid, the big heading, the email as a slanted black button that turns red; a mailto link without scripts, copies with scripts, says "Copied" for 2 s in a polite live region, and selects the address with "Press Ctrl or Cmd+C" where the browser cannot copy; Enter and Space both copy; underlined links that each hide alone; the drawing in characters behind it on desktop with motion, loaded late). Test-only page `/__contact?email=long|none&github=0…` (fixture builds only)
- [x] Task 8: details (the mockup's "column" sheet: name in a black bar, the first year large and the dates under it, role and badges in a sticky left column; 16:9 lead picture or the drawn initials, the summary large and the body on the right; neighbours as slanted edge panels on wide screens and one bottom bar with Close on phones; a red slash then paper grows out of the opening panel or slide and shrinks back faster; one red slash crosses on a neighbour move; nothing moves with reduced motion; the page behind does not scroll while open). Test-only page `/__details?kind=…` (fixture builds only)
- [x] Task 9: lens cursor (mouse only: an inverting blob that changes shape by section, the mockup's sizes in `src/lib/lens.ts`; black and white on the bands and the details' buttons; lights the characters under it on the hero, work and Contact drawings through `src/lib/lensPoint.ts`; loaded as its own chunk by `CursorGate` only with a fine pointer that hovers, motion allowed and wider than 800px; never on touch)
- [x] Task 10: speed, access and phones. `tests/e2e/budget.spec.ts` (JavaScript budget and layout shift), `sweeps.spec.ts` (reduced motion, no JavaScript, phone), `access.spec.ts` (axe at every page kind, contrast axe cannot read alone, a focus ring of 3:1 or more on every keyboard stop). `scripts/poster-widths.ts` reprints the poster's width table from the font
- [x] Rebuild the mockup's look: name, work, projects, more, contact, then bands, cursor and details transitions
- [x] Phone and reduced motion versions, built together with each section
- [ ] Test on a real iPhone (see "Checks only a person can do"). The mockup has never been on a real phone

### Checks only a person can do (plan 2)

The browser suite runs Chromium only, on a computer. Expect fixes to the slanted shapes.

- [ ] A real iPhone in Safari: the work panels and project slides (sticky, `svh`, `cqh` and `clip-path` on slanted boxes), the details sheet's bottom bar and its grow and shrink, the bands' en-space gaps (U+2002), scrolling feel. Safari older than 18.2 has no CSS `sign()`: the work panels' level row then falls back to a plain row
- [ ] A real Android phone in Chrome: the same list
- [ ] Firefox on a computer: the bands' en-space gaps, the lens (it needs `backdrop-filter`; without it the system cursor stays), the work panels
- [ ] A real 120 Hz screen: the bands' widening and leaning follow the scroll at the same strength as on 60 Hz
- [ ] Open details, then try the menu: it shows over the sheet but cannot be used there (a known quirk; say if it bothers you)

### Watch items

- `scripts/woff2-to-ttf.ts` is a one-off tool (untested on its own, not in the build or CI) that made the preview font from next/font's WOFF2. If Justin agrees to a download, the upstream static League Gothic TTF (OFL) is simpler: drop it in `src/app/og-fonts/` and delete the script.

- JavaScript is now measured as a phone really downloads it (`firstLoadScripts` in `tests/e2e/helpers.ts`: every script response during the load and 5 s after, gzip -9). The 188 KB figures from Tasks 3 to 9 summed every `<script src>` in the HTML, including Next's 39.5 KB `noModule` polyfills, which no modern browser downloads; the real figure was about 150 KB all along. Home page after Task 10: 150.6 KB gzip, 129.2 KB brotli (Vercel serves brotli). About 140 KB of it is React and Next; the site's own code is about 11 KB. The lens (1.3 KB), the work tattoo (1.6 KB) and the contact drawing (1.9 KB) load later, on computers only. The controller accepted this method on 23 December 2026; Justin has been told and can overrule it. By the old method the home page is 188.7 KB gzip -9, which is also what an old browser that ignores `noModule` downloads (for those browsers the site is in effect the plain page without scripts). A script the helper cannot read counts at its transferred size, or fails the test with its address (`tests/e2e/weigh.ts`).
- Details pages' JavaScript, measured the same way (a phone loading `/work/acme` or `/projects/first-project`, 5 s): 153.7 KB gzip, 131.9 KB brotli (the old method gave 191.1 KB after Task 8).
- Details sheet on a real iPhone: not checked yet (the bottom bar, `svh` and the clip-path grow).
- Project slides keep their slanted red edge at every width with scripts; they stick only on screens above 800 by 560 with motion allowed. Phones, short screens and reduced motion show the same slides one after another (as in the mockup). Without scripts they are plain cards.
- Work panels on a real iPhone: not checked yet (the stage is pinned with `position: sticky` and `svh` units).
- Phone menu over the lily: on 375 px the hero's lily reaches the menu; today 2 letter pixels of "Work" (out of 85) sit on a grey glyph at about 2.4:1 (everything over paper is 9.5:1 or better). Left as is in Task 10: fixing it means moving the lily or the menu. Justin to decide (below). Recheck if the lily crop, menu or name changes (`tests/e2e/hero.spec.ts` logs the numbers).
- Small text on phones that keeps the mockup's sizes (the phone sweep allows exactly these): the menu 15 px, badges 15.5 px, code and picture captions 15 px, the details bar's neighbour names 13 px. All reading text is 16 px or more. The sweep's allowance (`MOCKUP_LABELS` in `tests/e2e/sweeps.spec.ts`) has one floor per label (since plan 3 Task 9), so shrinking any of them fails it.
- Escape right after a neighbour move: fixed in plan 2 (`escape.spec.ts`, 6x slowed CPU). Still open: an Escape pressed while a move never arrives (its request hangs) is lost; a second Escape works after 3 s. See Waiting on Justin.

### Plan 3: services and launch (build steps 5 to 7)

- [x] Write the plan (`docs/superpowers/plans/2026-12-24-portfolio-3-services-launch.md`, 12 tasks)
- [x] Task 1: cached reads for outside services. **What the spike found (Next 16.5.3, real `next build` + `next start` against a fake local service, 24 Dec 2026):** `unstable_cache` keeps the last good copy. After one good load, once the copy is stale every request still gets the old value at once while Next retries in the background; a retry that fails is logged and stored nothing, so the old value stays (seen for 15 s of failures on both a per-request route and a timed-refresh page) and the first good retry replaces it. With the service down at build time nothing is stored, the read gives `null` and the page still builds and renders (the block will hide). `'use cache'` was not used: it needs `cacheComponents` turned on for the whole site. Note: Next's log line for a failed retry prints the error message, so loaders must never put a token in one. The proof is `npm run check:service-cache` (`scripts/check-service-cache.ts`: its own build folder, fake service and temporary page and route, PASS or FAIL per point, about two minutes), not the unit suite, whose `tests/unit/service.test.ts` only checks the helper against a model of that behaviour. It is run by hand before any Next upgrade and is not in the default suites or CI. During an outage Next retries on every request that finds the copy stale, not once per refresh time, so Task 4's `/api/song` must limit upstream calls with its own `Cache-Control` and say so. The README (Task 9) must say that a failed refresh keeps the old value
- [x] Task 2: GitHub commits as plain data. Task 3: the commits chart in More
- [x] Tasks 4 to 6: Spotify data and `/api/song`, the login script, the song block
- [x] Task 7: visitor counts (Vercel Web Analytics, plain script; Justin turns it on in the Vercel project, see Waiting on Justin)
- [x] Task 8: link previews, sitemap, structured data (`tests/e2e/seo.spec.ts`)
- [x] Task 9: README, weekly service check, CI artifacts, Dependabot
- [ ] Launch on the domain, keeping the old site for 30 days

## Launch checklist (plan 3, Task 10)

Done on 27 Dec 2026:
- [x] Spotify login made (`npm run spotify:login`); `/api/song` returns real plays on Justin's computer.
- [x] Vercel Production variables added by Justin: `GITHUB_TOKEN`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` (plus the Sanity ones already there). `NEXT_PUBLIC_SITE_URL` left out on purpose (production falls back to `https://justin-abuyuan.xyz`). `GITHUB_TOKEN` is not in `.env.local`, so the chart on Justin's computer is still sample data.
- [x] The stray "Test" job deleted from `development` (a copy was kept in the session's scratch folder, not in the repo).
- [x] "Black Magic II" keeps its full name: the short-name limit is now 14 (`SHORT_NAME_MAX`), checked at 1440 and 375 px.
- [x] `development` copied into `production` with `sanity datasets export` + `import` (17 documents, 6 images, the resume file, no drafts; both datasets matched afterwards).
- [x] Pre-flight on a real production build: `/__*` test pages are 404, `/studio` 200, robots and sitemap fine.

Still to do, in this order:
1. **Merge `dev` into `main`** (Justin's go-ahead). Vercel then makes the first production deploy with the variables above. Dependabot starts opening weekly update pull requests once `.github/dependabot.yml` is on `main` (delete the file first if that is not wanted).
2. **Studio, More document:** switch **Show commits** and **Show Spotify** on (both are off in both datasets, so neither block shows until then).
3. **Justin edits the real wording** in the Studio once it is live: the Jitto line ("load time up 20%" meaning), graduating year, the "currently" line, search title and description, alt text for the three job pictures, the blurb, which email to show.
4. **Vercel project:** Analytics, then Enable (counts start with the deploy after that).
5. **Sanity webhook for the live address and the `production` dataset** (the existing one points at the preview); until then a publish shows up within about 5 minutes. Register the Studio for the real domain in Sanity's project settings.
6. **GitHub variable `SITE_URL`** (Settings, Secrets and variables, Actions, Variables) = the live address; run the "Service check" workflow once by hand.
7. **Backups:** re-run the text and full backup workflows on the filled `production` dataset; do one real restore into an emptied `development` dataset (`docs/restore.md`; Justin types the private age key and the write token himself).
8. **Real devices:** iPhone Safari, Android Chrome (check text does not jump when the fonts arrive: Android has no Arial twin), Firefox, a 120 Hz screen. List differences; each becomes a section-scoped fix.
9. **Domain:** freeze edits on the old site, attach `justin-abuyuan.xyz` to this Vercel project, check every address (`/`, each `/work/<slug>`, each `/projects/<slug>`, `/resume.pdf`, `/studio`, `/api/song`, a 404), paste links into a chat app to see the previews, publish one edit and watch it appear. If it is badly wrong, point the domain back to the old site. Keep the old site 30 days (note the date here).
10. After launch: update this file, decide whether the repo stays public.

## Waiting on Justin

**Before Task 1**
- Does build plan 1 look right?
- Who builds it: one session doing every task with a review at the end (recommended), or a new agent per task (more thorough, but slower and uses more of the plan's limits)?

**Any time**
- The repo is **public**, but the approved plan says private until launch. Keep it or change it?

**From plan 2 (decisions only Justin can make)**
- The details sheet's big first year: built per the brief (Task 8, set in the tall font); the mockup's settled "column" head leaves that place empty. Justin to decide: keep or drop?
- The phone menu's "Work" touching the lily (2 pixels at 2.4:1, above): leave, or move the lily or menu a little?
- Seed the real content into Sanity (plan 1 Task 7) so the look can be checked with real words and pictures
- Plan 3 is written; read it and say if the order or scope is wrong. Task 1 needs nothing from you; GitHub token comes before Task 2, Spotify app before Task 4

**Before plan 3**
- A GitHub token, a Spotify developer app, and Spotify Premium
- Turning on private contributions in the GitHub profile. Without it, the months at Carta look almost empty

**Before launch (Task 8)**
- Is `https://justin-abuyuan.xyz` the real address? Put it in Vercel's Production environment as `NEXT_PUBLIC_SITE_URL` (not needed in `.env.local`).

**After the first production deploy**
- Turn on Web Analytics in the Vercel project settings (Analytics, then Enable). Nothing to type in `.env.local` or Vercel's variables.
- On GitHub (Settings, Secrets and variables, Actions, Variables) add the repository variable `SITE_URL` with the live address, e.g. `https://justin-abuyuan.xyz`. Until then the weekly service check skips. It also uses `SANITY_PROJECT_ID` and `SANITY_DATASET`, already there for the backups. Then run it once by hand from the Actions tab.
- Dependabot (`.github/dependabot.yml`) starts opening weekly update pull requests once this file reaches `main`. Merge one only when its checks pass.

**From plan 3 Task 9**
- An Escape pressed while a neighbour move never arrives (a dead connection) is lost; pressing Escape again after 3 s works. Fixing it means changing `src/sections/Details.tsx` (for example, closing at once when the move is older than a moment, or cancelling the move). Fix it, or leave it?

**Before launch**
- Graduation year, for the line "studying at waterloo, graduating [year]."
- Final blurb and job text. The current blurb is a draft
- Jitto's "load time ↑ 20%" reads as slower. What did it really mean?
- Which email address to show
- Pictures for Carta and Flynn, if the companies allow it, and a larger Black Magic picture
- The tattoo artist's permission to use the design
- Any thoughts on the Spotify and contact sections, which Justin hasn't commented on

## Decisions that are easy to undo by accident

These were tried and settled with Justin. Don't reopen them unless Justin does.

**Kept**
- League Gothic for tall headings, Syncopate for job and project names, Host Grotesk for text
- Red `#c8102e`, paper `#ecedef`, black, seven grid lines, 11° slant
- Hero: the lily drawn in characters, one slice entrance, a role line that scrambles between phrases
- Work: slanted panels, newest open first, dates at the foot, picture at the side
- The tattoo: always in fine characters, low-key, and each piece appears only once
- Cursor: the lens. None on phones
- Details page: name biggest, quiet date under it, badges on the left, only neighbours' names on the edges
- Projects: the slanted "panel" picture. More section: "poster" stats, "weeks" commits, "badges" stack

**Turned down**
- For project pictures: slab, cut and symbols
- A boxed wall of stats, commits drawn as symbols (the details page's big year is not settled: built per the brief, the mockup's settled column leaves it empty, Justin to decide keep or drop; see "Waiting on Justin")
- Mirrored or repeated tattoo pieces, and anything in the lower left of the work section
- Next and previous buttons, and details that simply appear on the right
- Anything that makes the work section feel too much like a game's select screen

## Logo

- **The choice is 3A "Light":** J and A in one thin line, no crossbar, one slanted cut and a red foot. The master is `brand/ja-mark.svg`.
- The favicons use thicker lines on a black square, because the thin version breaks up at 16 px. `apple-icon.png` keeps the thin lines.
- All rounds are in Figma: <https://www.figma.com/design/6DYdL02t7ErHi2kKMlSTJb>
- Justin turned down the others as too blocky or not simple enough. It hasn't been checked against existing trademarks.

## Good to know

- Facts checked on 22 December 2026: `sanity` 7.1.0 and `next-sanity` 13.5.2 accept Next 16 and React 19.3. Sanity's free plan has public datasets only, 3 days of history and probably 2 datasets (confirm at setup).
- Spotify needs the app owner to have Premium, and its login ends after 6 months. It refuses `localhost`, so use `127.0.0.1`.
- No Redis (decided 24 Dec 2026). Spotify's login is a secret in Vercel's settings; GitHub and Spotify answers use Next's data cache (plan 3).
- `graft/` isn't in the repo. It's a local cache and isn't needed.
