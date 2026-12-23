# Portfolio Plan 2: The Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the plain, working site from plan 1 into the site in `reference/mockup/index.html`: same shapes, type, colour, motion and phone versions, still working with JavaScript off, with reduced motion, and with any content missing.

**Architecture:** The data, links, details routing and keyboard behaviour from plan 1 stay as they are. This plan only changes markup and adds CSS and small client components. Every section keeps its server component (it renders real, readable HTML and real links) and gets a small client "enhancer" for the parts that need JavaScript (hero drawing, panel selection, scroll effects, cursor). Without JavaScript or with reduced motion the page is the plain readable version, styled with the same type and colours.

**Tech Stack:** Next.js 16.5.3 App Router, React 19, Tailwind CSS v4 (`tailwindcss` and `@tailwindcss/postcss`, exact pins) with the mockup's values as `@theme` tokens, plus one small plain-CSS file for what utilities cannot say (no animation library), `next/font` for League Gothic, Host Grotesk and Syncopate, `<canvas>` for the character drawings, CSS `clip-path`, `mix-blend-mode` and `backdrop-filter`, `IntersectionObserver` and `requestAnimationFrame` for scroll effects. Tests: Vitest for pure logic, Playwright for behaviour at 1440×820 and 375×812.

**Spec:** `docs/2026-12-22-portfolio-architecture.md` (sections 4 Scroll, 10 Quality targets, 11 Testing). Where words and mockup disagree about looks, `reference/mockup/index.html` wins (CLAUDE.md). Plan 1 is `docs/superpowers/plans/2026-12-22-portfolio-1-foundation.md`.

## The mockup's settled choices

The mockup carries test switches for alternatives. The ones Justin kept are the defaults in the mockup's script. Build **only these**; do not port the other variants, the `.lab` panel, `?calm`, `?empty` or `?dates=` switches, or the fake placeholder jobs.

| Choice | Keep | Not built |
|---|---|---|
| Year on the work panels (`data-date`) | `foot` | `big`, `slant` |
| Tattoo drawing over work (`data-ink`) | `outside` | `inside`, `through`, `spill`, `edge` |
| Job picture (`data-thumb`) | `side` | `top`, `all` |
| Project picture shape (`data-frame`) | `panel` | `plain`, `slashes`, `frame`, `symbols` |
| Details layout (`data-head`) | `column` | `poster` |
| Details neighbours (`data-nav`) | `edges` on wide screens, `bar` on phones | none |
| Stats (`data-stats`) | `poster` | `select`, `grid` |
| Commits (`data-commits`) | `weeks`, built in plan 3 | `months`, `cal` |
| Stack (`data-stack`) | `badges` | `columns`, `rows` |
| Cursor (`data-cursor`) | `lens` | `off` |
| Tattoo characters (`data-tattoo`) | `fine` | the other `LOOKS` |

**Not in this plan (plan 3):** the commits chart and the Spotify block need real data, so their look is built with them. In this plan the More section shows the blurb, the stats and the stack.

## Global Constraints

