<h1 align="center">
  <img src="docs/banner.png" width="860" alt="Soil Mate: knows your houseplants, tells you when to check the soil, and how to water and feed them">
</h1>

<p align="center">
  Knows your houseplants, tells you when to check the soil, and says exactly how to water and feed them.
</p>

<p align="center">
  <a href="https://github.com/ackervekenbm/soil-mate/actions/workflows/ci.yml"><img src="https://github.com/ackervekenbm/soil-mate/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/ackervekenbm/soil-mate/actions/workflows/docker-build.yml"><img src="https://github.com/ackervekenbm/soil-mate/actions/workflows/docker-build.yml/badge.svg?branch=main" alt="Docker image"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue" alt="License: AGPL-3.0-or-later"></a>
  <a href="https://github.com/ackervekenbm/soil-mate/pkgs/container/soil-mate"><img src="https://img.shields.io/badge/image-ghcr.io-2496ED?logo=docker&logoColor=white" alt="Image on GHCR"></a>
</p>

New to plants? So often it goes: too little water, then far too much at once,
and nobody remembers the plant food. Soil Mate remembers for you. When it is
time, it asks you to stick a finger in the soil. You answer with one tap, and it
tells you how much water to give and how to pour it. It learns from your
answers, so it asks sooner or later next time.

It runs in one small container on a Raspberry Pi or any other box at home.

