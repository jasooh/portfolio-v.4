# Portfolio v4

Justin Abuyuan's portfolio website: one long scrolling page (name, work, projects, more, contact) with a details sheet for each job and project. Next.js 16 with the Sanity Studio (the content editor) inside the same app at `/studio`, hosted on Vercel. The planned live address is `https://justin-abuyuan.xyz`; the site is not launched yet.

## Running it on your computer

1. Node 24 (the version is in `.nvmrc`): `source ~/.nvm/nvm.sh && nvm use 24`, then `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the names you need (see the table below). Git ignores `.env.local`.
3. `npm run dev`, then open `http://localhost:3000` (the site) or `http://localhost:3000/studio` (the editor).

The npm scripts that matter:

| Script | What it does |
|---|---|
| `npm run dev` | The site and Studio on your computer, reading the `development` dataset. |
| `npm test` | The fast checks (Vitest, no network). |
| `npm run test:e2e` | The browser checks (Playwright). Builds the site four times from made-up content in `tests/fixtures`; never touches Sanity. If Playwright's own Chromium is missing, set `PW_CHROMIUM_PATH` to an installed one. |
| `npm run build` | A production build, as Vercel makes it. |
| `npm run seed` | Puts the starting content into a dataset (`-- --dataset development`; production needs `--yes-production`). Needs `SANITY_API_WRITE_TOKEN`. |
| `npm run restore` | Puts a backup into an empty dataset. See `docs/restore.md`. |
| `npm run check:dataset` | Checks that nobody without a token can read drafts. |
| `npm run check:service-cache` | Proves that Next keeps the last good copy when GitHub or Spotify fails (about two minutes). Run it by hand before upgrading Next. |
| `npm run spotify:login` | Makes a new Spotify login (below). |

Also `npm run typecheck` and `npm run lint`. GitHub runs all checks on every push to `dev` and `main` and on pull requests into `main`.

## Editing the content

Open `/studio` on the site (or on your computer) and sign in with Sanity. The live site's Studio edits the `production` dataset; your computer and preview links use `development`.

- **Jobs**: one document per job. The site orders them by date.
- **Projects**: drag them into the order you want.
- **Site**: name, role phrases, status and "currently" lines, email, links, resume PDF, and the search title and description.
- **More**: the blurb, fun stats, stack groups, and the switches **Show commits** and **Show Spotify**.

Every change is first a **draft**, which only you can see. To see a draft on the page, open the Presentation tab in the Studio: it shows the site with your drafts (the private preview link). **Publish** makes it live.

A publish reaches the live page without a new deploy: Sanity calls the site's `/api/revalidate` webhook (signed with `SANITY_WEBHOOK_SECRET`), and the site refreshes the pages that use that kind of content, so the next visitor sees it. The webhook is set in sanity.io/manage under API, Webhooks; today it points at the preview address and gets the live address at launch.

## A new Spotify login

Do this when the song block disappears from the site, or when the weekly service check fails on the song. Spotify logins last about six months, so set a calendar reminder for five months after each new login.