- Exact pins with no `^` for any package added. Prefer adding none: fonts come from `next/font/google`, drawings from `<canvas>`.
- **Styling is Tailwind CSS v4 (Justin's decision, 23 Dec 2026).** Colours, fonts, spacing and the two angles live as `@theme` values in `src/app/(site)/globals.css` (`--color-paper`, `--color-rule`, `--color-accent`, `--font-tall`, `--font-wide`, `--font-body`, `--spacing-pad`, `--ease-out-expo`). Components use utility classes. Anything utilities cannot say (the slanted `clip-path` shapes, `mix-blend-mode`/`backdrop-filter` stacks, canvases, keyframes, sticky stage maths) goes in named classes in `src/styles/shapes.css`, not in long `[arbitrary-value]` chains. Never use `@apply` to rebuild old class names; never use `!important` except where the mockup does for the same reason. The Tailwind `dark:` variant is not used. Variants for `.js`, `motion-reduce:` and phones (`max-[800px]:`) are used instead of separate stylesheets. No animation library; CSS transitions and `requestAnimationFrame` only.
- Headings on the site are ALL CAPS and other text is lowercase with periods, both done in CSS (`text-transform`); stored text keeps normal capitals. Emails, links' visible URLs and code blocks are not lowercased.
- `src/sections` never imports `sanity`, `next-sanity` or `@sanity/*`. Data arrives as props.
- Public reads never include drafts. Tests never touch the real datasets (e2e keeps `CONTENT_SOURCE=fixture`).
- Keys never in code; keep `.env.example` current if a task reads a new variable (none expected).
- **Quality targets (spec section 10):** main content visible on a mid-range phone on 4G under 2.5 s; response to a tap under 200 ms; layout shift under 0.1; JavaScript on the home page under 170 KB compressed; no visible scroll stutter. Canvas drawings stop when off screen and draw at no more than 2× pixel ratio. Phones get the simpler mockup versions and never load the lens cursor.
- **Reduced motion** (`prefers-reduced-motion: reduce`): bands become plain headings, nothing slides, scrambles or animates, details open instantly, nothing flashes.
- **Keyboard:** everything reachable with visible focus (the mockup's `:focus-visible` is a 3px accent outline with 3px offset). Contrast at least 4.5:1, or 3:1 for large text. Pictures behind the menu get the dark fade.
- **Content missing:** no picture on a project draws its initials in the tattoo's characters; no picture on a job shows no picture and its details use drawn initials; no links, badges or body disappears without a gap; no published projects or no stats or stack hides the whole section, its band and its menu link (plan 1 already hides the menu link).
- The site must still work and read well with JavaScript off. The `<html>` gets class `js` from a tiny inline script in the layout; CSS that hides or rearranges content for an effect is always scoped under `.js`.
- **Scroll effects use the shared mechanism from Task 2b** (`data-reveal`, `data-scrub`). No section adds its own scroll listener or `IntersectionObserver`; if an effect needs something the mechanism lacks, extend `triggers.ts` and its tests.
- No `eslint-disable` without a one-line reason. Every task ends with `npm test`, `npm run typecheck`, `npm run lint` clean and `npm run test:e2e` passing at both viewports (use `PW_CHROMIUM_PATH` if the local Chromium revision is missing).
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

These are inputs the spec implies but no layout test would naturally exercise. Each has a test in the task that owns the code.

1. **Long names and many jobs:** a company or project name of 60+ characters with no spaces, and 1, 2, 6, 7 and 11 jobs. Nothing overlaps, overflows or goes off screen; the far panels shrink above 6 jobs (Task 4); one job and two jobs still look intentional.
2. **JavaScript off or late:** the plain scroll must be readable, every link must work, and the first paint must not jump when the enhancers start (Tasks 2 to 8).
3. **A 375 px phone with slanted shapes:** no sideways scrolling anywhere, including details, the bands and the hero strip (every task; Task 10 checks all pages).
4. **Awkward pictures:** missing, 1 px, very wide (21:9) and very tall pictures in jobs, projects and details; missing alt text never breaks rendering (Tasks 4, 5, 8).
5. **Keyboard and screen reader through effects:** tabbing through the work panels, closing details with focus returning, the copy-email button announcing "copied", and the lens cursor never hiding the real cursor on touch or when reduced motion is on (Tasks 4, 7, 8, 9).

---

## File Structure

| File | Responsibility |
|---|---|
| `src/app/(site)/globals.css` | `@import "tailwindcss"`, the `@theme` values, base layer (resets, focus ring, selection, grid background, caps and lowercase rules) |
| `src/styles/shapes.css` | the few named classes utilities cannot say: slanted clip-paths, blend and backdrop stacks, keyframes (`.tall`, `.wide`, `.slant`, `.grid-bg`, band and wipe shapes, lens blob) |
| `src/app/fonts.ts` | the three `next/font/google` fonts and their CSS variables |
| `public/art/{lily,tattoo-line,tattoo-lilies,sword}.svg` | copied from `reference/mockup/assets/` |
| `src/lib/motion.ts` | `prefersReducedMotion()`, `isPhone()`, `onVisible(el, cb)` (IntersectionObserver wrapper), `rafLoop(cb)` that stops when off screen |
| `src/lib/glyphs.ts` | pure functions that turn text into the tattoo's character grid (initials, lines); unit tested |
| `src/sections/Name.tsx` + `NameEnhancer.tsx` | server markup + client hero drawing, entrance and phrase decoding |
| `src/lib/triggers.ts` + `src/sections/Triggers.tsx` | the shared scroll mechanism: `data-reveal` (fire once or repeat at a threshold) and `data-scrub` (`--p` progress) |
| `src/sections/Band.tsx` | the slanted band between sections |
| `src/sections/WorkPanels.tsx` | client component that makes the work list into slanted panels |
| `src/sections/ProjectSlides.tsx` | client component for the stacked project slides |
| `src/sections/Cursor.tsx` | the lens cursor, loaded only on desktops with a mouse |
| `tests/e2e/look.spec.ts` | new browser tests for this plan |

## Interfaces carried over from plan 1

- `getJobs(): Promise<Job[]>` newest first; `getProjects(): Promise<Project[]>` in the editor's order; `getSite()`, `getMore()`; types `Job`, `Project`, `SiteInfo`, `More`, `Picture` in `src/lib/types.ts`.
- `formatRange(start, end)`, `currentlyLine(...)` in `src/lib/dates.ts`.
- `OpenLink` (`href`, `id`, children) opens details and remembers the opener; `Scroll` marks the page `inert` while details are open; `Details` (`kind`, `slug`, `title`, `previous`, `next`, children) owns Escape, arrows, focus trap and Back behaviour. **Tasks here restyle these; they must not change the behaviour or the ids (`work-<slug>`, `projects-<slug>`, `open-<kind>-<slug>`).**
- Existing e2e tests (17 at both viewports) must keep passing; update selectors only where markup legitimately changed and say so in the report.

---

### Task 1: Type, colour, menu and the base page

**Files:**
- Create: `src/app/fonts.ts`, `public/art/*.svg` (copy the four files from `reference/mockup/assets/`)
- Modify: `src/app/(site)/layout.tsx` (fonts on `<html>`, `js` class script, import base.css), `src/app/(site)/globals.css` (remove what base.css replaces; keep only what plan 1 still needs), `src/sections/Menu.tsx`, `src/app/(site)/not-found.tsx`, `src/app/global-not-found.tsx`
- Test: `tests/e2e/look.spec.ts`

**Interfaces:**
- Produces: CSS variables `--paper #ecedef`, `--rule #cdd0d5`, `--accent #c8102e`, `--tall`, `--wide`, `--body`, `--pad clamp(16px,2.4vw,40px)`, `--sk skewX(-11deg)`, `--un skewX(11deg)`, `--ease cubic-bezier(.16,1,.3,1)`; classes `.tall` (League Gothic, uppercase, line-height .88) and `.wide` (Syncopate 700, uppercase, letter-spacing -.045em); `html.js`; `<html data-motion>` is **not** used (reduced motion is a plain media query).
- Produces: `src/lib/motion.ts` exports `prefersReducedMotion(): boolean`, `isPhone(): boolean` (`matchMedia('(max-width:800px)')`), `onVisible(el: Element, cb: (visible: boolean) => void): () => void`.

- [ ] **Step 1: Write failing browser tests** in `look.spec.ts`: (a) body background is `rgb(236, 237, 239)`; (b) the computed font family of `h1` contains "League Gothic" and of body text "Host Grotesk"; (c) `h2` text renders uppercase (`text-transform: uppercase` computed) while its textContent keeps normal capitals; (d) menu links are `mix-blend-mode: difference` and fixed; (e) `/nope` 404 uses the same fonts and still has the link home; (f) no horizontal scroll at both viewports (`scrollWidth <= clientWidth`) on `/`, a job page and `/nope`.
- [ ] **Step 2: Run** `npm run test:e2e -- look.spec.ts`; expect the new tests to fail.
- [ ] **Step 3: Implement `fonts.ts`** with `next/font/google`: League Gothic (variable `wdth` axis 75–100), Host Grotesk (300–800), Syncopate 700, each with `display: 'swap'` and a CSS variable; apply the variables on `<html>`.
- [ ] **Step 4: Implement `base.css`** by porting the mockup's `:root`, resets, `body` (`font:400 17px/1.5`, `text-transform:lowercase`, `overflow-x:clip`), `.tall`, `.wide`, `.sr`, selection, focus ring, and the grid background `--grid`. Copy values verbatim from mockup lines 9 to 27; do not copy any variant selectors.
- [ ] **Step 5: Port the menu** (mockup `.menu`, lines ~19 to 22): fixed, `mix-blend-mode: difference`, the name on the left linking to `#top`, section links on the right; "Contact" hidden on phones (`.opt`). `Menu.tsx` keeps its props (`links`) and adds a left link with the site name (new prop `name: string`; the layout passes `site.name`).
- [ ] **Step 6: Inline script** in the layout `<head>`: `document.documentElement.classList.add('js')`. Keep it a literal string, no external file.
- [ ] **Step 7: Style the 404 pages** with `.tall` heading, the paper background, and the link home as a skewed black button (reuse the mockup's `.mail` look, lines ~185 to 187).
- [ ] **Step 8: Run** unit, typecheck, lint, e2e at both viewports; expect all pass. Compare a screenshot of the top of the page at both sizes to the mockup; save both to `.superpowers/sdd/<plan>/task-1-*.png` for Justin.
- [ ] **Step 9: Commit** `feat: type, colour, menu and base page`.

### Task 1b: Move the base to Tailwind

Task 1 was built in plain CSS before Justin chose Tailwind. This task converts it so every later task starts on Tailwind. It changes how the styling is written, not how anything looks.

**Files:**
- Create: `postcss.config.mjs`, `src/styles/shapes.css`
- Modify: `package.json` and lockfile (add `tailwindcss` and `@tailwindcss/postcss`, **exact pins, no `^`**, versions that support Next 16.5.3 and Node 24), `src/app/(site)/globals.css`, `src/app/fonts.ts` (variable names that feed `@theme`), `src/app/(site)/layout.tsx`, `src/sections/Menu.tsx`, `src/app/(site)/not-found.tsx`, `src/app/global-not-found.tsx`, delete `src/styles/base.css` and `src/styles/menu.css`
- Test: `tests/e2e/look.spec.ts` (must pass unchanged)

**Interfaces:**
- Consumes: Task 1's visual result and the six `look.spec.ts` tests, which are the safety net: they must pass **without edits** (selectors may not change).
- Produces: `@theme` tokens listed in Global Constraints; custom classes `.tall` and `.wide` kept as named classes in `shapes.css` (League Gothic uppercase line-height .88; Syncopate 700 uppercase letter-spacing -.045em) because the mockup uses them on many elements; utilities for everything else in Menu and 404.

- [ ] **Step 1: Install** the two packages with exact versions and add `postcss.config.mjs` with the Tailwind plugin. Record the versions in the report. Update `.env.example` only if a variable was added (none expected).
- [ ] **Step 2: Run the Task 1 browser tests first** to confirm they still pass before any conversion (baseline), then convert.
- [ ] **Step 3: Convert** `globals.css` to `@import "tailwindcss"` plus `@theme` plus a small `@layer base` for resets, the focus ring (3px accent outline, 3px offset), selection, the lowercase body rule and the grid background; keep plan 1's `.details`, `.not-found`, `inert` and overlay rules working (convert them too, behaviour unchanged).
- [ ] **Step 4: Convert** `Menu` and both 404 pages to utility classes. Plain CSS left in `shapes.css` must be justified by a one-line comment saying why utilities cannot say it.
- [ ] **Step 5: Run** unit, typecheck, lint, `npm run build`, and e2e at both viewports. Compare a before and after screenshot at both sizes; they must look the same (record any pixel difference you cannot explain). Record the home page JS size before and after.
- [ ] **Step 6: Commit** `refactor: move the base look to Tailwind`.

### Task 2: Name (the hero)

**Files:**
- Create: `src/sections/NameEnhancer.tsx`, `src/lib/glyphs.ts`, `tests/unit/glyphs.test.ts`
- Modify: `src/sections/Name.tsx`

**Interfaces:**
- Consumes: `SiteInfo` (`name`, `phrases`, `status`, `currently`), `onVisible`, `prefersReducedMotion`, `isPhone` from Task 1.
- Produces: `glyphGrid(text: string, cols: number): string[]` and `initialsOf(name: string, max?: number): string` in `glyphs.ts`; `<NameEnhancer phrases={string[]} />` (client).

Written in Tailwind (see Global Constraints). Look: the name set huge in `.tall`, first name left and last name stepped in (`.n1`, `.n2`), the role line decoding between `phrases` with a blinking red caret, the status and "currently" lines under it, the lily drawn in characters behind it on a canvas, and the strip entrance (one red-edged black strip sweeps across; ahead of it the name is scrambled and the lily is missing). Mockup lines 28 to 53 (CSS) and 519 to 572 (script).

- [ ] **Step 1: Unit tests (RED)** for `initialsOf`: `'Justin Abuyuan' → 'JA'`, `'Intro Hub' → 'IH'`, `'' → ''`, `'Black Magic II: Phantom’s Causatum' → 'BM'` with `max` 2, a single word gives its first letter, emoji and accented letters are kept whole. For `glyphGrid`: a 1-row result has `cols` characters, empty text gives `[]`, output uses only the tone set `/:+=xz01{}#%&@8B` and spaces.
- [ ] **Step 2: e2e tests (RED)**: the `h1` has accessible name equal to the stored name (not the scrambled text); the visible phrases never equal an empty string; with reduced motion the entrance is skipped and the name is readable immediately (no scrambled characters in `textContent` at any time, sampled at 0, 300 and 1500 ms); with JS disabled the name, phrases joined, status and "currently" are all visible; `currently` empty hides its line without a gap; canvas has `aria-hidden="true"`; at 375 px the hero has no sideways scroll.
- [ ] **Step 3: Implement markup.** Server `Name.tsx` renders `h1` with `aria-label={name}` and the two visible spans `aria-hidden`, a screen-reader-only first phrase, the phrase line, status and currently. The entrance, the decode and the canvas live in `NameEnhancer` (client), which is the only part that may change text content and must restore the real words when done or when reduced motion is on.
- [ ] **Step 4: Implement `glyphs.ts`** (pure) and use it for the lily and later drawn initials. The lily SVG (`/art/lily.svg`) is rasterised to a small offscreen canvas once to produce the character brightness map (mockup `cover` function, line ~590).
- [ ] **Step 5: Canvas rules:** `devicePixelRatio` capped at 2; the animation loop (`rafLoop`) stops when the hero is off screen (`onVisible`) and on `visibilitychange`; the entrance plays once per visit (`sessionStorage` key `hero-seen`); phones use the simpler version (`isPhone`): smaller glyph size and the narrower strip, same as the mockup's `max-width:800px` rules.
- [ ] **Step 6: Style it in Tailwind** (hero, intro, name, saying, caret, about, strip; shapes the utilities cannot say go in `shapes.css`), scoped under the `js:` variant wherever it hides text for the entrance.
- [ ] **Step 7: Run all checks.** Measure the home page JS size (`npm run build` output) and record it in the report. Screenshots at both viewports.
- [ ] **Step 8: Commit** `feat: name, role line and drawn lily`.

### Task 2b: Scroll triggers (one shared mechanism)

Justin plans more scroll animation than the mockup has: some scrubbed by scroll position, and some that play on their own when the visitor scrolls past a threshold. This task builds the two mechanisms once, so every later section (and later additions) uses markup instead of its own scroll code. It lands before the bands and sections so they consume it.

**Files:**
- Create: `src/lib/triggers.ts` (pure logic), `src/sections/Triggers.tsx` (client, mounted once), `tests/unit/triggers.test.ts`, `tests/e2e/triggers.spec.ts`
- Modify: `src/app/(site)/layout.tsx` (mount `<Triggers />` once, inside `<Scroll>`), `src/styles/shapes.css` (the reveal presets), `docs/HANDOFF.md` (a short "how to add a scroll animation" note)
- As built (updated after the final review): `Triggers.tsx` has its own observer and frame loop rather than reusing `onVisible`/`rafLoop` from `motion.ts` (they make one observer per element and run every frame). The hero (`NameEnhancer.tsx`, Task 2) predates this task and keeps its own `onVisible` observer and frame loop; it is the one documented exception.

**Interfaces:**
- Produces, **markup contract** (no JavaScript written per element):
  - `data-reveal="<preset>"`: plays once when the element passes the threshold. Presets: `fade`, `up`, `left`, `right`, `slant` (a skewed clip-path wipe, the mockup's angle) and `bar` (added in Task 5: the element stays put and its child slides in along the slant from `--bar-from`). Optional `data-threshold="0.3"` (fraction visible, 0 to 1, default `0.3`; elements taller than the screen count once nearly a screenful shows), `data-reveal-repeat` (toggle in and out instead of once), `data-delay="120"` (ms, 0 to 2000), `data-reveal-root-margin="0px 0px -10% 0px"` (optional; a second observer exists only for an element that asks for its own margin). Duration: `--reveal-ms` (default 600), read by both the CSS transition and Triggers.
  - Run to completion: once a reveal changes `data-in` it does not change again until that change has finished playing (delay plus `--reveal-ms`; pure function `canFlip(startedAt, now, durationMs)`); a repeat reveal never stops half-way.
  - `data-scrub`: the element gets CSS variables `--p` from 0 to 1 while it crosses the screen (0 when its top reaches the bottom of the screen, 1 when its bottom leaves the top) and `--v`, the smoothed scroll speed (px per 60 Hz frame on any screen rate, 0 at rest). `data-scrub="sticky"` takes the progress of its nearest parent `.stage` instead (a JS hook only: `.stage` has no CSS of its own) and also gets `--pin`, 0 to 1 through the pinned part. `data-scrub-quiet` (added after the final review): no CSS variables are written on that element; it is tracked only so code can read its progress (Contact and the work stage).
  - Progress as a number in code: `subscribeScrub(el, (p, visible) => ...)` in `triggers.ts` (Triggers calls `emitScrub` for every tracked target; `p` is `--pin` for a sticky stage, otherwise `--p`). WorkPanels and ContactInk use it; nothing else listens to the scroll.
  - State is exposed as `data-in="true"|"false"` on revealed elements; styles key on it (`data-[in=true]:`).
- Produces, **pure functions** in `triggers.ts`: `clampThreshold(value: string | undefined): number` (default 0.3, clamped 0 to 1, junk gives the default), `clampDelay(value: string | undefined): number` (0 to 2000, junk gives 0), `progressOf(rect: { top: number; height: number }, viewportHeight: number): number` (0 to 1, clamped; height 0 returns 0 or 1 by whether the top is above the bottom edge), `nextIn(current: boolean, intersecting: boolean, repeat: boolean): boolean` (once mode never goes back to false).
- Rules for the mechanism (as built): ONE `IntersectionObserver` for all reveals and scrubs (thresholds 0 to 1 in 21 steps; the threshold is checked in code) and ONE scroll listener plus ONE resize listener (both passive, sharing one `requestAnimationFrame` frame, so a phone turning without a scroll also updates `--p` and `--pin`) for all scrubs; scrub work happens only for elements currently visible, and each frame measures every visible target before writing to any (one layout per frame); reveals and scrubs use `transform`, `opacity`, `clip-path` and CSS variables only (never width, height or top), so they cannot shift layout; elements added after load (details pages, content refreshes) are picked up by one `MutationObserver` on `document.body` (both `#scroll` and the details are inside it), removed on unmount. Separately, three small `MutationObserver`s watch only the `inert` attribute on `#scroll` (the hero, the work tattoo and the contact drawing, `WorkTattoo.ts` and `ContactTattoo.ts`) so their loops pause under the details sheet; they never watch the scroll. (The final review counted four; Triggers' own observer watches `document.body` for added and removed elements, not `inert`.)
- Hidden-until-revealed styles are scoped under the `js:` variant and inside `@media (prefers-reduced-motion: no-preference)`, so with JavaScript off, with reduced motion, or in print, everything is simply visible. Elements already on screen at load are marked in before first paint of the page's visible area, so there is no flash of hidden content above the fold.

- [ ] **Step 1: Unit tests (RED)** for the four pure functions: `clampThreshold('0.5') → 0.5`, `('2') → 1`, `('-1') → 0`, `('abc') → 0.3`, `(undefined) → 0.3`; `clampDelay('120') → 120`, `('9999') → 2000`, `('-5') → 0`, `('x') → 0`; `progressOf({top: 800, height: 400}, 800) → 0`, `({top: -400, height: 400}, 800) → 1`, `({top: 200, height: 400}, 800) → 0.5`-style midpoint (exact formula: `(viewport - top) / (viewport + height)` clamped); `nextIn(true, false, false) → true`, `(true, false, true) → false`, `(false, true, false) → true`.
- [ ] **Step 2: e2e tests (RED)** in `triggers.spec.ts` at both viewports, using a test-only fixture page `src/app/(site)/__triggers/page.tsx` that exists **only when `CONTENT_SOURCE=fixture`** (404 otherwise; verify it is absent from a normal build) with a spacer, one element per preset, one `data-reveal-repeat`, one `data-delay="300"`, one `data-threshold="0.9"` and a tall `data-scrub` element: below threshold `data-in` is `false`; after scrolling past it flips to `true` and the computed opacity reaches 1; the 0.9 threshold flips later than the default; repeat mode goes back to `false` when scrolled away and `true` again when back; once mode stays `true`; the delayed one is still `false` at 100 ms and `true` after 500 ms; `--p` of the scrub element is 0 at the top, between 0.4 and 0.6 near the middle, 1 after it has passed; an element appended by script after load is observed; elements in the first screen are `true` immediately after load with no frame where they are hidden (sample `opacity` right after `DOMContentLoaded`); `prefers-reduced-motion: reduce`: everything visible and `data-in` still set, no transitions running (`document.getAnimations()` empty); JavaScript disabled: everything visible; print media: everything visible; no layout shift (CLS under 0.01 while scrolling the whole page); only one `IntersectionObserver` and one scroll listener are created (the test counts constructions by wrapping the globals before load).
- [ ] **Step 3: Implement** `triggers.ts` and `Triggers.tsx` (client, renders `null`, started in an effect, everything torn down on unmount). Reveal presets in `shapes.css`, each with a one-line comment: `fade`, `up` (translateY 24px), `left`/`right` (translateX 40px), `slant` (clip-path polygon along the 11° angle), all with `transition: opacity .6s var(--ease-out-expo), transform .6s var(--ease-out-expo), clip-path .6s var(--ease-out-expo)`.
- [ ] **Step 4: Measure.** Home page JS before and after (report both). The mechanism must add under 2 KB compressed. If it adds more, say why.
- [ ] **Step 5: Document** in `docs/HANDOFF.md`: a ten-line "How to add a scroll animation" with the two markup examples and the rule "no per-section scroll listeners; use `data-reveal` or `data-scrub`; if a new effect needs more, extend `triggers.ts` and its tests".
- [ ] **Step 6: Run all checks;** commit `feat: shared scroll triggers`.

### Task 3: Bands and the wipe between sections

**Files:**
- Create: `src/sections/Band.tsx`
- Modify: `src/app/(site)/layout.tsx`

**Interfaces:**
- Produces: `<Band text="Work experience" direction="down" | "up" />`, rendered between sections. It is `aria-hidden` (decorative); the section's own heading is the accessible name.

Written in Tailwind (see Global Constraints). Look: five slanted rows of the section's name, the middle one red and wide, scrolling sideways with the page while a black or paper wipe crosses. Mockup lines 46 to 53 (CSS) and 425 to 426 (script).

- [ ] **Step 1: Tests (RED).** A band renders only if the section after it renders (no band for a hidden section); every band is `aria-hidden="true"`; with reduced motion bands are replaced by one plain heading-size line (computed `position: static`, `height: auto`), nothing transforms; with JS off a band is the same plain line; no band text is read by axe as an unlabeled region.
- [ ] **Step 2: Implement** `Band` with the sticky `.shift` stage; the `--f` wipe progress comes from the shared `data-scrub="sticky"` mechanism of Task 2b (no band scroll listener). Bands off screen do no work.
- [ ] **Step 3: Layout:** insert bands before Work ("Work experience", down), Projects ("Projects", up), More ("More", down) and Contact ("Contact", up), each only when its section renders.
- [ ] **Step 4: Run all checks;** screenshot a band mid-scroll at both viewports.
- [ ] **Step 5: Commit** `feat: bands between sections`.

### Task 4: Work

**Files:**
- Create: `src/sections/WorkPanels.tsx`, 
- Modify: `src/sections/Work.tsx`, `src/sections/Picture.tsx` (add a `bw` option: grayscale, colour on hover)

**Interfaces:**
- Consumes: `Job[]` newest first, `formatRange`, `OpenLink`.
- Produces: `<WorkPanels jobs={Job[]} />` (client enhancer). Server markup stays the plain list of links from plan 1; the enhancer reads it and adds the panel behaviour, so no content depends on JavaScript.

Written in Tailwind (see Global Constraints). Look: tall slanted panels side by side (one per job, vertical name and year at the foot), the newest job open and wide with its name, dates, role, summary and "see details" link, and a black-and-white side picture that turns to colour on hover; clicking another panel scrolls the pinned stage and opens that panel; more than 6 jobs shrink the far panels; on phones panels stack vertically with a smaller slant. The tattoo drawing sits over all panels (`outside` variant: lighter lines on dark panels, untouched on the open one). Mockup lines 54 to 115 and 259 to 288 (CSS), 427 to 472 and 586 to 612 (script).

- [ ] **Step 1: Unit tests (RED)** in `tests/unit/panels.test.ts` for pure helpers in `src/lib/panels.ts`: `panelGrow(index, open, count): number` (open panel 1, neighbours `.42` shrink only when `count > 6`), `openIndexAtScroll(progress, count): number` (0 at progress 0, `count-1` at 1, clamped, `count` of 0 returns -1), `wideOpen(count)` (`count > 6 ? 8.8 : 7.4`).
- [ ] **Step 2: e2e tests (RED)** at both viewports: the newest job is open on load; Tab reaches each panel's button and each "see details" link in order with a visible focus outline; pressing Enter on a closed panel opens it and does **not** navigate; "see details" navigates to `/work/<slug>` and Back returns with the same panel open and focus on the link; hovering the open panel's picture removes the grayscale filter; with 11 jobs (a new fixture variant `many`) the far panels shrink and no text overflows its panel; with 1 job and 2 jobs the layout is intentional (no empty gap, no half panel); a company name of 70 characters without spaces fits (wraps or truncates with ellipsis, never overflows the panel); a job without a picture shows no empty picture area; JS off: the page shows every job in a readable list with working links.
- [ ] **Step 3: Implement** `WorkPanels` as a progressive enhancement: on mount it adds `data-enhanced` to the section, builds nothing new, and only toggles classes and CSS variables (`--g`, `--n`, `--s`). Closed panels are `<button aria-expanded>`, the open panel's body is visible, the details link is always a real link. The stage is sticky and scroll progress picks the open panel via `openIndexAtScroll`; clicking scrolls to that progress (smooth unless reduced motion).
- [ ] **Step 4: Tattoo canvas** over the panels using `glyphs.ts` and `/art/tattoo-line.svg` and `/art/tattoo-lilies.svg`, drawn only while the Work stage is on screen, capped DPR 2, not drawn on phones or with reduced motion (plain panels).
- [ ] **Step 5: Style in Tailwind** the `side` thumbnail placement only (no `top`/`all`), the `foot` date placement only, and the phone vertical layout.
- [ ] **Step 6: Run all checks;** screenshots at 1, 2, 5, 7 and 11 jobs at both viewports into the ledger folder.
- [ ] **Step 7: Commit** `feat: work panels`.

### Task 5: Projects

**Files:**
- Create: `src/sections/ProjectSlides.tsx`, 
- Modify: `src/sections/Projects.tsx`

**Interfaces:**
- Consumes: `Project[]`, `initialsOf`, `glyphGrid`, `OpenLink`.
- Produces: server markup per project (`article` with name as heading, year, summary, badges, links, "see details" link) plus `<ProjectSlides />` enhancer that adds the sticky stacking and the name slide-in (`.in`).

Written in Tailwind (see Global Constraints). Look: each project is a full-screen slide; the picture sits on the grid in the `panel` shape (runs off the side and bottom), the name cuts across the picture's edge as a black bar with white text, a quiet date, slanted badges, "see details" and links; each slide slides over the last behind a slanted red edge; slides alternate sides (`flip`). A project without a picture draws its initials in the tattoo's characters on a canvas. Mockup lines 116 to 149 (CSS, `panel` frame only) and 482 to 518 (script).

- [ ] **Step 1: Tests (RED).** Unit: `initialsOf` reuse covered; `alternates(index)` pure helper returns `flip` for odd indices. e2e: every project name is a heading; a project with no picture shows a canvas with `role="img"` and `aria-label` equal to the project name; with no links and no badges there is no empty box (computed height of the info block equals its content); a very wide and a very tall picture both fill the frame (`object-fit: cover`) and never exceed it; a 80-character name wraps inside the bar; two projects stack in order and the second can be reached by scroll and by Tab; reduced motion and JS off: slides are plain stacked cards.
- [ ] **Step 2: Implement markup** and enhancer; sticky stacking only above 800 px wide and 560 px high (the mockup's `min-height` rule), plain stacking below.
- [ ] **Step 3: Badges** as the shared slanted block component (mockup `.tags`, line ~138), used again by details in Task 8; put it in `src/sections/Badges.tsx` with `items: string[]` and render nothing for an empty list.
- [ ] **Step 4: Run all checks;** screenshots with 1, 2 and 3 projects, with and without pictures.
- [ ] **Step 5: Commit** `feat: project slides`.

### Task 6: More (blurb, stats, stack)

**Files:**
- Create: 
- Modify: `src/sections/More.tsx`

**Interfaces:**
- Consumes: `More` (`blurb`, `stats`, `stack`, `showCommits`, `showSpotify`). Commits and Spotify are not rendered here (plan 3).

Written in Tailwind (see Global Constraints). Look: black section on the same grid; the blurb as one large statement (`.me`, max 25ch); the stats as a poster (each line set to the full width, numbers bright and the words quiet, a red slanted cut between pairs); the stack as large slanted badges grouped by name. Mockup lines 150 to 164 and 176 to 183 (`poster` and `badges` only), 487 to 495.

- [ ] **Step 1: Tests (RED).** Unit: `posterLines(stats): { value: string; label: string }[][]` in `src/lib/poster.ts` groups stats so each line holds one or two pairs (odd count leaves the last alone), empty gives `[]`. e2e: no blurb hides only the blurb; no stats hides only the stats; nothing at all hides the whole section, its band and its menu link; a stat value of 12 characters stays within the viewport at 375 px; stack groups with empty items are skipped; headings "Stack" are `h3` inside the `More` section and are uppercase by CSS.
- [ ] **Step 2: Implement** `More.tsx` and CSS. Stat numbers fit their line using CSS (`font-size` in `vw` with a `min()` cap), not JavaScript.
- [ ] **Step 3: Run all checks;** screenshots at both viewports with the seeded content.
- [ ] **Step 4: Commit** `feat: more section`.

### Task 7: Contact

**Files:**
- Create: 
- Modify: `src/sections/Contact.tsx`, `src/sections/CopyEmail.tsx`

Written in Tailwind (see Global Constraints). Look: full-height section on the grid with the big "Let's build something." (`.tall`, max 8ch), the email as a wide skewed black button that turns red on hover and copies on press ("Copy email" becomes "Copied" for 2 s, announced politely), then GitHub, LinkedIn, Resume and SE Webring as underlined links; a drifting character drawing in the background (canvas, off screen = stopped, off on phones and reduced motion). Mockup lines 184 to 189 and 591 to 597.

- [ ] **Step 1: e2e tests (RED).** Clicking the button puts the email on the clipboard (Playwright clipboard permission) and the status text reads "Copied" in an `aria-live="polite"` region, then returns to "Copy email"; the email is real text (selectable, not an image); keyboard Enter and Space both copy; with `navigator.clipboard` unavailable the button falls back to selecting the email and says "Press Ctrl or Cmd+C" (never fails silently); missing github/linkedin/webring each hide only their own link; the Resume link points at `/resume.pdf`; JS off: the email is a `mailto:` link.
- [ ] **Step 2: Implement** the markup (the button becomes a link to `mailto:` when JS is off: render `<a href="mailto:...">` and let the client enhancer intercept the click), CSS and the canvas.
- [ ] **Step 3: Run all checks;** screenshots at both viewports.
- [ ] **Step 4: Commit** `feat: contact section`.

### Task 8: Details

**Files:**
- Create: 
- Modify: `src/sections/Details.tsx`, `src/sections/RichText.tsx`, `src/app/(site)/work/[slug]/page.tsx`, `src/app/(site)/projects/[slug]/page.tsx` (markup only: the left column holds the big year, the name, the role and badges; the right holds the picture and the body)

**Interfaces:**
- Consumes: Task 5's `Badges`, `initialsOf`; `Details` props stay exactly as in plan 1. **Do not change `Details`'s keyboard, focus, `close` or Back logic.**
- Produces: CSS-only open and close transition (a red slash, then paper, grows from the opener's outline; closes faster than it opens) driven by a `data-state` attribute that `Details` sets; instant under reduced motion.

Written in Tailwind (see Global Constraints). Look: the column layout (`data-head=column`): left column sticky with the big year, the name in a black bar, role and badges; right column with a 16:9 lead picture, the summary in large type, then the body (headings, lists, pull quotes, figures and pairs, code blocks in black, links in dark red); neighbours' names on the edges as slanted panels on wide screens, and one slanted bottom bar on phones with Close in the middle. Moving between neighbours plays one red slash across. Mockup lines 289 to 343 (CSS, `column` and `edges`/`bar` only) and 450 to 472.

- [ ] **Step 1: Tests (RED).** e2e at both viewports: the plan-1 details tests still pass unchanged; the lead picture is absent (no empty box) for a job without one and its initials are drawn instead; the body's four block types (picture, picture pair, quote, code) all render inside the column and never exceed it; a body picture with no alt text renders with `alt=""`; long unbroken text and a 120-character code line scroll inside the `pre` and do not widen the page; the neighbour controls show the neighbours' short names; with one job there are no neighbour controls and arrows do nothing (plan 1 behaviour); the open transition is skipped under reduced motion (the dialog is fully opaque in the first frame after the click); Tab never leaves the dialog; the page behind stays `inert`; Back closes in one step after three neighbour moves (plan 1 test, still green).
- [ ] **Step 2: Implement** markup and CSS; the year is `formatRange` split into a big first value and a smaller second line. For projects the year is `project.year`.
- [ ] **Step 3: Transitions:** `Details` adds `data-state="opening"|"open"|"closing"` with `transitionend` fallbacks and a hard 700 ms timeout so a missed event can never leave the page stuck or the scroll `inert`. Add a unit test for the pure state machine `nextState(state, event)` in `src/lib/sheet.ts` (events `open`, `opened`, `close`, `closed`; illegal events leave the state unchanged).
- [ ] **Step 4: Scroll behind:** while details are open the page behind does not scroll (`overflow: hidden` on `html` via a class, removed on close even if the component unmounts mid-transition; test by navigating away with Back during the transition).
- [ ] **Step 5: Run all checks;** screenshots of a job and a project at both viewports, with and without picture and body.
- [ ] **Step 6: Commit** `feat: details look and transitions`.

### Task 9: Lens cursor

**Files:**
- Create: `src/sections/Cursor.tsx`, `src/lib/lens.ts`, `tests/unit/lens.test.ts`
- Modify: `src/app/(site)/layout.tsx` (load `Cursor` with `next/dynamic`, `ssr: false`, only when a fine pointer is present)

**Interfaces:**
- Produces: `lensShapeAt(section: 'home' | 'work' | 'end' | 'band' | 'flip' | 'link' | 'open'): { w: number; h: number; r: number; skew: number }` returning the mockup's sizes (blob 58×58 round by default; work 22×96 skew -11; open 26×26 skew -11; end 44×44 square; link 78×36 skew -11; band 112×24 skew -24; flip 24×54 skew -11).

Written in Tailwind (see Global Constraints). Look: an inverting blob that follows the mouse and changes shape by section; on the red band it is straight black and white; it is a dot-lens that reveals the tattoo characters under it on the hero and contact canvases. Mouse only; never on touch, never with reduced motion. Mockup lines 240 to 258 and 573 to 585.

- [ ] **Step 1: Unit tests (RED)** for `lensShapeAt` for all seven keys (exact numbers above) and an unknown key returns the default blob.
- [ ] **Step 2: e2e tests (RED).** On a desktop project with a mouse the cursor element exists and follows `page.mouse.move`; at 375×812 with touch emulation the cursor chunk is **never requested** (assert no network request for it and no `.cur` element); with `prefers-reduced-motion: reduce` the cursor is absent and the normal system cursor shows; the system cursor is hidden only while the lens is visible (`html[data-cursor]`), and restored on `pointerleave` and when the tab loses focus; links and buttons stay clickable through the lens (`pointer-events: none`).
- [ ] **Step 3: Implement** `Cursor` with one `pointermove` listener (mouse only: `event.pointerType === 'mouse'`), position updates via `requestAnimationFrame`, section detection via `document.elementFromPoint` throttled to once per frame.
- [ ] **Step 4: Run all checks;** confirm in the build output that the cursor code is a separate chunk not included in the home page's first load.
- [ ] **Step 5: Commit** `feat: lens cursor on computers`.

### Task 10: Speed, access and phones

**Files:**
- Modify: whatever the checks find; add `tests/e2e/budget.spec.ts`
- Modify: `docs/HANDOFF.md`

- [ ] **Step 1: Budget test.** Add a test that fails the suite if the home page's first-load JavaScript (sum of transferred, compressed script bytes on `/` at 375×812) exceeds 170 KB, and if the cumulative layout shift observed in a 5-second load at both viewports exceeds 0.1.
- [ ] **Step 2: Axe at all page kinds** (home, job, project, `/nope`) at both viewports with the full rule set including `color-contrast`; fix real findings (darken text, never silence a rule). Record anything that cannot be fixed and why in the report.
- [ ] **Step 3: Reduced-motion sweep.** One test walks `/`, a job and a project with `reducedMotion: 'reduce'` and asserts: no running CSS animations (`document.getAnimations().length === 0` after load), no canvas animation frames (the hero and contact loops are stopped), and every band is a plain line.
- [ ] **Step 4: JS-off sweep.** One test walks `/`, a job and a project with JavaScript disabled and asserts all text and links the fixture has are visible and no element covers another (no `.js`-scoped rule hid content).
- [ ] **Step 5: Phone sweep.** At 375×812: no sideways scroll on every page kind; every tappable target is at least 44×44 CSS px except inline text links; text is at least 16 px; the details bar does not cover the last lines of the body (scroll to the bottom and assert the last paragraph is visible above the bar).
- [ ] **Step 6: Update `docs/HANDOFF.md`** with where things stand and add the by-hand list for Justin: a real iPhone in Safari, a real Android phone, Firefox. The mockup has never been on a real phone; expect fixes to slanted shapes.
- [ ] **Step 7: Commit** `test: speed, access and phone checks`.

### Task 11: Justin looks at it

- [ ] **Step 1: Deploy to the `dev` preview** (with Justin's OK to push) and send Justin the link.
- [ ] **Step 2: Justin compares each section with `reference/mockup/index.html`** side by side on a computer, then on his phone, and lists every difference he cares about. Expected: nothing needs explaining. Anything he lists becomes a fix commit, scoped by section.
- [ ] **Step 3: Write plan 3** (commits, Spotify with reconnect, analytics, search and link previews, launch) from what now exists.
