# Publication checklist — Model Health

## Current state (2026-12-22)

- Public GitHub repository: <https://github.com/sunpole/opencode-model-health> (`main`, MIT License).
- Releases/tags: `v1.3.0` and `v1.3.1` (later versions will be added on top).
- Installed and verified on OpenCode Desktop 2.6.6 (contract `1.22`).
- GitHub install works with the desktop-bundled CLI 2.6.6+: `opencode plugin add github:sunpole/opencode-model-health`.
- Local install scripts: `scripts/install.ps1` (Windows) and `scripts/install.sh` (macOS/Linux).
- npm package is **not published yet**.

## Before npm publication

- [ ] Review the diff and `AUDIT.md` (historical audit for v1.2.1) / `CHANGELOG.md`.
- [ ] Run `npm test` and `npm pack --dry-run --json` after final edits.
- [ ] Manually test the GUI on the intended OpenCode Desktop version, including granting `network`, status failure/recovery, demo mode, and actual model switching.
- [ ] Recheck npm name availability and version immediately before publishing. The name `opencode-model-health` returned 404 on 2026-12-21; availability can change.
- [ ] Confirm the license and maintainer details (currently MIT, Anton Mahomedov / sunpole).
- [ ] Install the exact npm version in a clean OpenCode profile and verify `Settings → Extensions → Plugins` and `opencode plugin add`.

## Release flow

1. Update `package.json`, `gui/plugin.toml`, and `CHANGELOG.md` versions together; run `npm test`.
2. Commit and push `main`.
3. Tag the release (`vX.Y.Z`) and create a GitHub Release with notes from `CHANGELOG.md`.
4. For a new version, update the GitHub install instructions (`#vX.Y.Z`) and README status.
5. For npm: `npm login`, then `npm publish --access public`, then verify `npm view opencode-model-health version` and test-install that exact version.
