# Soil Mate

A self-hosted **houseplant-care** app. One SvelteKit 3 (Svelte 5, TypeScript)
package: pages and endpoints in `src/routes/`, pure care logic in
`src/lib/care/`, server code (SQLite through better-sqlite3) in
`src/lib/server/`.

## Verify every change

```bash
npm run build && npm test   # typecheck, lint, app build, then vitest
```

## Always

- Create a GitHub issue before starting work; one issue, one branch, one PR.
- Never push to `main`, and merge your own PR only when the maintainer asks.
- Update the README and these docs in the same PR as the change they describe.
- Never commit plans, specs, mockups or working screenshots.
- **Private data:** never commit databases, photos of a real home, `.env` files,
  API keys or tokens. `.gitignore` covers `data/`, `*.db*` and `.env*` (all but
  `.env.example`); keep it that way. Tests and fixtures use made-up plants only
  (`research-answers.json` holds public care facts about three species).

## Code

- SvelteKit 3 is newer than most examples: check
  `https://svelte.dev/docs/kit/<page>/llms.txt` before using an API. The adapter
  and compiler options are in `vite.config.ts` (there is no `svelte.config.js`).
- Import from `src/lib/` as `#lib/...`, with the file extension
  (`#lib/care/dates.ts`).
- **Database:** raise `SCHEMA_VERSION` with every schema change after the first
  release; an older build refuses a newer database. Routes and hooks call `getDb()` from `#lib/server/db.ts`, inside
  the request or function, never at the top of a module (a build must not create
  a database). `init` in `src/hooks.server.ts` opens it at startup. Tables go in
  `SCHEMA` in that file. Tests open their own with `openDb(tempDir)`.
- Dates are local `YYYY-MM-DD` strings in `TZ`: routes get today's from
  `localToday()` in `#lib/server/env.ts` (`timeZone()` has the
  default); add days with `addDays` from `#lib/care/dates.ts`.
  The root layout refreshes a page that is still open when the date changes, if its
  data has `today`: never put that in a page with a form to type in.
- **Species profiles:** pasted, approved and hand-typed ones all pass
  `profileSchema` in `#lib/care/research.ts`. Pasted text is untrusted: keep its
  size limits, render it as text only and link only `https://`. Species names are
  compared with `speciesKey` (case and spacing ignored). The app never calls an AI.
- **Plants and answers:** `#lib/server/plants.ts` (one zod schema for add and
  edit) and `#lib/server/answer.ts`. An answer is one transaction and returns
  null, changing nothing, when out of date, so every answer form posts the
  `checkDate` it was rendered with. `events` rows are the plant's history.
- **The care loop:** steps are shown only when `plants.dryOn` is today
  (`careView`); an earlier day is a question, never an instruction. Compute a next
  check with `nextCheckAfter` (season change). `events.before` is what Undo
  restores; whatever else changes a plant's care calls `endUndo`.
  `simulation.test.ts` runs a year of imperfect owners.
- **Photos:** `#lib/server/photos.ts`, one JPEG per plant at
  `<DATA_DIR>/photos/<plantId>.jpg`, at most 3 MB. `PhotoInput.svelte` shrinks
  them in the browser (which also strips location data); the server only checks
  size and magic bytes. Show one with `PlantPhoto.svelte` and `photoVersion`.
- **Identification:** `POST /identify` (multipart `images`) asks Pl@ntNet through
  `#lib/server/plantnet.ts`. Its address holds the key: never log or pass on a
  raw error from that call, only the status number.
- **Daily message:** `#lib/server/digest.ts`, started by `init`. A minute timer
  sends one Telegram message a day, from `REMINDER_HOUR` on; the day is stored in
  the `settings` table once Telegram accepted it or nothing was due, and a failure
  is retried after 10 minutes. Plants waiting for research are counted in it. A bad `REMINDER_HOUR` or `TZ` stops the app at
  start. Plain text, no parse mode. The address holds the token: log only the
  status number and Telegram's `description`.
