# Documentation

For any change a user or contributor would notice, and for plans.

## README upkeep (mandatory)

`README.md` is the project's public front page, so it has to match the app.
Before opening a PR, check the README against your change and update it in
the **same PR** when you add, remove or rename a feature, a control or a
setting; change a command, script, port or environment variable; or change what
is stored where. Keep its style: a one-line tagline up top, short emoji
highlights, detail in collapsible `<details>` sections, plain user-facing
wording, no internal jargon. Anything shown in it is invented, never real data.
If nothing in the README is affected, strike it through in the PR checklist.
The agent docs (`AGENTS.md`, `docs/agents/`) follow the same rule.

New facts go in the topic file or the nested `AGENTS.md` they belong to; the
root `AGENTS.md` keeps only what every task needs. Aim for about 50 lines there,
but don't cut or squeeze useful rules to hit the number.

## Working docs stay out of the repo

Plans, specs, design mockups and screenshots are working documents: write them
locally (`docs/superpowers/` is git-ignored) or in the issue/PR, never commit
them. What outlives the work goes into the README or `docs/agents/`.

## Public files stay generic

Never mention the maintainer's home network, host names, addresses or other
private repositories.
