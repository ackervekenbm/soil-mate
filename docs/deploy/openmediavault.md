# OpenMediaVault (Compose plugin)

Part of the [deployment guides](README.md).

The prebuilt image, run from OMV's web UI. This guide follows the plugin's
documentation; it has not been tried on a real OpenMediaVault.

## What you need

- omv-extras with the **`openmediavault-compose`** plugin, and the plugin's
  *Compose Files* and *Data* shared folders set in **Services → Compose →
  Settings**.
- A 64-bit OMV install ([why](README.md#the-contract-every-route-shares)).

## Create the stack

1. **Services → Compose → Files → Create** (`+`).
2. **Name**: `soil-mate`.
3. **File**: paste

   ```yaml
   services:
     soil-mate:
       image: ghcr.io/ackervekenbm/soil-mate:latest
       ports:
         - "8186:3000"
       environment:
         ORIGIN: ${ORIGIN:-http://localhost:8186}
         TZ: ${TZ:-Europe/Brussels}
         PLANTNET_API_KEY: ${PLANTNET_API_KEY:-}
         TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN:-}
         TELEGRAM_CHAT_ID: ${TELEGRAM_CHAT_ID:-}
         REMINDER_HOUR: ${REMINDER_HOUR:-9}
       volumes:
         - CHANGE_TO_COMPOSE_DATA_PATH/soil-mate-data:/app/data
       stop_grace_period: 20s
       logging:
         driver: json-file
         options:
           max-size: "10m"
           max-file: "3"
       restart: unless-stopped
   ```

4. **Environment** (the box below **File**, saved as the stack's env file): put your settings there, one per line,
   as in [`.env.example`](../../.env.example). At least:

   ```
   ORIGIN=http://<server-ip>:8186
   ```

   with your server's real address, [exactly as you will type it](README.md#set-origin).
5. **Save**, select the entry, **Up**. Open the address in `ORIGIN`.

Verify: **Services → Compose → Services** shows the container running (and
healthy after half a minute), and `http://<server-ip>:8186/healthz` shows `ok`.

For the Telegram chat id, follow
[the README](../../README.md#features-in-detail) on any computer with a
terminal: put the `TELEGRAM_BOT_TOKEN=` line in a file named `.env`, run the
command there, and delete the file.

## What the file does

- **`CHANGE_TO_COMPOSE_DATA_PATH/soil-mate-data`**: the plugin fills in the
  *Data* shared folder's path, so that folder holds everything: `soil-mate.db`
  and `photos/`. You can browse, copy and back it up, and **Prune → Volume**
  can't delete it.
- **Ownership is automatic.** The app runs as the unprivileged user uid 1000.
  Each time the container starts it gives the folder and its files to that
  user, also files a restore left owned by root. The folder must sit on a Linux
  filesystem (ext4, btrfs, xfs, what OMV formats with): NTFS, exFAT and FAT
  can't store an owner, and the app then can't open its database.
- **Port `8186`**: any free host port works; change the left-hand number and
  `ORIGIN`.

## Updating

Select the stack → **Pull** → **Up**. An unchanged image is a no-op; the data
folder is untouched either way. Pinning a version and rolling back:
[operations.md](operations.md#rollback).

## Backups

A **Services → Compose → Schedule** job with *Backup* enabled stops the
container, copies the data folder and starts it again. Why the container must
be stopped: [operations.md](operations.md#backups).

## Logs

**Services → Compose → Services** → the container → **Logs**.

## Next

- [https.md](https.md): a host name and HTTPS
- [operations.md](operations.md): settings and backups
- [troubleshooting.md](troubleshooting.md): when something doesn't work
- Back to the overview: [README.md](README.md)
