# Portfolio architecture plan

Date: 22 December 2026. Status: waiting for Justin's approval. Nothing here is built yet.

The visual reference is the mockup, `index.html`. Where this plan and the mockup disagree about looks, the mockup wins. Lines marked **(my call)** are decisions Justin hasn't discussed, so check those first.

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
  J[Justin] --> A["/admin (Payload)"]
  A --> DB[(Neon Postgres)]
  A --> B[(Vercel Blob: images, resume)]
  DB -- on save, rebuild affected pages --> P
  B --> P
  GH[GitHub API] -- every 6 hours --> P
  SP[Spotify API] -- at most every 5 minutes --> S
  DB -- weekly --> BK[Encrypted backup]
```

One Next.js app holds both the public site and the editor. Visitors get prebuilt pages, so the site stays fast and stays up even if the database is asleep or down.

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16.5, React 19.3, TypeScript, Node 24 | Payload 3.97 supports these versions |
| Editor | Payload 3.97, exact version pinned | Version 4 is still in beta. Upgrade after launch, not during the build |
| Database | Neon Postgres through `@payloadcms/db-postgres` | Works with any Postgres host, so it's easy to move **(my call)** |
| Files | Vercel Blob, uploaded straight from the browser | Vercel functions refuse uploads over 4.5 MB |
| Styling | CSS Modules plus one file of shared values, no Tailwind | The mockup is already plain CSS with unusual shapes **(my call)** |
| Motion | CSS, Web Animations and canvas, no animation library | The mockup needs nothing else, and it keeps the page light **(my call)** |
| Fonts | League Gothic, Syncopate, Host Grotesk through `next/font` | Served from the site itself, with no request to Google |
| Tests | Vitest, Playwright, axe | Section 11 |

### Approaches considered

| Approach | Trade-off | Result |
|---|---|---|
| **Next.js + Payload in one app** | Free and fully owned, with one place to deploy. Justin looks after the database and upgrades | **Chosen by Justin** |
| Next.js + Sanity (the current setup) | Least upkeep, since Sanity hosts the editor and content. Less control, and content lives in another company's service | Considered, then dropped for Payload |
| Content in files in the repo | Simplest and fastest. Every edit is a code change, which breaks the "update without code" goal | Ruled out |

## 3. Pages and links

| Address | What it shows |
|---|---|
| `/` | The full scroll |
| `/work/[slug]` | The same page with that job's details open |
| `/projects/[slug]` | The same page with that project's details open |
| `/resume.pdf` | Always the newest resume, so old links never break |
| `/admin` | The editor |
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

All limits show an explanation in the editor. "Required" means it can't be published without it.

### Jobs

| Field | Rules |
|---|---|
| Company | Required |
| Short name | Required, 12 characters at most, with a hint that words over 10 may be cut on phones |
| Slug | Made from the company name, unique, editable |
| Role | Required |
| Start month, end month | Start required. No end means "now". End can't be before start |
| Summary | Required, 140 characters at most |
| Stack | List of short names |
| Picture | Optional, with a focal point for what stays visible when cropped |
| Details | Rich text, below |

Jobs sort by start month, newest first. A tie puts the later end month first.

### Projects

Name, short name, slug, year, summary (160 characters at most), stack, picture with focal point, links (up to 3, each a label and an address), details, and order. Order is set by dragging **(my call)**, because the best project isn't always the newest.

### Rich text for details

Headings, bold, italic, links, lists, image with caption, image pair, pull quote and code block. Every image needs a description for screen readers. Nothing else is allowed, so a page can't drift from the design.

### Settings

- **Site:** name, role phrases, status line, currently line, email, GitHub, LinkedIn, webring link, resume file, search title and description.
- **More:** blurb, fun stats (value and label, up to 8), stack groups (name and items), and two switches: show commits, show Spotify.

The "currently" line is typed by hand. If it's empty and a published job has no end month, the site fills it with "currently at [short name]."

### Publishing

- Jobs and projects have drafts, a preview button and the last 10 versions. Settings go live on save.
- Saving published content rebuilds the affected pages at once, with no redeploy.
- Uploading a new resume changes `/resume.pdf` right away.

## 6. Outside services

**Rule for both:** save the last good answer in the database. If a service fails, show the saved answer. If there has never been one, hide that part. A visitor never sees an error.

**Noticing a problem.** The editor's front page shows when GitHub and Spotify last updated successfully, and turns red after 3 days without a GitHub update. Otherwise an expired key could go unnoticed, because visitors keep seeing the saved answer.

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
- **Spotify logins last 6 months.** The editor's front page shows the date the login ends and a **Reconnect Spotify** button. From 14 days before, it shows a warning.
- Spotify only returns to addresses registered in advance, so reconnecting works on the live site and on Justin's computer (at `127.0.0.1`, since Spotify refuses `localhost`), not on preview links. Previews show sample songs.
- The login is encrypted before it goes in the database, with a key kept in Vercel's settings.
- The cover links to the song on Spotify, and Spotify is named beside it.

## 7. Files and pictures

- Uploads allow PNG, JPEG, WebP and AVIF up to 10 MB, plus PDF for the resume. SVG uploads are blocked, because they can carry scripts.
- `next/image` makes the sizes each screen needs. It uses a short fixed list of widths, to stay inside the free image limit.
- Pictures load straight from Blob's own address, not through Payload, so they don't use up function calls.
- Tattoo art is part of the code, not the editor. The site uses the traced line files from the mockup.

## 8. Accounts, security and privacy

- There is one account. Once it exists, nobody can sign up.
- Five wrong passwords lock the account for 10 minutes. Use a long password from a password manager.
- There is no email service, so a forgotten password is reset with a script run from Justin's computer **(my call)**.
- The public can read published content only. Drafts, the user account, saved logins and service data are never public. Payload's GraphQL endpoint is off, since nothing uses it.
- `/admin` and `/api` are hidden from search engines.
- Keys live in Vercel's settings, never in the code. `.env.example` lists the names without values.
- The email address is public on the page, as it is today.
- Vercel Web Analytics counts visits without cookies, so there is no cookie banner. Each job and project has its own address, so Justin can see which ones get opened.

## 9. Environments, deploys and backups

| Where | Database (Neon branch) | Files | How the structure changes |
|---|---|---|---|
| Justin's computer | `dev` | Test Blob store | Payload updates it automatically |
| Preview links | `preview` | Test Blob store | Migrations |
| Live site | `main` | Live Blob store | Migrations |

`dev` and `preview` stay separate because Payload warns against mixing automatic updates with migrations in one database.

**Deploying.** Each change goes on a branch, which gets a preview link. Checks must pass before it merges. The live build runs `payload migrate`, then `next build`. If either fails, the current site stays up.

**Undoing.** Vercel can switch back to the previous version in one click. For that to be safe, a deploy may add fields but not remove ones the previous version still uses. Removals wait for a later deploy.

**Backups.** Neon's free plan keeps only 6 hours of history, which isn't enough by itself.

- A GitHub Action copies the database every week and keeps each copy for 90 days.
- A second one copies the pictures and resume every month and keeps the latest two. Keeping more could pass GitHub's free 500 MB of storage.
- Both encrypt their copies before saving them.
- They use a read-only database login. Justin keeps the key that unlocks the backups in a password manager, not on GitHub.
- A failed backup sends GitHub's usual failure email.
- One full restore into an empty Neon branch must succeed before launch.

**Repo.** Private until launch **(my call)**. Going public later is fine because backups are encrypted, but GitHub pauses scheduled jobs in public repos after 60 days without activity.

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
- **Rules (Vitest with a test database):** the public can't read drafts, saved logins or the account; a second account can't be made; publishing rebuilds the right pages.
- **Browser (Playwright, at 1440×820 and 375×812):** the full scroll; open, switch, close and Back in details; shared links; keyboard only; copy email; reduced motion; missing content; no sideways scrolling; axe on every kind of page.
- **By hand before launch:** a real iPhone with Safari, a real Android phone, and Firefox. The mockup has never been on a real phone, so expect fixes here, mostly to slanted shapes.

## 12. Code layout

```
src/
  app/(site)/            layout (the scroll), page, work/[slug], projects/[slug]
  app/(payload)/admin/   the editor
  app/api/               song, spotify
  app/resume.pdf/        sends visitors to the current resume
  collections/           Jobs, Projects, Media, Users
  globals/               Site, More, Integrations (hidden)
  sections/              Name, Work, Projects, More, Contact, Bands, Details, Menu
  art/                   character drawing: lily, tattoo, initials
  lib/                   dates, contributions, spotify, github, encryption
  styles/                shared colours, fonts, slant angle
