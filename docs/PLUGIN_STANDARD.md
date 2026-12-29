# sunpole OpenCode Plugin Standard — v2.0

Canonical source: CODE_CLUB repository, `AI/docs/PLUGIN_STANDARD.md` (this file). Every plugin repository keeps a byte-identical copy at `docs/PLUGIN_STANDARD.md`. When this file changes, the owner reviews it and the copies are updated in the same documentation commit. Version 2.0, approved 2026-12-29; supersedes v1.0 (2026-12-22).

This repository is one of the OpenCode plugins by **Anton Magomedov (sunpole)** — [@sunpole](https://github.com/sunpole) · [@SunPole](https://t.me/SunPole). All four repositories use the same presentation, documentation, release, install and contribution rules. The approved authorship spelling is **Anton Magomedov (sunpole)** — use it in documentation and package metadata. Do not remove information about third-party authors, contributors, dependencies and licenses; historical commits and old releases are never rewritten.

## Plugin suite

| Plugin | What it does | npm | GitHub |
|---|---|---|---|
| **Model Health** | Live AI model health, prices and availability in an OpenCode Desktop side panel | [`opencode-model-health`](https://www.npmjs.com/package/opencode-model-health) | [`sunpole/opencode-model-health`](https://github.com/sunpole/opencode-model-health) |
| **Go Usage Pin** | Pinned usage limits bar (OpenCode Go / CommandCode / ChatGPT via the official Codex CLI) with accurate threshold alerts | [`opencode-go-usage-pin`](https://www.npmjs.com/package/opencode-go-usage-pin) | [`sunpole/opencode-go-usage-pin`](https://github.com/sunpole/opencode-go-usage-pin) |
| **AB Lab** | A/B measurement of OpenCode optimization plugins on real projects: local logs, AI-readable report, CLI and MCP | [`opencode-ab-lab`](https://www.npmjs.com/package/opencode-ab-lab) | [`sunpole/opencode-ab-lab`](https://github.com/sunpole/opencode-ab-lab) |
| **Prompt Fixer** | Proofreads Russian, English and Chinese prompts before sending: typos, keyboard layout, spacing and punctuation, with a review panel | [`opencode-prompt-fixer`](https://www.npmjs.com/package/opencode-prompt-fixer) | [`sunpole/opencode-prompt-fixer`](https://github.com/sunpole/opencode-prompt-fixer) |

Each repository describes the same four plugins (names, purposes, GitHub and npm links, current capabilities). Update the suite description in every repository when a plugin's public capabilities change. Do not claim unimplemented features; AB Lab's owner-approved A/B vision is a direction, not a delivered feature list.

## 1. README structure

Every language version follows the same sequence of sections:

01. Plugin name.
02. Short explanation of its benefit (the user understands the benefit within 10 seconds).
03. Badges: npm version, license, tests, Telegram [@SunPole](https://t.me/SunPole).
04. Language switcher.
05. Real interface screenshot (see §4).
06. Three to five main benefits.
07. Quick install with all install channels and requirements.
08. Main features.
09. Settings and detailed documentation (link to `docs/` instead of long technical dumps).
10. Verified capabilities and limitations (honest status: what is proven, what is manual/UNKNOWN).
11. Other plugins of the sunpole ecosystem (suite table with GitHub and npm links).
12. Authorship, license and contacts: **Anton Magomedov (sunpole)**, MIT, GitHub Issues, Telegram [@SunPole], plugin standard link.

Rules:

- `README.md` is the main English README; `README.ru.md` is a separate Russian README; `README.zh.md` is required when a Chinese translation exists.
- Language versions are kept in sync: same current version, status, install commands, features, limitations and links.
- Target size is 100–150 lines per language; it is a guideline, not a hard limit. Keep the first screen short and readable.
- Move detailed technical material to `docs/` (existing useful documentation must not be lost — move it, do not delete it).
- Do not add unverified capabilities or fabricated numbers; verify install commands against the real plugin.

## 2. Authorship and attribution

- Approved spelling: **Anton Magomedov (sunpole)**. Check README files, `CREDITS.md`, `package.json` (`author`), contacts and documentation.
- Keep third-party authors, contributors, dependency licenses and generated-credit notes unchanged.
- Do not rewrite historical commits, tags or old releases to change authorship.

## 3. GitHub presentation

Every repository keeps the same public surface:

- `README.md` (+ `README.ru.md`, `README.zh.md` when present) per §1.
- `LICENSE` (MIT), `CHANGELOG.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CREDITS.md`, `PUBLISHING.md`.
- `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/bug_report.yml`, `.github/ISSUE_TEMPLATE/feature_request.yml`, `.github/ISSUE_TEMPLATE/config.yml` with Telegram and security links.
- `docs/PLUGIN_STANDARD.md` (byte-identical copy of this file), `docs/MEDIA.md`, `docs/VERIFICATION.md` where the plugin has verification records.
- Repository description = short English benefit statement; homepage = npm package URL; topics include `opencode`, `opencode-plugin`, `opencode-desktop`, `opencode-v2`, `desktop-plugin`, `developer-tools` plus plugin-specific topics.
- GitHub Releases and tags follow `vX.Y.Z`, equal to `package.json` version. GitHub Actions are not required; deterministic tests run locally before release.

## 4. Visual design and media

- Keep the existing visual identity; check every banner/social image is 1280×640 PNG (`docs/assets/*-social.png`).
- Badges use the same order, style and sources in all repositories: npm, license, tests, Telegram.
- Use real OpenCode Desktop screenshots only; never generate fake interface images.
- Do not publish screenshots with personal data, prompts, paths, emails or tokens. Crop without personal data.
- Check every image and link renders (GitHub raw URLs on `main`).
- Social preview is uploaded manually in **Settings → General → Social preview** (`docs/assets/*-social.png`); verify it is set.
- If a suitable real screenshot is missing, keep what exists and record the gap in the report — do not fabricate one.
- `docs/assets/<plugin>-panel-dark.png` — main real screenshot (optionally light); `docs/MEDIA.md` — shot list, file names and 30–45 s video script.
- Optional demo GIF (800 px wide, ≤ 5–6 MB) and video (16:9 1080p/30 fps + vertical 1080×1920 for Shorts/Reels); record real UI, no fabricated metrics.
- Never publish personal paths, chat text, emails, tokens, customer data or fake results. Remove personal local paths from public documentation.

## 5. Install channels (all documented)

Each plugin documents these paths with exact commands:

1. **npm** (recommended): `opencode plugin add <package>@<version>`.
2. **GitHub**: `opencode plugin add github:sunpole/<repo>` or pinned `...#vX.Y.Z`.
3. **Local checkout**: `git clone`, then `./scripts/install.ps1` on Windows or `sh scripts/install.sh` on macOS/Linux; the script copies the plugin package to the OpenCode plugins folder. Do not keep a duplicate `opencode plugin add` entry for the same plugin.
4. **Try without installing**: `opencode-desktop --plugin-dir ./gui` where the plugin has a GUI part; for AB Lab the local path in `plugins` is documented separately because it has server + GUI + CLI/MCP.
5. **CLI/MCP tools** (AB Lab only): `npm install -g opencode-ab-lab@<version>`, `ab-lab --version`, `ab-lab mcp-config`.

Requirements (OpenCode Desktop 2.6.6+, bundled CLI, GUI contract `1.22`, Node.js for AB Lab) must be visible near the install commands.

## 6. npm package rules

- `package.json` is the single version source: `name`, `version`, `description`, `license`, `author`, `repository`, `homepage`, `bugs`, `keywords`, `files`, `engines`, `scripts`.
- Description = one clear English sentence with searchable keywords (what it does + OpenCode Desktop).
- Keywords include `opencode`, `opencode-plugin`, `opencode-desktop`, `opencode-v2`, `desktop-plugin`, `developer-tools` plus domain words.
- `prepublishOnly` / `npm test` runs version validation and tests. No publish without green tests.
- Do not include secrets, personal data, logs or screenshots with private information.
- README changes after an npm release appear on npm only with the next patch release; keep GitHub and npm release states honest.
- Documentation-only updates do not bump package versions and never run `npm publish`.

## 7. Collaboration and community

- `CONTRIBUTING.md` explains development setup, tests, project layout, rules, versioning, PR checklist and contacts.
- `CODE_OF_CONDUCT.md` and `SECURITY.md` apply to every repository; vulnerabilities go through GitHub private vulnerability reporting (or the maintainer privately), never public issues.
- Issue forms + PR template + `config.yml` (Telegram contact link and security policy) are enabled.
- To add co-maintainers/collaborators, the owner invites them in **Settings → Collaborators**; contributions are welcome via forks and pull requests.
- Tests must pass (`npm test`); user-visible changes add a `CHANGELOG.md` section and use `npm run version:sync`.
- Never commit secrets, `.env`, tokens, credentials, private prompts, raw logs or personal data.

## 8. Quality control

Before a documentation commit, check:

- README and Markdown render, section order per §1, language versions are in sync;
- internal and external links and images resolve; no broken anchors;
- install commands match the real package and install scripts;
- `LICENSE`, `CREDITS.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, issue/PR templates, `package.json` are present and consistent;
- no confidential data, tokens, `.env` contents or personal local paths in public files;
- no functional code changes (`git diff --stat` touches only documentation/metadata files);
- `npm test` and `npm run version:check` still pass after the documentation update;
- `git diff` reviewed before commit; each repository gets its own documentation commit; push without force; verify local and remote match; stop and report if concurrent changes are found.

## 9. AB Lab: implemented vs vision

Owner-approved vision: **A** — standard OpenCode configuration; **B** — optimized OpenCode configuration (plugins, libraries, agent settings, models, context management and proven optimizations). The long-term goal is to compare A and B, measure token spend, cost and speed, evaluate result quality, switch configurations, apply proven optimizations and gradually develop the recommended profile B. This vision is not a claim that every part is already implemented. Public documentation must separate implemented features, verified results and roadmap plans.

## 10. Release checklist

- [ ] Tests pass (`npm test` / `npm run version:check`).
- [ ] `CHANGELOG.md` has a top section; version is synced (`npm run version:sync`).
- [ ] `npm pack --dry-run` looks correct (no private/test files unexpectedly).
- [ ] `main` and annotated tag `vX.Y.Z` are pushed; GitHub Release is published.
- [ ] `npm publish --access public` is completed by the owner (2FA in browser).
- [ ] `npm view <package> version` equals the release.
- [ ] Profile updated (`opencode plugin add <package>@<version>` or `opencode plugin update`), location reloaded, `opencode plugin list` shows the version.
- [ ] `PUBLISHING.md`, `docs/VERIFICATION.md`/README status reflect the actual state.
- [ ] Social preview and, when available, real screenshots/GIF/video are updated.
- [ ] `docs/PLUGIN_STANDARD.md` matches the canonical `AI\docs\PLUGIN_STANDARD.md`.

Contacts: **GitHub Issues** in the relevant repository · **Telegram:** [@SunPole](https://t.me/SunPole) · **Author and maintainer:** **Anton Magomedov (sunpole)**, [@sunpole](https://github.com/sunpole).
