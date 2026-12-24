# Build and release

For scripts, dependencies, tests and CI.

## Installs

Needs Node 22.17 or newer. Installs are **script-free**: `.npmrc` sets
`ignore-scripts=true`. `better-sqlite3` ships `prebuilds/<platform>.node` (glibc
+ musl, amd64 + arm64), so nothing needs compiling, but npm would otherwise run
its legacy implicit `node-gyp rebuild` on every install, which wants
python3/make/g++ and discards the shipped binary. A dependency that genuinely
needs an install script cannot be added without revisiting `.npmrc`. It also
skips `prepare` and `pre`/`post` scripts, so `typecheck` runs `svelte-kit sync`
itself.

`better-sqlite3` and `zod` are the only `dependencies`; everything else is a
devDependency, because adapter-node bundles those into `build/`.

## Scripts

```bash
npm run dev          # Vite dev server on :5186
npm run build        # typecheck, lint, then build:app
npm run build:app    # only the app build, into build/
npm start            # node build (PORT, HOST, ORIGIN, DATA_DIR, TZ, PLANTNET_API_KEY,
                     #   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, REMINDER_HOUR)
npm run test:watch   # vitest in watch mode
npm run lint:fix     # eslint --fix
npm run icons        # regenerate the icons in static/ from scripts/gen-icons.mjs
```

The About page shows which build is running, from three variables read by
`npm run build:app`: `COMMIT_SHA`, `BUILD_TIME` (the commit time, strict
ISO 8601) and `GITHUB_REPOSITORY`. An image build passes them as build arguments.

The logo is drawn once, in `scripts/gen-icons.mjs`; change it there and commit
what `npm run icons` writes. `static/icons/bot-picture.png` is the Telegram
bot's profile picture (512 px, safe to cut to a circle).

`npm start` listens on port 3000 and answers `/healthz` with 200 while the
database does. adapter-node assumes `https` unless `ORIGIN` says otherwise, so
over plain http, set `ORIGIN` or form posts are refused. With `ORIGIN` set,
pages opened at another address show a link to it.

adapter-node refuses request bodies over 512 kB, too small for photos, so
`npm start` sets `BODY_SIZE_LIMIT=10M`. Any other way of starting the app (a
Dockerfile, a service file, `node build` by hand) has to set it too.

## Tests

Tests sit next to the code they test (`foo.ts` -> `foo.test.ts`; in
`src/routes/`, without the `+`) and run in node. They never call the network:
`fetch` is injected.

## CI

- `.github/workflows/ci.yml` — job `check`: `npm ci`, `npm run build`,
  `npm test` on every PR and on `main`. It is the required check.
- Actions are pinned by SHA.

## Dependabot

- Every `updates:` entry in `.github/dependabot.yml` assigns its PRs to
  `ackervekenbm` (`assignees`), so each Dependabot PR notifies the maintainer.
  Keep it on any entry you add.
- npm updates are grouped. Majors stay enabled, except `typescript`
  (typescript-eslint supports it only below 6.1); lift that once it supports
  TypeScript 7.