1. Once only: in the Spotify app's settings at developer.spotify.com, add `http://127.0.0.1:8888/callback` as a Redirect URI and save (Spotify refuses `localhost`).
2. Put `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `.env.local`.
3. Run `npm run spotify:login`, open the address it prints, and allow access. The terminal shows the new token once; it is saved nowhere.
4. Paste it into Vercel, Production environment, as `SPOTIFY_REFRESH_TOKEN`, then redeploy.

More detail is in `docs/HANDOFF.md` ("How to make a new Spotify login").

## When GitHub or Spotify stops answering

The site keeps the last good copy. Once a copy is out of date, visitors still get the old one at once while Next asks again in the background; a failed try stores nothing, so the old value stays until a try succeeds (tested with `npm run check:service-cache`). GitHub is asked again about every six hours, Spotify about every five minutes.

- A block that never got an answer (for example the service was down when the site was built) is simply not shown. The rest of the page is unaffected.
- The song block also hides when the last played song is more than 30 days old (for example after Spotify ended the login).
- Without `GITHUB_TOKEN` the live site hides the commits chart; without all three Spotify names it hides the song. On your computer and on preview links they show sample data instead.

What to do: Spotify, make a new login (above). GitHub, make a new token with only the `read:user` scope, put it in Vercel Production as `GITHUB_TOKEN` and redeploy. Either block can also be switched off in the Studio (More).

**The weekly service check** (`.github/workflows/service-check.yml`) runs on Mondays and fails, so GitHub emails you, when the home page does not answer, when Show commits is on but the chart is missing, or when Show Spotify is on but `/api/song` has no current song. It skips a block that is switched off. Because the site keeps old copies, it only notices once visitors would: a broken Spotify login shows up when the kept song turns 30 days old. It does nothing until you set the `SITE_URL` repository variable on GitHub (after launch).

## Backups and restoring

GitHub backs up the content every Monday (text only, kept 90 days) and on the 1st of each month (with pictures, kept 62 days), locked with `age`. How to restore one: `docs/restore.md`.

Scheduled GitHub workflows (the backups and the service check) pause after 60 days without any activity in the repo. GitHub emails a warning first; turn them back on from the Actions tab.

## Environment variables

Where each name lives. Values are never written in the repo. This list was made from every `process.env` in `src`, `scripts` and `playwright.config.ts`, the workflows' `vars` and `secrets`, and `.env.example`.

| Name | Where it lives | What it is |
|---|---|---|
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Vercel (Production, Preview), `.env.local` | Sanity project id. Public. |
| `NEXT_PUBLIC_SANITY_DATASET` | Vercel (Production: `production`, Preview: `development`), `.env.local` (`development`) | Which dataset to read. |
| `SANITY_API_READ_TOKEN` | Vercel (Production, Preview), `.env.local` | Reads drafts for the preview. Secret. |
| `SANITY_WEBHOOK_SECRET` | Vercel (Production, Preview), `.env.local` | Proves a publish message came from Sanity. Secret. |
| `NEXT_PUBLIC_SITE_URL` | Vercel Production (optional) | The site's own address, for link previews, canonical links and the sitemap. Without it: `https://justin-abuyuan.xyz` in production, the deployment's address on previews, `http://localhost:3000` elsewhere. |
| `GITHUB_TOKEN` | Vercel Production; `.env.local` only for real data locally | Commits chart, `read:user` scope only. Secret. |
| `SPOTIFY_CLIENT_ID` | Vercel Production, `.env.local` | Spotify app id. |
| `SPOTIFY_CLIENT_SECRET` | Vercel Production, `.env.local` | Spotify app secret. Secret. |
| `SPOTIFY_REFRESH_TOKEN` | Vercel Production; `.env.local` only for real songs locally | The Spotify login. Secret. |
| `SANITY_API_WRITE_TOKEN` | `.env.local` only | For `npm run seed`. Never in Vercel or GitHub. Secret. |
| `SANITY_AUTH_TOKEN` | none: typed in the terminal for `npm run restore` | Editor token. In the backup workflows the secret below is passed under this name. Secret. |
| `SANITY_PROJECT_ID` | GitHub variable; optional when typed for `npm run restore` | Project id for the backups and the service check. |
| `SANITY_DATASET` | GitHub variable | Dataset for the backups and the service check. |
| `SITE_URL` | GitHub variable (not set yet; set it after launch) | Live address the service check visits. |
| `SANITY_BACKUP_TOKEN` | GitHub secret | Read-only (Viewer) token for the backups. |
| `BACKUP_PUBLIC_KEY` | GitHub secret | Public half of the backup key. The private half is in your password manager. |
| `CONTENT_SOURCE`, `FIXTURE_VARIANT`, `NEXT_DIST_DIR` | none: the browser checks set them | Made-up content and separate build folders for tests. |
| `PW_CHROMIUM_PATH` | none: your terminal, only when needed | A Chromium for the browser checks when Playwright's own is missing. |
| `SERVICE_CHECK_UPSTREAM` | none: `npm run check:service-cache` sets it | Its fake service's address. |
| `VERCEL_ENV`, `VERCEL_URL` | none: Vercel sets them | Which kind of deployment, and its address. |
| `CI` | none: GitHub sets it | Turns on retries and the CI reports in the browser checks. |

GitHub secrets and variables are under the repo's Settings, Secrets and variables, Actions.

## Other things to know

- **Visitor counts** use Vercel Web Analytics: no cookies, no banner, no variable. It counts only on the production deployment, once turned on in the Vercel project (Analytics, Enable) after the first production deploy.
- **Link preview pictures** (1200 x 630) are drawn for the home page and every job and project when the site is built (`src/lib/og.tsx`). Their addresses start with `NEXT_PUBLIC_SITE_URL`.
- **Dependency updates**: Dependabot opens weekly pull requests for npm packages and the GitHub Actions (`.github/dependabot.yml`). Merge one only when its checks pass.
- **When a browser check fails on GitHub**, the run's page has a `playwright-report` download (kept 7 days) with the report and traces.

## Planning documents

- `docs/HANDOFF.md`: where the work stopped, what is waiting on Justin, and how-to notes. Start here.
- `docs/2026-12-22-portfolio-architecture.md`: what the site is and why (approved).
- `docs/superpowers/plans/`: the build plans (foundation, look, services and launch).
- `reference/mockup/index.html`: how it should look. Where words and mockup disagree, the mockup wins.
- `docs/restore.md`: restoring a backup.
