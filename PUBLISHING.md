# Publication checklist — Model Health

## Current state (2026-12-22)

- Public GitHub repository: <https://github.com/sunpole/opencode-model-health> (`main`, MIT License).
- Releases/tags: `v1.3.0` and `v1.3.1` (later versions will be added on top).
- npm package published: [`opencode-model-health@1.3.1`](https://www.npmjs.com/package/opencode-model-health) (public, `latest`).
- GitHub install works with the desktop-bundled CLI 2.6.6+: `opencode plugin add github:sunpole/opencode-model-health`.
- npm install works with an `opencode` CLI 2.6.6+: `opencode plugin add opencode-model-health@1.3.1`.
- Local install scripts: `scripts/install.ps1` (Windows) and `scripts/install.sh` (macOS/Linux).
- Installed and verified on OpenCode Desktop 2.6.6 (contract `1.22`). The npm 1.3.1 package was installed and loaded in a clean isolated profile via the bundled CLI 2.6.6.

## Notes on npm publishing

- Publishing requires 2FA / one-time password confirmation in the browser; the account owner runs `npm publish --access public` interactively.
- For a brand-new package name npm may briefly show a `0.0.0-stage` placeholder ("Temporary package placeholder for staged publishing") while the real version is being processed. Wait for `npm view <name> version` to return the real version; do not unpublish the placeholder.
- The README inside an already published version cannot be changed without publishing a new version; update README/PUBLISHING on `main` and include the corrections in the next patch release.

## Checklist for the next version

- [ ] Review the diff and `CHANGELOG.md` (`AUDIT.md` is the historical audit for v1.2.1).
- [ ] Run `npm test` and `npm pack --dry-run --json` after final edits.
- [ ] Manually test the GUI on the intended OpenCode Desktop version, including granting `network`, status failure/recovery, demo mode, and actual model switching.
- [ ] Confirm the license and maintainer details (MIT; Anton Mahomedov / sunpole).
- [ ] Update versions in `package.json`, `gui/plugin.toml`, and `CHANGELOG.md` together.
- [ ] Commit, push `main`, tag `vX.Y.Z`, create a GitHub Release, and edit `#vX.Y.Z` in README install instructions.
- [ ] From a 2FA-authenticated terminal: `npm publish --access public`, then verify `npm view opencode-model-health version` and `npm dist-tag ls opencode-model-health`.
- [ ] Install the exact npm version in a clean OpenCode profile and verify `Settings → Extensions → Plugins`.
