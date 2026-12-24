# Portfolio v4

Justin's portfolio website. Next.js with Sanity Studio (at `/studio`) in one app, on Vercel.

**Start by reading `docs/HANDOFF.md`.** It says where the work stopped, what is decided and what to do next. Update its "Where things stand" section whenever a task is finished.

- What to build: `docs/2026-12-22-portfolio-architecture.md` (approved).
- How to build it: `docs/superpowers/plans/2026-12-22-portfolio-1-foundation.md` (done, except the hand steps in HANDOFF), then `docs/superpowers/plans/2026-12-23-portfolio-2-look.md` (the look, built), then `docs/superpowers/plans/2026-12-24-portfolio-3-services-launch.md` (services and launch)
- How it should look: `reference/mockup/index.html`. Where words and mockup disagree about looks, the mockup wins.

## Rules

- Ask Justin before pushing, installing software, or creating anything on GitHub, Vercel, Sanity or Upstash.
- This repo is public. Never commit keys, passwords or `.env` files. Justin types keys in themself.
- Headings on the site are ALL CAPS. Other text is lowercase with periods. Both are done in CSS; stored text keeps normal capitals.
- Explain things to Justin in plain words, and end with one clear question when a decision is needed.
- Keep `.env.example` up to date. Whenever a task adds or changes a dependency or code that reads a new environment variable, add its name to `.env.example` (names only, with a one-line comment) and tell Justin what to put in `.env.local`.
