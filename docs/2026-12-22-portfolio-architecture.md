# Portfolio architecture plan

Date: 22 December 2026. Status: approved by Justin, then **revised the same day: the editor changed from Payload to Sanity** because Payload wouldn't run for Justin. Sections 2, 3, 5 to 9, 11 to 17 changed with it. Only the foundation work for Payload had been built, and it is being replaced.

The visual reference is the mockup, `index.html`. Where this plan and the mockup disagree about looks, the mockup wins. Lines marked **(my call)** are decisions Justin hasn't discussed, so check those first.

> **Amendment, 24 Dec 2026 (Justin's decision): no Redis.** Everything below that mentions Upstash Redis, saved answers in Redis, encrypting the Spotify login, the Studio status page or the Reconnect Spotify button is replaced by this: GitHub and Spotify answers live in Next's own data cache (refreshed every 6 hours for commits and 5 minutes for the song, hidden if a service has never answered); Spotify's login is one secret in Vercel's settings, made on Justin's computer with `npm run spotify:login` about every 6 months; a weekly GitHub Action emails Justin if the live song or commits stop updating. See `docs/superpowers/plans/2026-12-24-portfolio-3-services-launch.md`. Upstash is no longer needed (and not on the "what Justin provides" list).

> **Amendment, 27 Dec 2026 (Justin's decision): short names up to 14 characters.** The project "Black Magic II" must keep its short name exactly, which is 14 characters, so the Studio limit for a short name (jobs and projects) is 14, not 12, and its hint now says words over 12 letters may be cut on phones. Checked in the browser at 1440x820 and 375x812: the work panels' side words and the details sheet's previous/next bar fit with 14 characters (`tests/e2e/shortname.spec.ts`).

## 1. What this is for

This is Justin's brand as a software engineer, from now until they graduate and apply for full-time jobs.

- **Main reader:** a recruiter or engineer with a minute to spare. They should see at a glance that Justin has worked in many places, and be able to open any job for more.
- **Second goal:** a scroll they remember.
- **Success:** a visitor can name two of Justin's jobs after one scroll, reach the resume in one click from anywhere, and Justin can update everything without touching code.

**Not included:** contact form, blog, testimonials, AI chat, more than one editor, other languages, click tracking.

**This has failed if** the style hides the information, it stutters on an ordinary phone, or updating a job means editing code.

## 2. How it fits together

```mermaid
flowchart LR
  V[Visitor] --> P[Prebuilt pages on Vercel]
  V --> S["/api/song"]
  J[Justin] --> A["/studio (Sanity Studio, inside the app)"]
  A --> C[(Sanity: content, pictures, resume)]
  C -- on publish, webhook rebuilds affected pages --> P
  C --> P
  GH[GitHub API] -- every 6 hours --> P
  SP[Spotify API] -- at most every 5 minutes --> S
  S <--> R[(Upstash Redis: saved answers, Spotify login)]
  C -- weekly --> BK[Encrypted backup]
```

One Next.js app holds both the public site and the editor (Sanity Studio at `/studio`). Visitors get prebuilt pages, so the site stays fast and stays up even if Sanity is down.

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16.5, React 19.3, TypeScript, Node 24 | `next-sanity` 13.5 and `sanity` 7.1 accept these versions |
| Editor | Sanity Studio 7.1, exact version pinned, embedded at `/studio` | Sanity hosts the editor's data, so nothing to run or migrate **(Justin's choice)** |
| Content and files | Sanity's hosted content store. Pictures and the resume are Sanity assets, served from `cdn.sanity.io` | One service for text and files |
| Saved answers | Upstash Redis, added from Vercel's Marketplace | Sanity's free plan has only public datasets, so Spotify's login and the last good GitHub and Spotify answers can't go there **(Justin's choice)** |
| Styling | Tailwind CSS v4, with the mockup's colours, fonts and angles as theme values, and a small plain-CSS file for the unusual shapes | **Justin's call (23 Dec 2026), replacing my plain-CSS suggestion.** Most of the mockup becomes utility classes; clip-paths, blend modes and canvas-driven effects stay as small custom CSS |
| Motion | CSS, Web Animations and canvas, no animation library | The mockup needs nothing else, and it keeps the page light **(my call)** |
| Fonts | League Gothic, Syncopate, Host Grotesk through `next/font` | Served from the site itself, with no request to Google |
| Tests | Vitest, Playwright, axe | Section 11 |

### Approaches considered

| Approach | Trade-off | Result |
|---|---|---|
| **Next.js + Sanity, Studio inside the app** | Least upkeep, since Sanity hosts the content and files. Content lives in another company's service, so backups matter. Free plan keeps only 3 days of history | **Chosen by Justin** |
| Next.js + Payload in one app | Fully owned, but Justin looks after the database and upgrades. It wouldn't run for Justin | Chosen first, dropped on 22 December |
| Keystatic or TinaCMS (content in Git files) | Free and simple. No built-in live preview (Keystatic), or a hosted dependency (Tina) | Not chosen |
| Content in files in the repo | Simplest and fastest. Every edit is a code change, which breaks the "update without code" goal | Ruled out |

## 3. Pages and links

| Address | What it shows |
|---|---|
| `/` | The full scroll |
| `/work/[slug]` | The same page with that job's details open |
| `/projects/[slug]` | The same page with that project's details open |
| `/resume.pdf` | Always the newest resume, so old links never break |
| `/studio` | The editor |
| `/api/song` | Last played songs, public and read-only |
| `/api/spotify/connect`, `/api/spotify/callback` | Reconnect Spotify, only when signed in |

**How details open.** The scroll lives in a shared layout that stays on screen, and the details are the page inside it. Opening a job changes the address and plays the slice without reloading the scroll behind it.

- Back closes the details. Refreshing or sharing the link opens the same details.
- Moving to a neighbour replaces the address instead of adding to history, so Back always closes in one step.
- Closing returns focus to the button that opened it. On a shared link, closing goes to that item's place in the scroll.
- Panels are real links, so they work before JavaScript loads and open in a new tab as expected.
- An unknown or unpublished address shows a 404 page in the site's style, with a link home.

## 4. The scroll, section by section

| Section | Behaviour to keep from the mockup |
|---|---|
| Name | Lily drawn in characters, slice entrance once per visit, role line that scrambles between phrases, status line, "currently" line (hidden when empty) |
| Work | Slanted panels, newest job open first, black and white side picture with colour on hover. More than 6 jobs shrinks the far panels. Best with 10 or fewer |
| Projects | Slanted panel pictures alternating sides, name crossing the edge, quiet date, badges, "see details" and links |
| More | Blurb, poster stats, weekly commits, stack badges, Spotify |
| Contact | "Let's build something.", copy-email button, GitHub, LinkedIn, resume, SE Webring |
| Between sections | Slanted bands and the wipe |
| Details | Column layout: name biggest, quiet date, role, badges on the left; picture and text on the right; neighbours' names on the edges |
| Everywhere | Menu (work, projects, contact, resume), lens cursor on computers only |

**When content is missing**

- **Project with no picture:** its initials are drawn in the tattoo's characters.
- **Job with no picture:** the panel shows no picture, and its details use the drawn initials.
- **No links, badges or body text:** that part disappears without leaving a gap.
- **No published projects, stats or stack:** the whole section hides, along with its band and menu link.

**Text style.** Headings are capitals and other text is lowercase, done with CSS. The editor stores normal capitalisation, so search results, link previews and screen readers get proper text.

## 5. Content Justin can edit

All limits show an explanation in the editor. "Required" means it can't be published without it. Sanity checks these while Justin types.

### Jobs

| Field | Rules |
|---|---|
| Company | Required |
| Short name | Required, 14 characters at most, with a hint that words over 12 may be cut on phones (raised from 12 and 10 on 27 Dec 2026, see the amendment at the top) |
| Slug | Made from the company name, unique, editable |
| Role | Required |
| Start month, end month | Start required. No end means "now". End can't be before start |
| Summary | Required, 140 characters at most |
| Stack | List of short names |
| Picture | Optional, with a hotspot for what stays visible when cropped |
| Details | Rich text, below |

Jobs sort by start month, newest first. A tie puts the later end month first.

### Projects

Name, short name, slug, year, summary (160 characters at most), stack, picture with hotspot, links (up to 3, each a label and an address), details, and order. Order is set by dragging, with Sanity's orderable list plugin **(my call)**, because the best project isn't always the newest.

### Rich text for details

Headings, bold, italic, links, lists, image with caption, image pair, pull quote and code block. Every image needs a description for screen readers. Nothing else is allowed, so a page can't drift from the design.

### Settings

- **Site:** name, role phrases, status line, currently line, email, GitHub, LinkedIn, webring link, resume file, search title and description.
- **More:** blurb, fun stats (value and label, up to 8), stack groups (name and items), and two switches: show commits, show Spotify.

The "currently" line is typed by hand. If it's empty and a published job has no end month, the site fills it with "currently at [short name]."

### Publishing

- Jobs and projects have drafts and a preview button. Sanity keeps 3 days of history on the free plan, so "the last 10 versions" is replaced by that, plus the weekly backups in section 9. Settings go live on save.
- Publishing rebuilds the affected pages at once, with no redeploy: Sanity calls a signed webhook, and the site refreshes the pages that use that kind of content.
- Uploading a new resume changes `/resume.pdf` right away.

## 6. Outside services

**Rule for both:** save the last good answer in Upstash Redis. If a service fails, show the saved answer. If there has never been one, hide that part. A visitor never sees an error.

**Noticing a problem.** The Studio's front page (a custom tool) shows when GitHub and Spotify last updated successfully, and turns red after 3 days without a GitHub update. Otherwise an expired key could go unnoticed, because visitors keep seeing the saved answer.

### GitHub commits

- The home page refreshes every 6 hours and asks GitHub's GraphQL API for the contribution calendar.
- The token needs only `read:user`. Private work is counted only with that permission, and Justin should also turn on private contributions in their GitHub profile.
- The chart shows the last 26 weeks, or 16 on phones. The busiest week is red and labelled.
- The sentence above it is worked out from the data. It names the busiest one or two months only when they hold more than half of the total.
- A hidden table gives screen readers the monthly numbers.

### Spotify

- The page asks `/api/song` when the section is close to the screen. That answer is shared between all visitors for 5 minutes.
- It returns only the song, artist, cover, link and time played. "Hours ago" is worked out in the visitor's browser.
- **Spotify needs the app's owner to have Premium.** Without it, this section shows the last saved song, or hides.
- **Spotify logins last 6 months.** The Studio's front page shows the date the login ends and a **Reconnect Spotify** button. From 14 days before, it shows a warning.
- Spotify only returns to addresses registered in advance, so reconnecting works on the live site and on Justin's computer (at `127.0.0.1`, since Spotify refuses `localhost`), not on preview links. Previews show sample songs.
- The login is encrypted before it goes in Redis, with a key kept in Vercel's settings.
- The cover links to the song on Spotify, and Spotify is named beside it.

## 7. Files and pictures

- Uploads allow PNG, JPEG, WebP and AVIF up to 10 MB, plus PDF for the resume. SVG uploads are blocked in the Studio, because they can carry scripts. Sanity's API itself accepts any file type from someone holding a write key, so the limit is a Studio rule, not a wall.
- `next/image` makes the sizes each screen needs. It uses a short fixed list of widths, to stay inside the free image limit.
- Pictures load straight from `cdn.sanity.io`, so they don't use up function calls.
- Tattoo art is part of the code, not the editor. The site uses the traced line files from the mockup.

## 8. Accounts, security and privacy

- Sanity handles sign-in (Google, GitHub or email), not our code. Only people invited to the Sanity project can open `/studio`. Justin is the only member **(Justin's choice: one editor)**, and there is no password for us to store, lock or reset.
- The datasets are public, which is all the free plan allows. Anyone can read **published** documents through Sanity's API, which is fine because they appear on the page anyway. Drafts are never public: reading them needs a token that lives only in Vercel's settings and `.env.local`.
- Spotify's login and saved answers are not in Sanity. They live in Upstash Redis, encrypted where needed.
- Sanity's GraphQL endpoint is not deployed, since nothing uses it.
- `/studio` and `/api` are hidden from search engines.
- Keys live in Vercel's settings, never in the code. `.env.example` lists the names without values.
- The email address is public on the page, as it is today.
- Vercel Web Analytics counts visits without cookies, so there is no cookie banner. Each job and project has its own address, so Justin can see which ones get opened.

## 9. Environments, deploys and backups

| Where | Sanity dataset | Notes |
|---|---|---|
| Justin's computer | `development` | Studio at `localhost:3000/studio` |
| Preview links | `development` | Vercel's login protection stays on |
| Live site | `production` | |

The free plan allows two datasets (to be confirmed at setup), so previews and Justin's computer share `development`. Automated tests never touch either dataset: they use a fixed set of sample content.

**Deploying.** Each change goes on a branch, which gets a preview link. Checks must pass before it merges. If the build fails, the current site stays up. The Studio's structure deploys with the app, so there are no migrations.

**Undoing.** Vercel can switch back to the previous version in one click. A deploy may add fields but not remove ones the previous version still reads. Removals wait for a later deploy.

**Backups.** The free plan keeps only 3 days of history, so backups are the real safety net.

- A GitHub Action exports the `production` dataset every week (text only) and keeps each copy for 90 days.
- A second one exports it with all pictures and the resume every month and keeps the latest two. Keeping more could pass GitHub's free 500 MB of storage.
- Both encrypt their copies with `age` before saving them.
- They use a read-only Sanity token. Justin keeps the key that unlocks the backups in a password manager, not on GitHub.
- A failed backup sends GitHub's usual failure email.
- One full restore into an empty dataset must succeed before launch.
- Upstash Redis holds only values that can be made again (saved answers) and Spotify's login, which Justin can redo with the Reconnect button. It isn't backed up.

**Repo.** Private until launch **(my call)**, though Justin has chosen to keep it public for now. Going public is fine because backups are encrypted, but GitHub pauses scheduled jobs in public repos after 60 days without activity.

## 10. Quality targets

| Target | Number |
|---|---|
| Main content visible on a mid-range phone on 4G | Under 2.5 s |
| Response to a tap | Under 200 ms |
| Layout shift score | Under 0.1 |
| JavaScript on the home page, compressed | Under 170 KB |
| Scrolling | No visible stutter on a mid-range phone |

- Canvas drawings stop when off screen and draw at no more than double resolution.
- Phones get the simpler versions from the mockup and never load the lens cursor.
- **Reduced motion:** bands become plain headings, nothing slides or scrambles, and details open instantly. Nothing flashes for anyone.
- **Keyboard:** everything is reachable with visible focus. In details, arrow keys switch and Escape closes.
- Text contrast is at least 4.5:1, or 3:1 for large text. Pictures behind the menu get the dark fade from the mockup.

**Search and sharing.** Each address has its own title, description and link preview image in the site's style. The site also has a sitemap and structured data about Justin.

## 11. Testing

- **Unit (Vitest):** date ranges, job sorting, commit totals and sentence, Spotify data, fallbacks when a service fails, encryption.
- **Rules (Vitest, no network):** field limits and links are refused with the right message; the data layer turns Sanity's answers into plain data and survives missing pictures; the public data functions never ask for drafts; the webhook refuses a bad signature and rebuilds the right pages. A one-off script checks against the real `development` dataset that an anonymous request can't read a draft.
- **Browser (Playwright, at 1440×820 and 375×812):** the full scroll; open, switch, close and Back in details; shared links; keyboard only; copy email; reduced motion; missing content; no sideways scrolling; axe on every kind of page.
- **By hand before launch:** a real iPhone with Safari, a real Android phone, and Firefox. The mockup has never been on a real phone, so expect fixes here, mostly to slanted shapes.

## 12. Code layout

```
src/
  app/(site)/            layout (the scroll), page, work/[slug], projects/[slug]
  app/studio/            the editor (Sanity Studio)
  app/api/               song, spotify
  app/resume.pdf/        sends visitors to the current resume
  sanity/                schema (job, project, site, more, details), validation, client
  sections/              Name, Work, Projects, More, Contact, Bands, Details, Menu
  art/                   character drawing: lily, tattoo, initials
  lib/                   dates, content, contributions, spotify, github, encryption, redis
  styles/                shared colours, fonts, slant angle
sanity.config.ts  scripts/ (seed, restore)  tests/  .github/workflows/
```

Each section gets plain data and knows nothing about Sanity. That keeps sections testable, and the look survives if the editor ever changes.

## 13. Moving the content over

A seed script loads the current site's jobs, projects, stats, stack, resume and pictures. It gives every document a fixed ID (for example `job-carta`), so running it twice is safe and never overwrites Justin's edits.

Fix these while moving, instead of copying them:

- Jitto says "load time ↑ 20%", which reads as slower. Justin confirms the real meaning.
- The mockup's blurb and some job and project text are drafts. Justin approves the final words.
- Placeholder jobs, grey "your image" boxes and stand-in pictures must not reach the live site.

## 14. Build order

Each step ends with something Justin can open and check.

1. **Foundation.** Empty site and editor live on a preview link. Proves the riskiest parts early: a 10 MB upload, a publish that rebuilds the page, a preview build, and a backup and restore.
2. **Content.** All fields, rules, drafts and the seed script. A plain, unstyled page shows everything.
3. **Links and details.** Every address, Back, sharing, keyboard and the resume link work without styling.
4. **Look.** Name, work, projects, more, contact, then bands, cursor and details transitions. Reduced motion and phones are built with each section, not after.
5. **Services.** GitHub, Spotify with reconnect, and analytics.
6. **Hardening.** Speed targets, accessibility, real phones, link previews.
7. **Launch.** Below.

**Launch**

1. Freeze edits on the old site and do a final content check.
2. Move the domain from the old site to the new one. The plan assumes `justin-abuyuan.xyz` stays **(my call)**.
3. Check every address, the resume, the link previews, the editor and `/api/song` on the live domain.
4. Keep the old site and its content for 30 days. If something is badly wrong, point the domain back.

## 15. Cost and limits

$0 a month, apart from the domain and Spotify Premium. Figures for Sanity and Upstash come from secondary sources and must be checked on their pricing pages at setup.

| Service | Free limit | If it's passed |
|---|---|---|
| Vercel Hobby | 100 GB of traffic a month | The feature pauses for up to 30 days |
| Vercel image sizes | 5,000 made a month | New sizes stop until the limit resets, and sizes already made keep working while cached |
| Vercel Web Analytics | 50,000 events a month, 1 month of history | Counting pauses, and the site is fine |
| Sanity Free | 10,000 documents, about 250,000 API requests and 1 million cached API requests a month, 20 users, public datasets only, 3 days of history | A free project stops instead of billing. At the document limit, nothing new can be created. Prebuilt pages stay up |
| Upstash Redis | Small free tier | Saved answers stop updating, and the site shows nothing for that part |

The Sanity document limit is far above what a portfolio needs. Sanity's pictures are the one to watch: check its asset and bandwidth limits at setup, and keep pictures compressed.

## 16. Risks

| Risk | Plan |
|---|---|
| Slanted shapes or sticky scenes break in Safari | Test on a real iPhone at the end of each section in step 4 |
| Spotify changes its rules again | Turn off "show Spotify" in the editor. Nothing else depends on it |
| Sanity or Next.js security fixes | Dependabot opens the update, and tests run on a preview link |
| Only 3 days of history on Sanity's free plan | Weekly backups, and Growth is an upgrade if Justin misses longer history |
| Justin forgets how to update things | A one-page `README` covers editing, reconnecting Spotify and restoring a backup |

## 17. What Justin needs to provide

**To start step 1**
- A GitHub repo, plus Sanity and Vercel accounts. Justin creates them and signs in.

**Before step 5**
- A GitHub token, a Spotify developer app, confirmation that Justin has Spotify Premium, and an Upstash Redis database added from Vercel's Marketplace.

**Before launch**
- Graduation year
- Final blurb and job text, including the Jitto number
- Which email address to show
- Pictures for Carta and Flynn, if each company allows it
- A larger Black Magic picture, if there is one
- The tattoo artist's permission to use the design
