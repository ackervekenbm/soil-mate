# Deploying Soil Mate

Soil Mate runs as **one Node process**. Your plants are in one SQLite file, with
their pictures in a folder next to it. No accounts, and no keys needed to start.

## Which route?

New here? Start with the **prebuilt image**.

| Route | Guide | Good for | Needs |
| --- | --- | --- | --- |
| **Prebuilt image** | [docker-image.md](docker-image.md) | Anything with Docker: no build step, easy updates and rollback | Docker, 64-bit OS |
| **OpenMediaVault** | [openmediavault.md](openmediavault.md) | The OMV Compose plugin, from the web UI | OMV with the Compose plugin, 64-bit OS |
| **Build from a checkout (Docker)** | [from-source-docker.md](from-source-docker.md) | A version you changed yourself, or a host that shouldn't pull an image | Docker, git, 64-bit OS |
| **Bare Node** | [from-source-node.md](from-source-node.md) | A box that already runs Node, managed by systemd | Node 22.17+, git, 64-bit OS |

Whichever route you pick:

- [https.md](https.md): a host name and HTTPS with a reverse proxy.
- [operations.md](operations.md): settings, updating, rollback, backups, logs.
- [troubleshooting.md](troubleshooting.md): symptoms and fixes.

## Set `ORIGIN`

`ORIGIN` is **the exact address you type in your browser**, such as
`http://<server-ip>:8186`. Opened at any other address, Soil Mate shows its
pages but refuses to save anything. It can be only one address, so pick the one
that works from all your devices.

## Keep it on your home network

**Soil Mate has no login.** Anyone who can open it can read and change your
plants. Run it on your home network or a private VPN only, and never forward a
port to it from the internet.

## The contract every route shares

| Item | Value |
| --- | --- |
| Port | The app listens on `3000` (`PORT`). In Docker that is fixed; you choose the host side (the examples use `8186`) |
| Listen address | `HOST`, default `0.0.0.0` |
| Address | `ORIGIN`, see above |
| Host names | `localhost`, IP addresses and the host name in `ORIGIN`; anything else gets a `403` |
| Data | `DATA_DIR` (default `./data`, `/app/data` in the image) holds `soil-mate.db` and `photos/`. The only state |
| Upload limit | `BODY_SIZE_LIMIT=10M`, or photos are refused. The image and `npm start` set it |
| Health | `GET /healthz` → `200 ok` |
| Prerequisites | Node **22.17+** (the image ships it) on a **64-bit** `x64`/`arm64` OS; nothing is compiled during install |

All settings are environment variables; the full list is in
[operations.md](operations.md#settings).

**64-bit only.** The image is published for `amd64` and `arm64` only, and the
SQLite library (`better-sqlite3`) ships no 32-bit ARM build. Check the OS, not
the CPU: `dpkg --print-architecture` must print `arm64` or `amd64`. A
Raspberry Pi with a 64-bit OS is fine.

## Versions and tags

Images are built from `main` and published to
`ghcr.io/ackervekenbm/soil-mate` as `:latest` and `:<sha7>`.
[operations.md](operations.md#rollback) has how to pin or roll back.
**About Soil Mate**, at the bottom of every page, shows which commit is running.
