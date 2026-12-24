# Documentation

For any change a user or contributor would notice, and for plans, the banner
and screenshots.

## README upkeep (mandatory)

`README.md` is the project's public front page, so it has to match the app.
Before opening a PR, check the README against your change and update it in
the **same PR** when you add, remove or rename a feature, a control or a
setting; change a command, script, port, environment variable or image tag; or
change what is stored where. Keep its style: a banner, one-line tagline and
badges up top, short emoji highlights, detail in collapsible `<details>` sections, plain user-facing
wording, no internal jargon. Anything shown in it is invented, never real data.
If nothing in the README is affected, strike it through in the PR checklist.
The agent docs (`AGENTS.md`, `docs/agents/`) and `docs/deploy/` follow the same
rule.

New facts go in the topic file or the nested `AGENTS.md` they belong to; the
root `AGENTS.md` keeps only what every task needs. Aim for about 50 lines there,
but don't cut or squeeze useful rules to hit the number.

## Banner and screenshots

```bash
npm run build                  # the screenshots are of the built app
npm i --no-save playwright && npx playwright install chromium
node scripts/banner.mjs        # docs/banner.png from scripts/banner.html
node scripts/screenshots.mjs   # docs/screenshots/*.png
```

Playwright is deliberately **not** a dependency; leave `package.json` and
`package-lock.json` unchanged. The screenshot script fills a temporary data
folder with `scripts/seed-demo.ts` (made-up plants, drawn pictures) and starts
the app on it without any keys. Never put real plants or photos in them, and
look at every picture before you commit it. Re-render the banner when its wording
or the logo changes, and the screenshots when a screen in them changes visibly.

## Working docs stay out of the repo

Plans, specs, design mockups and screenshots are working documents: write them
locally (`docs/superpowers/` is git-ignored) or in the issue/PR, never commit
them. What outlives the work goes into the README, `docs/agents/` or `docs/deploy/`.

## Public files stay generic

Never mention the maintainer's home network, host names, addresses or other
private repositories.
