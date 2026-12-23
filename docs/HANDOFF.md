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
| Build plan 2 (look) | Written (`docs/superpowers/plans/2026-12-23-portfolio-2-look.md`), styling in Tailwind v4. On branch `dev`: Task 1 (type, colour, menu, 404), Task 1b (move to Tailwind) and Task 2 (name, phrase line, drawn lily, strip entrance), Task 2b (shared scroll triggers), Task 3 (bands and the wipe between sections), Task 4 (work panels and the tattoo), Task 5 (project slides), Task 6 (More: blurb, stats poster, stack badges), Task 7 (Contact: copy email button, links, background drawing), Task 8 (details sheet: column layout, rich text, neighbour edges and phone bar, grow and shrink transition) and Task 9 (lens cursor on computers) done. Task 3b fixed the bands' layout shift while scrolling: the red row's 12 repeats are one text run when moving, so its widening moves no box (measured CLS 0 on wheel scrolling and jumps; the bands are no longer left out of any CLS test), and `--v` now counts 60 Hz frames on every screen rate. **Next: Task 10** |
| Build plan 3 (services and launch) | Not written, on purpose. Written when plan 2 is finished |
| Website code | **Editor changed from Payload to Sanity on 22 Dec 2026** (Payload would not run for Justin). Plan 1 code is built, reviewed and merged to `main` (Tasks 1 to 8, plus the code of Task 4). Open hand steps: Studio upload checks, seeding content, the backup workflows and one real restore, Justin's trial (Task 9). Sanity project `hvobw0bj`, Vercel preview and the publish webhook work |

**Next action:** (1) Studio hand-check: bad link, SVG, 11 MB picture, details pictures need alt text. (2) Make a `portfolio-seed` Editor token, add `SANITY_API_WRITE_TOKEN` to `.env.local`, run `npm run seed -- --dataset development`, check it in `/studio`, then production with `--yes-production`. (3) Rerun the backup workflows (the text one failed only because production was empty, under 1 KB) and do the real restore into `development` (see `docs/restore.md`). (4) Task 9.

## How to add a scroll animation

Scrubbed = follows scroll position. Reveal = fires once past a threshold and runs to the end, whatever the visitor does next.

1. Reveal: `<div data-reveal="up">` (presets: `fade`, `up`, `left`, `right`, `slant`, and `bar`, which leaves the element in place and slides its child in from `--bar-from` along the slant: the project names). Extras: `data-threshold="0.3"`, `data-delay="120"` (ms), `data-reveal-repeat` (plays out and in, never half-way), `style="--reveal-ms:900"` (duration, default 600). Styles can key on `data-[in=true]:`.
2. Scrub: `<div data-scrub style={{ transform: 'translateX(calc(var(--p, 0) * 40vw))' }}>`. `--p` runs 0 to 1 while it crosses the screen. `--v` is the smoothed scroll speed (px per 60 Hz frame on any screen rate, signed, 0 at rest; only updated while on screen). Pinned effects: make the tall element `.stage` and put `data-scrub="sticky"` on its sticking child; `--p` then follows the `.stage`, and `--pin` runs 0 to 1 through the pinned part (top at the top edge to bottom at the bottom edge). See `Band.tsx`. Under reduced motion none of these are set, so always write `var(--p, 0)` (and `--pin`, `--v` the same way). For styles that should exist only when moving (scripts on, screen, motion allowed) use the `moving:` variant.
3. Progress as a number in code (not only as `--p`): `subscribeScrub(el, (p, visible) => ...)` from `src/lib/triggers.ts`, where `el` is a `data-scrub` element or a `.stage` with a `data-scrub="sticky"` child (then `p` is the pinned progress). Called on every update while on screen and once on leaving; never under reduced motion. Return value unsubscribes. `WorkPanels.tsx` uses it to pick the open panel.
4. Rule: no per-section scroll listeners or observers. Use `data-reveal` or `data-scrub`. If a new effect needs more, extend `src/lib/triggers.ts` and its tests (`src/sections/Triggers.tsx` is the only code that watches the scroll).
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
- [ ] Rebuild the mockup's look: name, work, projects, more, contact, then bands, cursor and details transitions
- [ ] Phone and reduced motion versions, built together with each section
- [ ] Test on a real iPhone at the end of each section. The mockup has never been on a real phone

### Watch items

- Details pages' JavaScript: 191.1 KB gzip after Task 8 (189.2 KB before; the sheet's transition and controls). Home page unchanged by Task 8 (188.1 KB).
- Details sheet on a real iPhone: not checked yet (the bottom bar, `svh` and the clip-path grow).
- Home page JavaScript: 188.1 KB gzip after Task 7 (187.1 KB after Task 5 and 6; Task 7 added 0.9 KB for the copy button and the drawing's loader) (target 170 KB; Task 4 left it at 186.8 KB, Task 5 added 0.4 KB; the tattoo and the drawn initials load later). Find savings before launch.
- Project slides keep their slanted red edge at every width with scripts; they stick only on screens above 800 by 560 with motion allowed. Phones, short screens and reduced motion show the same slides one after another (as in the mockup). Without scripts they are plain cards.
- Work panels on a real iPhone: not checked yet (the stage is pinned with `position: sticky` and `svh` units).
- Phone menu over the lily: on 375 px the hero's lily reaches the menu; today 2 letter pixels of "Work" sit on a grey glyph at about 2.4:1 (everything over paper is 9.5:1 or better). Fine now; recheck if the lily crop, menu or name changes (`tests/e2e/hero.spec.ts` logs the numbers).

### Plan 3: services and launch (build steps 5 to 7)

- [ ] Write the plan
- [ ] GitHub commits, Spotify with its reconnect button, visitor counts
- [ ] Speed, accessibility, link previews, sitemap, README
- [ ] Launch on the domain, keeping the old site for 30 days

## Waiting on Justin

**Before Task 1**
- Does build plan 1 look right?
- Who builds it: one session doing every task with a review at the end (recommended), or a new agent per task (more thorough, but slower and uses more of the plan's limits)?

**Any time**
- The repo is **public**, but the approved plan says private until launch. Keep it or change it?

**Before plan 3**
- A GitHub token, a Spotify developer app, and Spotify Premium
- Turning on private contributions in the GitHub profile. Without it, the months at Carta look almost empty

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
- A giant year on the details page, a boxed wall of stats, commits drawn as symbols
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
- Spotify's login and saved answers go in Upstash Redis (plan 3), because Sanity's free datasets are public.
- `graft/` isn't in the repo. It's a local cache and isn't needed.
