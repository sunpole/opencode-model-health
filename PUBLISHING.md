# Publication checklist — Model Health

## Current state (2026-12-25)

- Public GitHub repository: <https://github.com/sunpole/opencode-model-health> (`main`, MIT License).
- Releases/tags on `main`: `v1.3.0`, `v1.3.1`, `v1.3.2`, `v1.3.3`, `v1.3.4`, `v1.3.5`.
- npm package: [`opencode-model-health@1.3.5`](https://www.npmjs.com/package/opencode-model-health) (public, `latest` = 1.3.5, published 2026-12-25T07:11:59Z; 12 files, 46.6 kB packed / 190,553 B unpacked, shasum `5c69314d4dbe7f3a944823ec00cc39df21eeb7a9`, integrity `sha512-WuX9y5GM6k56n4OE8wp0Ah33IfNPkIio2/nK9/bYdakUL+ilwUx93f5JN+sNaXZoT9XYq924WN6un2HFhjnLww==`). `1.3.1` was the first published version, `1.3.4` is the previous release.
- Version `1.3.3` (commit `a17ff9b`) was published on 2026-12-22: audit fixes (`MH-001`–`MH-006`, `MH-008`), 16/16 tests, installed in the maintainer's OpenCode 2.6.6 profile (`opencode plugin list`: 1.3.3); live visual confirmation is still pending.
- Version `1.3.4` (commit `36ff936`, branch `fix/model-health-pad-20261223`): invalid padding prop `p` replaced with `pad` in 6 places (ERR-101/CASE-0012), static guard added, 17/17 tests PASS. GitHub `main` fast-forwarded to `36ff936`, annotated tag/release `v1.3.4` published 2026-12-24; npm `opencode-model-health@1.3.4` published 2026-12-24, `latest` = 1.3.4 (verified via registry metadata). Live visual confirmation in Desktop 2.6.6 is still pending.
- Version `1.3.5` (commit `ca46513` on `main`, tag/release `v1.3.5` published 2026-12-25T07:12:53Z; npm published 2026-12-25T07:11:59Z, `latest` = 1.3.5): status for any connected provider from the active catalog `/api/model`; catalog uses `id` instead of `modelID` (CommandCode, OpenAI, Google and others); `Models.List()` fallback; public `status.opencode.ai` statuses, badges and demo kept; 21/21 tests PASS; live snapshot against real `/api/model` (200 models: commandcode 119, opencode-go 34, google 20, opencode 9, openai 18) and `/api/status` PASS; installed in the maintainer's OpenCode profile from npm `opencode-model-health@1.3.5` (`opencode plugin list`: 1.3.5); live Desktop GUI acceptance in OpenCode 2.6.7 passed on 2026-12-25 (screenshot: CommandCode catalog chip/panel, prices, provider model list/switcher).
- Install with an `opencode` CLI 2.6.6+: `opencode plugin add opencode-model-health@1.3.5` (npm) or `opencode plugin add github:sunpole/opencode-model-health` (GitHub).
- Local install scripts: `scripts/install.ps1` (Windows) and `scripts/install.sh` (macOS/Linux) for any OpenCode Desktop 2.6.x.
- Installed and verified on OpenCode Desktop 2.6.6 (contract `1.22`). npm packages were installed and loaded in clean isolated profiles via the bundled CLI 2.6.6.

## Version source of truth

`package.json` `version` is the single source of truth. `scripts/sync-version.mjs`:

- `npm run version:sync` — validates the top `CHANGELOG.md` section and writes the version to `gui/plugin.toml` and the version references in `README.md` (`package@X.Y.Z`, `#vX.Y.Z`, status lines);
- `npm run version:check` — read-only check; runs first in `npm test` and in `prepublishOnly`, so `npm publish` is blocked if `package.json`, `gui/plugin.toml`, `CHANGELOG.md`, and `README.md` disagree.

Release tags must be `v<version>` and match `package.json` (`version`).

## Notes on npm publishing

- Publishing requires 2FA / one-time password confirmation in the browser; the account owner runs `npm publish --access public` interactively.
- For a brand-new package name npm may briefly show a `0.0.0-stage` placeholder ("Temporary package placeholder for staged publishing") while the real version is being processed. Wait for `npm view <name> version` to return the real version; do not unpublish the placeholder.
- The README inside an already published version cannot be changed without publishing a new version; update README/PUBLISHING on `main` and include the corrections in the next patch release (`1.3.2` exists because the `1.3.1` tarball had a stale README).

## Release steps

1. Add a `## X.Y.Z — YYYY-MM-DD` section at the top of `CHANGELOG.md`.
2. Bump `version` in `package.json` (`npm version X.Y.Z --no-git-tag-version`).
3. Run `npm run version:sync`.
4. Run `npm test` and `npm pack --dry-run --json`.
5. Commit, push `main`, create an annotated tag `vX.Y.Z`, push the tag, and create a GitHub Release with `-R sunpole/opencode-model-health --verify-tag` (`gh release create ... -F notes.md`).
6. From a 2FA-authenticated terminal in the repository folder: `npm publish --access public` (`prepublishOnly` runs `npm test`).
7. Verify `npm view opencode-model-health version`, `npm dist-tag ls opencode-model-health`, and install the exact version in a clean OpenCode profile.
8. Update the "Current state" section of this file.

## Checklist for the next version

- [ ] Review the diff and `CHANGELOG.md` (`AUDIT.md` is the historical audit for v1.2.1).
- [ ] Run `npm test` and `npm pack --dry-run --json` after final edits.
- [ ] Manually test the GUI on the intended OpenCode Desktop version, including granting `network`, status failure/recovery, demo mode, and actual model switching.
- [ ] Confirm the license and maintainer details (MIT; Anton Mahomedov / sunpole).
- [ ] Version updated via the release steps above; `npm run version:check` passes.
- [ ] GitHub Release published and README install commands updated.
- [ ] npm publish completed with 2FA; `latest` dist-tag points to the new version.
- [ ] Exact npm version installed in a clean OpenCode profile; `Settings → Extensions → Plugins` verified.