- Forms work without JavaScript (identification is the exception);
  `SaveForm.svelte` puts `enhance` on top: a second tap is ignored while the
  first is saved, and a failed save keeps the page and what was typed. Its answer
  can get lost after the server saved, so sending a form again must be safe
  (`checkDate` for answers, `key` for a new plant). Only a
  success reloads the page's data, so a stale answer is not a `fail`.
- After a form with `enhance` is answered or refused, `focusOn` from
  `#lib/focusOn.ts` puts the focus on the message. `role="status"` wrappers are
  always in the page, also when empty.
- **Look:** `src/app.css` holds the custom properties (light, and dark following
  the device) and the shared classes `card`, `notice`, `main` (the one main
  button), `alone` (a link outside a sentence), `question`, `quiet`, `head` (a title with a button) and `narrow`; the rest is in component styles.
  Phone first: text contrast at least 4.5, targets at least 44 px, motion only
  under `prefers-reduced-motion: no-preference`, nothing behind the bottom bar
  (`--bar`) or the status bar (`--top`, with room for the band iOS 26 blurs in the home screen app). Titles, buttons and amounts are in Grandstander, shipped in
  `src/lib/fonts/`; reading text is in the device's own font. No external fonts, scripts or CSS library, no service worker.
- **Styles:** each style from Settings is a `:root[data-style='…']` block in `src/app.css` with `light-dark()`
  colours, listed in `#lib/styles.ts`; Potting shed is the plain `:root`. `StylePicker` is in Settings, and on Today while there are no plants. The choice is a cookie per browser, which
  `src/hooks.server.ts` writes into the page. `src/lib/styles.test.ts` checks the contrast: a new colour that
  carries text goes in there. Never let the main colour look like `--danger`, also for colour-blind people.
- Show dates with `whenDay` from `#lib/care/dates.ts` (`dayName` after "on").
- Settings are environment variables, read with `env()` from
  `#lib/server/env.ts`: `DATA_DIR` (default `./data`), `TZ` (default
  `Europe/Brussels`), `ORIGIN` (the app's address), `PLANTNET_API_KEY` (free
  Pl@ntNet key; without it photos are only stored), `TELEGRAM_BOT_TOKEN` and
  `TELEGRAM_CHAT_ID` (without both there is no daily message), `REMINDER_HOUR`
  (0 to 23, default 9).
- **Settings page:** has the style picker, shows which optional settings are there, never their values, and
  the build: `define` in `vite.config.ts` puts `COMMIT_SHA`, `BUILD_TIME` and
  `GITHUB_REPOSITORY` in; without them it says "development build".
- A new setting goes in `docker-compose.yml`, `.env.example`, the OMV guide and
  `docs/deploy/operations.md` too.
- There is no login, so `handle` in `src/hooks.server.ts` answers only to
  `localhost`, IP addresses and the host name in `ORIGIN` (DNS rebinding).
- SvelteKit refuses form posts from any address but `ORIGIN`, so the root layout
  shows a notice with a link there when the browser is at another one. No
  redirect: behind a proxy that does not pass `Host` it would never end.
- Link to a species page with `speciesPath` from `#lib/speciesPath.ts`:
  `resolve` does not encode names.

## Copyright headers

The licence is AGPL-3.0-or-later (`LICENSE`). Every tracked `.ts`, `.js`, `.mjs`,
`.css` and `.svelte` file starts with

```ts
// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later
```

(a `/* … */` block in CSS, `<!-- … -->` in Svelte, after a shebang in scripts).
`npm run lint` runs `scripts/check-headers.mjs`, which fails on a tracked file
without it; `node scripts/check-headers.mjs --fix` adds it (files are checked
once `git add`ed).

## Read before you work on

- Issues, branches, commits, PRs: [docs/agents/git-workflow.md](docs/agents/git-workflow.md)
- README, docs, plans, banner, screenshots: [docs/agents/documentation.md](docs/agents/documentation.md)
- Scripts, dependencies, tests, CI, Docker, deployment: [docs/agents/build-and-release.md](docs/agents/build-and-release.md)
