# Docker image (prebuilt)

Part of the [deployment guides](README.md).

Pull the published image: no source, no build. This is the shortest path.

```
ghcr.io/ackervekenbm/soil-mate
```

## What you need

- Docker Engine or Docker Desktop
  ([install](https://docs.docker.com/engine/install/)), with the Compose v2
  plugin (`docker compose`).
- A 64-bit `amd64` or `arm64` host
  ([why](README.md#the-contract-every-route-shares)).

## Run it with compose

Make an empty folder, and put the repo's
[`docker-compose.yml`](../../docker-compose.yml) in it, with
[`.env.example`](../../.env.example) as `.env`:

```bash
mkdir soil-mate && cd soil-mate
curl -O https://raw.githubusercontent.com/ackervekenbm/soil-mate/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/ackervekenbm/soil-mate/main/.env.example
```

Open `.env` and set `ORIGIN` to [the address you will use](README.md#set-origin),
and `TZ`. The keys are optional: see the README for
[Pl@ntNet and Telegram](../../README.md#features-in-detail).

```bash
docker compose up -d
curl http://localhost:8186/healthz     # ok
```

- The data lives in the Docker volume `soil-mate_soil-mate-data` (the folder's
  name comes first); updates and restarts keep it.
- `docker compose ps` shows `healthy` once the built-in health check passes.
- Port `8186` is the host side: change the left-hand number only, and `ORIGIN`
  with it.
- Stopping can take 15 seconds while a message is being sent; the compose file
  allows 20 (`stop_grace_period`).
- The container log is capped at 30 MB, so it can't fill the disk.
- The app runs as the image's unprivileged `node` user (uid 1000). The
  container starts as root only to hand `/app/data` to that user, including
  files a restore left there as root.

## Without compose

With the same `.env` in the current folder (it must have `ORIGIN`):

```bash
docker run -d --name soil-mate -p 8186:3000 --env-file .env \
  -v soil-mate-data:/app/data --stop-timeout 20 --restart unless-stopped \
  ghcr.io/ackervekenbm/soil-mate:latest
```

Stop it with `docker stop -t 20 soil-mate`. To update, or after changing `.env`:
`docker pull ghcr.io/ackervekenbm/soil-mate:latest`, stop it,
`docker rm soil-mate`, and run the command above again. The data stays in the
volume.

## Updating

```bash
docker compose pull && docker compose up -d
```

An unchanged image is a no-op; the volume is untouched either way. Pinning a
version and rolling back: [operations.md](operations.md#rollback).

## Next

- [https.md](https.md): a host name and HTTPS
- [operations.md](operations.md): settings and backups
- [troubleshooting.md](troubleshooting.md): when something doesn't work
- Back to the overview: [README.md](README.md)
