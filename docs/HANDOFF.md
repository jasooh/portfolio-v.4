# Handoff: what's done and what's left

Written 22 December 2026, when the work moved to a new computer.

## Where things stand

| Part | Status |
|---|---|
| Functionality, tech and style | Settled |
| Architecture plan | **Approved by Justin** |
| Mockup of the whole site | Finished, all style choices locked in |
| Logo and favicons | Finished, in `brand/` and `src/app/` |
| Build plan 1 (foundation, content, links) | Written. Justin hasn't commented on it yet |
| Build plans 2 (look) and 3 (services and launch) | Not written, on purpose. Each is written when the one before it is finished |
| Website code | **Editor changed from Payload to Sanity on 22 Dec 2026** (Payload would not run for Justin). Architecture and plan 1 are rewritten. Done on branch `foundation`: Task 1 (Studio at `/studio`), Task 3 (dates), the code of Task 2 (draft check, noindex, image settings) and Task 5 (all fields). Sanity project `hvobw0bj` and the Vercel preview work. Task 6 data layer, webhook and draft preview are in, and Task 8 (the scroll, shareable links and browser suite, 34 passing browser tests) is built unstyled. Task 2, 4, 7 and 9 still have steps open |

**Next action:** Justin tries the Studio fields by hand (create a job and a project, try a bad link, an SVG and an 11 MB picture, save a draft, run `npm run check:dataset`), then Task 6 (needs `SANITY_API_READ_TOKEN` and `SANITY_WEBHOOK_SECRET` in Vercel and `.env.local`) and Task 4 (backups; needs `age` and a backup token).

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
- [ ] **Task 2.** Private preview link, with uploads working. Code done and the preview works with noindex. Open: upload checks by hand (needs the Task 5 fields), `check:dataset` with a real draft
- [x] **Task 3.** Dates, job order and the "currently" line
- [ ] **Task 4.** Encrypted backups, with one real restore
- [x] **Task 5.** Every field Justin can edit (Justin's hand check in `/studio` still to do)
- [ ] **Task 6.** Site data, rebuild on publish, draft preview
- [ ] **Task 7.** Content moved from the current site
- [ ] **Task 8.** The scroll page and shareable links, unstyled
- [ ] **Task 9.** Justin tries it without help

### Plan 2: look (architecture plan, build step 4)

- [ ] Write the plan from the code that exists by then
- [ ] Rebuild the mockup's look: name, work, projects, more, contact, then bands, cursor and details transitions
- [ ] Phone and reduced motion versions, built together with each section
- [ ] Test on a real iPhone at the end of each section. The mockup has never been on a real phone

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
