# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

- Use **Report a vulnerability** on the repository's **Security** tab (GitHub
  private vulnerability reporting).
- If that option isn't available, open an issue that only asks for a private
  contact, without any details of the problem.

You'll get an answer within a week. Fixes land on `main` and ship in the next
`ghcr.io/ackervekenbm/soil-mate:latest` image; there are no older release
lines to patch.

## Scope and design notes

Soil Mate is built to run on a home network. Keep that in mind when judging
impact:

- **No login, by design.** Anyone who can reach the app can read, add, change
  and delete plants. It is meant for a home network or private VPN only; never
  expose it to the internet, not even behind a reverse proxy, unless that proxy
  adds authentication.
- **Known host names only.** It answers to `localhost`, IP addresses and the
  host name in `ORIGIN`, which closes DNS rebinding. A reverse proxy must pass
  the original `Host` on. Form posts from another origin than `ORIGIN` are
  refused.
- **Secrets only in environment settings.** The Pl@ntNet key and the Telegram
  token are read from the environment, never stored in the database, shown on a
  page or written to the log.
- **Outbound requests only to Pl@ntNet and Telegram**, and only when they are
  set up: photos to be recognised, and the daily message. No telemetry, no
  analytics, no third-party fonts or scripts. The app never calls an AI.
- **Pasted research is untrusted input.** It is checked against a fixed shape
  and size limits, shown as text only, links are `https://` only, and nothing
  is used before you approve it.
- **Photos** must be JPEG and at most 3 MB. The browser shrinks them, which
  removes location data; with JavaScript off they are stored as they are.
- **Never commit private data.** The repository, the image and the screenshots
  contain made-up plants and drawn pictures only.

Reports about exposing the app to the internet without authentication are
expected behaviour, not vulnerabilities; reports about pasted or typed text
running as script in the browser, a key or token showing up anywhere, or data
leaving the server in another way, are very welcome.
