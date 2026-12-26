# Build and release

For scripts, dependencies, tests, CI, the Docker image and deployment.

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
npm run seed -- <dir> # made-up plants into an empty data folder
npm run icons        # regenerate the icons in static/ from scripts/gen-icons.mjs
```

The Settings page shows which build is running, from three variables read by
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

## CI and Docker

- `.github/workflows/ci.yml` — job `check`: `npm ci`, `npm run build`,
  `npm test` on every PR and on `main`.
- `.github/workflows/docker-build.yml` — job `smoke` on every PR: builds the
  image and boots it with no settings (health, Today page, immutable assets,
  unknown host refused), checks that the app runs as `node` (uid 1000), takes
  over a root-owned volume and runs as `--user 1000:1000`; with `ORIGIN` set, a
  form post adds a plant with a 2 MB photo that a new container still has. On
  `main`, native amd64 + arm64 builds are merged into
  `ghcr.io/ackervekenbm/soil-mate:latest` and `:<sha7>`. A file the image is
  built from must be in the workflow's `paths`.
- `check` and `smoke` are the required checks. Actions are pinned by SHA.
- The image: a two-stage `Dockerfile`, production dependencies only, data in
  `/app/data`, port `3000`, `HEALTHCHECK` on `/healthz`,
  `BODY_SIZE_LIMIT=10M`. `docker-entrypoint.sh` (installed as
  `soil-mate-entrypoint`) hands the data folder to `node` and drops root with
  `su-exec`. Keep `.dockerignore` excluding `data/`.
- Deployment docs: one guide per route in `docs/deploy/` (`README.md` picks the
  route and states the contract they share), with `operations.md`, `https.md`
  and `troubleshooting.md`.

## Dependabot

- Every `updates:` entry in `.github/dependabot.yml` assigns its PRs to
  `ackervekenbm` (`assignees`), so each Dependabot PR notifies the maintainer.
  Keep it on any entry you add.
- Dependabot watches npm (grouped), GitHub Actions and the digest-pinned
  `node:22-alpine` base image (Node majors are ignored there).
- Dependabot security updates and secret scanning are on.
- npm updates are grouped. Majors stay enabled, except `typescript`
  (typescript-eslint supports it only below 6.1); lift that once it supports
  TypeScript 7.
