# Contributing to Model Health

Спасибо за интерес! / Thank you for your interest! Contributions, bug reports, and translations are welcome.

This is an unofficial GUI plugin for the **OpenCode Desktop shell** (GUI plugin contract `1.22`,
developed against OpenCode Desktop 2.6.6). It is developed with AI assistance — see [CREDITS.md](CREDITS.md).

## Ways to help

- **Bug reports:** use the bug report issue template. Include the OpenCode Desktop version, OS, plugin version/commit,
  steps to reproduce, expected vs. actual behavior, and screenshots or logs if relevant.
- **Live testing:** 24–48 hours of ordinary use on different OpenCode Desktop releases and the live status API.
- **Translations:** keep `gui/locales/en.json` and `gui/locales/ru.json` in sync.
- **Code and docs:** open an issue first for larger changes so the design can be discussed.

Never post API keys, tokens, private chat contents, or other secrets in issues or pull requests. Redact logs.

## Development

Requirements: Node.js 18+ (for tests only) and OpenCode Desktop 2.6.6+ for manual checks.

```sh
git clone https://github.com/sunpole/opencode-model-health.git
cd opencode-model-health
npm test
```

There is no build step: `gui/init.js` is a plain CommonJS GUI entrypoint loaded directly by OpenCode Desktop.

### Try your changes locally

Copy `gui/` into the OpenCode global plugins folder (the same layout the install scripts use):

```powershell
# Windows
./scripts/install.ps1
```

```sh
# macOS / Linux
sh scripts/install.sh
```

Or run a checkout for one Desktop launch without installing:

```sh
opencode-desktop --plugin-dir ./gui
```

Saving files reloads the plugin in place when Desktop runs with `--plugin-hot`.
Use **Settings → Extensions → Plugins → Reload** otherwise.

## Project layout

| Path | Purpose |
|---|---|
| `gui/plugin.toml` | Manifest: id, version, contract `1.22`, `network` capability, stores |
| `gui/init.js` | Window half: header indicator, side panel, popover/dialog fallback, commands |
| `gui/locales/*.json` | UI strings (English and Russian) |
| `test-model-health.js` | Deterministic mock regression suite (part of `npm test`) |
| `scripts/sync-version.mjs` | Version sync/check; `package.json` is the single source of truth |
| `scripts/install.ps1`, `scripts/install.sh` | Local install/uninstall helpers (not shipped in the npm tarball) |

## Guidelines

- Never edit version numbers by hand in `gui/plugin.toml` or `README.md`; use the version workflow below.
- Keep the plugin dependency-free at runtime (only the GUI API provided by OpenCode Desktop).
- Do not request new capabilities unless the feature truly needs them; explain why in the PR.
- User-facing strings belong in both locale files; new keys must exist in both.
- Add or update a regression test for every behavior change. `npm test` must pass.
- Do not commit `node_modules/`, logs, or secrets.
- Describe the manual checks you performed (Desktop version, what you clicked, what you saw).
- Commit messages: `Model Health <version>: <short summary>` for releases, or a clear imperative subject for smaller changes.

## Versioning and release

`package.json` is the single source of truth for the version. Do not edit versions in other files by hand:

1. Add a `## X.Y.Z — YYYY-MM-DD` section at the top of `CHANGELOG.md`.
2. Set the new version in `package.json` (for example `npm version X.Y.Z --no-git-tag-version`).
3. Run `npm run version:sync`. It validates the `CHANGELOG.md` section and updates `gui/plugin.toml` and the version references in `README.md` (`package@X.Y.Z`, `#vX.Y.Z`, status lines).
4. Run `npm test`. It runs `npm run version:check` first and fails if `package.json`, `gui/plugin.toml`, `CHANGELOG.md`, and `README.md` disagree.
5. Commit, tag `vX.Y.Z`, push `main` and the tag, create a GitHub Release, then run `npm publish --access public` (the `prepublishOnly` hook runs `npm test` again; publishing needs 2FA confirmation).

`npm run version:check` is also useful in CI. Release tags must be `v<version>` and match `package.json`.

## Pull request checklist

- [ ] `npm test` passes.
- [ ] For user-visible changes: `CHANGELOG.md` section added, version bumped in `package.json`, and `npm run version:sync` run.
- [ ] Locale keys match in `en.json` and `ru.json`.
- [ ] Manual check described (or explicitly not performed, with reason).
- [ ] No secrets, no unrelated formatting churn.

## Contacts and standard

- Questions and ideas: GitHub Issues; Telegram [@uNewsLog](https://t.me/uNewsLog).
- Security reports: follow [SECURITY.md](SECURITY.md).
- Maintainer: [@sunpole](https://github.com/sunpole).
- Presentation/release rules: [docs/PLUGIN_STANDARD.md](docs/PLUGIN_STANDARD.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