> **This is the first version.** It has been checked in Chromium only, and plant
> recognition and the Telegram message have not yet been tried against the real
> services. [Tell me](https://github.com/ackervekenbm/soil-mate/issues) what
> breaks.

*Every screenshot shows made-up plants and drawn pictures.*

## Highlights

- 👆 **It asks, you feel the soil.** Never "water now" just because a date came up: each plant has its own soil check, answered with **Dry**, **Bone dry**, **Still wet** or **Later**. Tapped the wrong one? **Undo** takes it back.
- 💧 **Exactly how to water.** How many ml for your pot, and the steps: from the top or through the saucer, with or without a slow drip.
- 🧠 **It learns.** Still wet means it waits longer next time; bone dry means it asks sooner.
- 🤷 **It forgives.** Forgot to tap **Watered**? It asks whether you did, and never repeats "water it" without a new soil check.
- 🧪 **Plant food without a calendar.** It tells you which watering gets food, in the growing season only.
- 📷 **What is this plant?** Take a photo and [Pl@ntNet](https://plantnet.org) suggests the species (free key, optional).
- 📚 **Care facts with sources.** Ask any AI chat with web search, paste the answer back, and approve it after checking the sources. Soil Mate itself never calls an AI.
- 📨 **One message a day.** A Telegram bot of your own says which plants need a look (optional).
- 🩺 **Something looks wrong?** Yellow leaves, drooping, brown tips or a mushy stem: a likely cause and one next step.
- 🎨 **Three styles.** Potting shed, Greenhouse or Terracotta, each in light and dark. A new user can pick one on the first screen, and change it later in **Settings**.
- 🍓 **Runs on a Raspberry Pi.** One small container for `amd64` and `arm64`.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/today-phone.png" width="205" alt="The Today page on a phone: two plants asking their soil question, each with four answer buttons"><br><sub>Today</sub></td>
    <td align="center"><img src="docs/screenshots/plant-phone.png" width="205" alt="A plant page on a phone: its picture and the steps to water it"><br><sub>One plant</sub></td>
    <td align="center"><img src="docs/screenshots/plants-phone-dark.png" width="205" alt="The list of plants on a phone in dark mode"><br><sub>All plants, dark mode</sub></td>
    <td align="center"><img src="docs/screenshots/research-phone.png" width="205" alt="The Research page on a phone: a request to copy into an AI chat, and a box to paste the reply in"><br><sub>Research</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/style-greenhouse.png" width="205" alt="The Today page on a phone in the Greenhouse style"><br><sub>Greenhouse</sub></td>
    <td align="center"><img src="docs/screenshots/style-greenhouse-dark.png" width="205" alt="The list of plants on a phone in the Greenhouse style in dark mode"><br><sub>Greenhouse, dark</sub></td>
    <td align="center"><img src="docs/screenshots/style-terracotta.png" width="205" alt="The Today page on a phone in the Terracotta style"><br><sub>Terracotta</sub></td>
    <td align="center"><img src="docs/screenshots/style-terracotta-dark.png" width="205" alt="The list of plants on a phone in the Terracotta style in dark mode"><br><sub>Terracotta, dark</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/today-desktop.png" width="900" alt="The Today page on a desktop: cards for the plants to check today, one showing how to water">
</p>

## Quick start

You need **Docker**. No accounts or keys to begin with.

```bash
mkdir soil-mate && cd soil-mate
curl -O https://raw.githubusercontent.com/ackervekenbm/soil-mate/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/ackervekenbm/soil-mate/main/.env.example
```

Open `.env` and set two things:

- `ORIGIN`: **the exact address you will type in your browser**, for example
  `http://<server-ip>:8186` to use it from your phone. Soil Mate refuses to save
  anything when it is opened at another address. Leave it on
  `http://localhost:8186` if you only use it on the computer it runs on.
- `TZ`: your time zone, so that "today" is your today.

```bash
docker compose up -d
```

Open the address you set, and add your first plant. It gets a watering schedule
once its species has a care profile: open **Research**, copy the request into an
AI chat that can search the web, paste the reply back and approve it. The keys for plant
recognition and Telegram can wait. Updating is
`docker compose pull && docker compose up -d`; your plants stay in the
`soil-mate-data` volume. For other setups, see [Deployment](#deployment).

## Features in detail

The gear at the top opens **Settings**: choose a style there, for that device only. It also shows whether plant recognition and the
daily message are set up.

<details>
<summary><strong>Adding a plant</strong></summary>

- Give it a name, its species and its room, and say something about the pot: how wide it is, what it is made of, whether it has a hole in the bottom, and how much light it gets.
- Choose how you water it: from the top, or through the saucer. Add a **slow drip** (a bulb or spike you fill with water) if it has one.
- Don't know the species? With a Pl@ntNet key, take up to three photos and tap **Find out what it is**. Or type the name on the label, or a guess.

</details>

<details>
<summary><strong>Research: what each species likes</strong></summary>

1. **Research** shows a ready-made request for the species you have. Copy it into any AI chat that can search the web.
2. Paste the whole reply back. Soil Mate checks that each profile is complete, sensible and has at least two sources.
3. Open the sources, and **approve** a profile if they say the same.

You can also type a profile in yourself, and edit it later. A plant gets its
schedule once its species has a profile. The **Copy the request** button only
works over HTTPS or on `localhost`; elsewhere, select the text and copy it.

</details>

<details>
<summary><strong>Today, watering and plant food</strong></summary>

- Each plant that is due asks its own question, such as "Is the top 5 cm of soil dry?"
- **Dry** or **Bone dry** shows how much water and how to pour it. Tap **Watered** when you have done it.
- Forgot to tap it? The next day the plant asks its question again, with a **Yes, I watered it on …** button and, for a wrong tap, **No, I tapped that by mistake**.
- **Still wet**: don't water. **Later**: it asks again tomorrow.
- **Undo** takes back your latest answer of the day (not **Later**), on Today or on the plant's page. Editing the plant or its species ends that.
- Three times still wet, or twice bone dry, and it tells you what to check.
- It only learns from answers that say something: not before the first watering it knows of, and not from a bone dry found long after the last watering it knows of.
- When a watering gets plant food, the steps say so: half the dose on the label. Through the saucer, half goes in as plain water first. A slow drip stays empty that day.
- After bone dry soil, water by hand even if your slow drip could hold it all, and give the drip what is left.
- Correcting a species or moving a plant to another pot can bring its next check forward.

**The amounts are starting points, not exact numbers.** They come from the pot's
size. Your finger in the soil decides. The schedule's summer runs from April to
September, so it fits the northern half of the world.

</details>

<details>
<summary><strong>Recognising plants: your Pl@ntNet key</strong></summary>

1. Make a free account at [my.plantnet.org](https://my.plantnet.org) and copy your API key from its settings.
2. Put it in `.env` as `PLANTNET_API_KEY=...` and run `docker compose up -d`.

Your server is what calls Pl@ntNet. If you restrict the key by IP or domain,
the restriction has to let your server through.

</details>

<details>
<summary><strong>The daily message: your Telegram bot</strong></summary>

1. In Telegram, open [@BotFather](https://t.me/BotFather), send `/newbot` and follow the questions. It gives you a **token**. Treat it like a password.
2. Put it in `.env` as `TELEGRAM_BOT_TOKEN=...`, without quotes.
3. Open your new bot in Telegram, press **Start** and send it any message.
4. Ask Telegram for your **chat id**. In a terminal on any computer (bash or zsh), run:

   ```bash
   printf 'Token: '; read -rs T; echo; curl -sS -K - <<< "url = \"https://api.telegram.org/bot$T/getUpdates?timeout=50\"" | grep -oE '"chat":\{"id":-?[0-9]+|"description":"[^"]*"|"result":\[\]'; unset T
   ```

   Paste the whole token, with the number and the colon at its start; nothing
   shows while you paste. Then send your bot a **new** message: the command waits
   up to 50 seconds for it. Copy the number after `"chat":{"id":`, with the minus
   sign if there is one (a group).

   - `"result":[]`: no message reached this bot. Run it again and send another.
     Still nothing? The token may belong to another bot: copy it again from BotFather.
   - `Unauthorized` or `Not Found`: the token is wrong or incomplete.

   Typed this way, the token stays out of your shell history. Don't paste it into
   a browser's address bar, and don't use a "what is my id" bot.
5. Put the number in `.env` as `TELEGRAM_CHAT_ID=...` and run `docker compose up -d`.

The message comes at `REMINDER_HOUR` (9 by default), only on days when a plant
needs a look or waits for research, with the plants' names and rooms, how many
wait for research, and a link to `ORIGIN`. The link
works where that address does, usually only at home. If you like, give the bot
the Soil Mate face: send BotFather `/setuserpic` and
[this picture](static/icons/bot-picture.png).

</details>

<details>
<summary><strong>On your phone's home screen</strong></summary>

Open Soil Mate on your phone. On an iPhone, tap **Share** in Safari, then **Add
to Home Screen**. On Android, open the browser menu and choose **Add to Home
screen** (over plain `http`) or **Install app** (over HTTPS). It gets its own
icon.

</details>

## Where your data lives

Everything is in one folder on your server (`/app/data` in the container): a
SQLite file, `soil-mate.db`, and your plant pictures in `photos/`.
To back it up, [stop the app and copy the whole folder](docs/deploy/operations.md#backups):
while it runs, recent changes can sit in `soil-mate.db-wal`. The browser shrinks a photo
before sending it, which also removes its location data (with JavaScript off,
the photo is stored as it is).

## What leaves your home

No telemetry, no analytics, no third-party fonts or scripts. The server calls
only these two, and only if you set them up:

- **Pl@ntNet** gets the photos, when you tap **Find out what it is**.
- **Telegram** gets the daily message: plant names, rooms, whether to have plant
  food ready, and your `ORIGIN` address.

If you use an AI chat for research, you paste the species names into it
yourself.

There is **no login**, so keep Soil Mate on your home network or a private VPN,
and never forward a port to it from the internet. It answers to `localhost`, IP
addresses and the host name in `ORIGIN`.

## Deployment

Pick a route in [docs/deploy/](docs/deploy/README.md):

| Route | Guide |
|---|---|
| **Prebuilt image** with Docker Compose (start here) | [docker-image.md](docs/deploy/docker-image.md) |
| **OpenMediaVault** with its Compose plugin | [openmediavault.md](docs/deploy/openmediavault.md) |
| **Docker**, built from a checkout | [from-source-docker.md](docs/deploy/from-source-docker.md) |
| **Bare Node** with systemd | [from-source-node.md](docs/deploy/from-source-node.md) |

Settings, updating, rollback and backups are in [operations.md](docs/deploy/operations.md); HTTPS behind a reverse proxy in [https.md](docs/deploy/https.md); fixes in [troubleshooting.md](docs/deploy/troubleshooting.md).

## Development

You need Node 22.17 or newer.

```bash
npm install
npm run seed -- data        # optional: made-up plants in an empty ./data
npm run dev                 # http://localhost:5186
```

```bash
npm run build               # type-check, lint, app build
npm test                    # unit tests
npm run icons               # redraw the icons from scripts/gen-icons.mjs
```

The banner and screenshots come from `scripts/banner.mjs` and
`scripts/screenshots.mjs` (Playwright is installed for the run, not as a
dependency).

<details>
<summary><strong>Project structure</strong></summary>

```
src/
├── routes/          pages and endpoints (SvelteKit)
└── lib/
    ├── care/        how often, how much, when to feed: pure logic
    ├── server/      SQLite, photos, Pl@ntNet, Telegram
    └── components/  what the pages share
scripts/             demo plants, icons, README banner and screenshots
static/              logo and app icons
docs/                deployment guides, README banner and screenshots
```

Tech stack: SvelteKit 3 · Svelte 5 · TypeScript · SQLite (better-sqlite3) ·
zod · Vitest. Conventions are in [AGENTS.md](AGENTS.md) and the files it links
to.

</details>

## Contributing

Issues and pull requests are welcome. Every change starts with an issue and
lands as one pull request with `Fixes #<n>`; `npm run build && npm test` must
pass, and the README and docs change in the same pull request when what they
describe changes. The details are in
[docs/agents/git-workflow.md](docs/agents/git-workflow.md). Security problems:
see [SECURITY.md](SECURITY.md).

## License

Soil Mate is free software under the
[GNU Affero General Public License v3.0 or later](LICENSE). Its lettering,
[Grandstander](https://github.com/Etcetera-Type-Co/Grandstander), has the
[SIL Open Font License](src/lib/fonts/OFL.txt).
