# Bare Node (from a checkout)

Part of the [deployment guides](README.md).

Run the built app directly under Node, with systemd keeping it alive. Use this
when the host already runs Node and you'd rather not add Docker.

## What you need

- **Node 22.17 or newer** and `git`. Check with `node -v`; if your
  distribution's Node is older, install a current LTS from
  [NodeSource](https://github.com/nodesource/distributions).
- **A 64-bit OS**: `node -p process.arch` must print `x64` or `arm64`
  ([why](README.md#the-contract-every-route-shares)).
- No C compiler, Python or `make`: the repo's `.npmrc` turns install scripts
  off and the SQLite library ships its binary.

## Install as a service

The checkout lives in `/opt/soil-mate`, the data in `/var/lib/soil-mate`, and a
system user `soil-mate` owns both.

**1. Create the service user:**

```bash
sudo useradd --system --user-group --create-home --home-dir /var/cache/soil-mate \
  --shell /usr/sbin/nologin soil-mate
sudo install -d -o soil-mate -g soil-mate /opt/soil-mate
```

**2. Clone and build as that user** (`-H` keeps npm's cache in its home):

```bash
sudo -u soil-mate -H git clone https://github.com/ackervekenbm/soil-mate.git /opt/soil-mate
sudo -u soil-mate -H bash -c 'cd /opt/soil-mate && npm ci && npm run build'
```

**3. Write the settings,** in a file only root can read, then open it and set
`ORIGIN` to [the address you will use](README.md#set-origin), e.g.
`http://<server-ip>:8186`:

```bash
sudo install -m 600 /opt/soil-mate/.env.example /etc/soil-mate.env
sudo nano /etc/soil-mate.env
```

**4. Write the unit:**

```bash
sudo tee /etc/systemd/system/soil-mate.service >/dev/null <<'UNIT'
[Unit]
Description=Soil Mate (houseplant care)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=soil-mate
Group=soil-mate
WorkingDirectory=/opt/soil-mate
EnvironmentFile=/etc/soil-mate.env
Environment=NODE_ENV=production
Environment=PORT=8186
Environment=DATA_DIR=/var/lib/soil-mate
# Without this, photos are refused.
Environment=BODY_SIZE_LIMIT=10M
# Creates /var/lib/soil-mate for User=, readable by it only.
StateDirectory=soil-mate
StateDirectoryMode=0700
ExecStart=/usr/bin/node build
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now soil-mate
```

Check: `curl http://127.0.0.1:8186/healthz` → `ok`, then open the address in
`ORIGIN`. After changing the settings, `sudo systemctl restart soil-mate`.

For the Telegram chat id, use the command in
[the README](../../README.md#features-in-detail) with
`sudo sed` and `/etc/soil-mate.env` in place of `sed` and `.env`.

The app listens on every interface (`HOST=0.0.0.0`). Behind a
[reverse proxy](https.md) on the same machine, add `Environment=HOST=127.0.0.1`
so only the proxy reaches it.

## Updating

```bash
sudo -u soil-mate -H bash -c 'cd /opt/soil-mate && git pull && npm ci && npm run build'
sudo systemctl restart soil-mate
```

To roll back, `git checkout <commit>` instead of `git pull`, then build and
restart the same way.

## Logs

`journalctl -u soil-mate -f`.

## Next

- [https.md](https.md): a host name and HTTPS
- [operations.md](operations.md): settings and backups
- [troubleshooting.md](troubleshooting.md): when something doesn't work
- Back to the overview: [README.md](README.md)
