# Operations

Part of the [deployment guides](README.md).

## Settings

In Docker, put them in `.env` next to the compose file and run
`docker compose up -d`; for bare Node, in `/etc/soil-mate.env`. Write values
without quotes.

| Variable | Default | What it does |
|---|---|---|
| `ORIGIN` | `http://localhost:8186` in the compose file, none otherwise | The exact address you open in the browser. Saving is refused at any other. Also the link in the daily message |
| `TZ` | `Europe/Brussels` | Where the plants are: decides what "today" is |
| `PLANTNET_API_KEY` | none | Free [Pl@ntNet](https://my.plantnet.org) key for recognising plants |
| `TELEGRAM_BOT_TOKEN` | none | Your bot's token. Without it and the chat id there is no daily message |
| `TELEGRAM_CHAT_ID` | none | Who gets the message |
| `REMINDER_HOUR` | `9` | Hour of the message, 0 to 23 |
| `BODY_SIZE_LIMIT` | `10M` in the image and `npm start` | Largest upload. Without it photos are refused |
| `PORT` | `3000` | Port the app listens on (fixed in Docker; map the host side instead) |
| `HOST` | `0.0.0.0` | Address the app listens on |
| `DATA_DIR` | `./data` (`/app/data` in the image) | Folder with `soil-mate.db` and `photos/` |

## Which build is running?

**About Soil Mate**, at the bottom of every page, shows the commit and build
time. A build without them (bare Node, or an image built without the build
arguments) says "development build".

## What lives where

The data folder is the only state:

- `soil-mate.db`: plants, their history and the species profiles. The database
  runs in WAL mode, so `soil-mate.db-wal` and `-shm` can sit next to it.
- `photos/`: one picture per plant.

Keys and tokens are **not** in it: keep a copy of your `.env` somewhere safe.

## Health

`GET /healthz` → `200 ok`. The image's health check asks every 30 s.

## Backups

Stop the app, copy the whole data folder, start it again. Never copy it while
the app runs: you can catch a half-written database. With compose, from the
folder with the compose file:

```bash
docker compose stop
docker compose cp soil-mate:/app/data ./soil-mate-backup
docker compose start
```

Use a folder name that does not exist yet, such as one with today's date.
On OMV, a **Services → Compose → Schedule** job with *Backup* enabled does this.
For bare Node, `sudo systemctl stop soil-mate`, copy `/var/lib/soil-mate`, and
start it again.

**Restoring** replaces everything with the backup. `down -v` **deletes the
current data**, so be sure the backup is there first:

```bash
docker compose down -v
docker compose create
docker compose cp ./soil-mate-backup/. soil-mate:/app/data
docker compose start
```

**Without compose** ([the `docker run` route](docker-image.md#without-compose)),
back up with:

```bash
docker stop -t 20 soil-mate
docker cp soil-mate:/app/data ./soil-mate-backup
docker start soil-mate
```

Here too, use a folder name that does not exist yet.

To restore, run this from the folder with your `.env`. `docker volume rm`
**deletes the current data**:

```bash
docker stop -t 20 soil-mate
docker rm soil-mate
docker volume rm soil-mate-data
docker create --name soil-mate -p 8186:3000 --env-file .env \
  -v soil-mate-data:/app/data --stop-timeout 20 --restart unless-stopped \
  ghcr.io/ackervekenbm/soil-mate:latest
docker cp ./soil-mate-backup/. soil-mate:/app/data
docker start soil-mate
```

## Updating

Per route: [docker-image.md](docker-image.md#updating),
[openmediavault.md](openmediavault.md#updating),
[from-source-docker.md](from-source-docker.md#updating),
[from-source-node.md](from-source-node.md#updating). The data is untouched
either way.

## Rollback

**Make a [backup](#backups) before you upgrade.** A newer version can change the
database, and an older one then refuses to start. To go back, pin the older
image and restore that backup.

To pin a version instead of tracking `:latest`, use a commit tag,
`ghcr.io/ackervekenbm/soil-mate:<sha7>`: every image published from `main` is
also tagged with its 7-character commit SHA. Not every commit has an image
(docs-only changes and quickly followed merges are skipped), so pick a tag from
the repo's *Packages* page. Editing the `image:` line and starting the stack
again is also how you roll back.

## Logs

- Docker: `docker compose logs -f soil-mate`
- OMV: **Services → Compose → Services** → the container → **Logs**
- Bare Node: `journalctl -u soil-mate -f`