migrations/  scripts/ (seed, reset-password, restore)  tests/  .github/workflows/
```

Each section gets plain data and knows nothing about Payload. That keeps sections testable, and the look survives if the editor ever changes.

## 13. Moving the content over

A seed script loads the current site's jobs, projects, stats, stack, resume and pictures. It matches by slug, so running it twice is safe.

Fix these while moving, instead of copying them:

- Jitto says "load time ↑ 20%", which reads as slower. Justin confirms the real meaning.
- The mockup's blurb and some job and project text are drafts. Justin approves the final words.
- Placeholder jobs, grey "your image" boxes and stand-in pictures must not reach the live site.

## 14. Build order

Each step ends with something Justin can open and check.

1. **Foundation.** Empty site and editor live on a preview link. Proves the riskiest parts early: a 10 MB upload, a migration, a preview build, and a backup and restore.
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

$0 a month, apart from the domain and Spotify Premium.

| Service | Free limit | If it's passed |
|---|---|---|
| Vercel Hobby | 100 GB of traffic a month | The feature pauses for up to 30 days |
| Vercel image sizes | 5,000 made a month | New sizes stop until the limit resets, and sizes already made keep working while cached |
| Vercel Blob | 1 GB stored, 10 GB of traffic a month | Files are blocked for 30 days, with a warning email first |
| Vercel Web Analytics | 50,000 events a month, 1 month of history | Counting pauses, and the site is fine |
| Neon | 1 GB, 100 compute hours a month, 5 GB of traffic | The editor and refreshes stop, and prebuilt pages stay up |

Blob is the one to watch, because passing its limit would remove the pictures. Compressed pictures and `next/image` caching keep normal traffic well below it.

## 16. Risks

| Risk | Plan |
|---|---|
| Slanted shapes or sticky scenes break in Safari | Test on a real iPhone at the end of each section in step 4 |
| Spotify changes its rules again | Turn off "show Spotify" in the editor. Nothing else depends on it |
| Payload security fixes | Dependabot opens the update, and tests run on a preview link |
| Justin forgets how to update things | A one-page `README` covers editing, reconnecting Spotify, restoring and resetting the password |

## 17. What Justin needs to provide

**To start step 1**
- A GitHub repo, plus Vercel and Neon accounts. Justin creates them and signs in.

**Before step 5**
- A GitHub token, a Spotify developer app, and confirmation that Justin has Spotify Premium.

**Before launch**
- Graduation year
- Final blurb and job text, including the Jitto number
- Which email address to show
- Pictures for Carta and Flynn, if each company allows it
- A larger Black Magic picture, if there is one
- The tattoo artist's permission to use the design
