# Model Health

See the live health, prices and availability of AI models in a persistent OpenCode Desktop side panel — and switch to a working model without leaving the chat. It is an unofficial GUI plugin for OpenCode Desktop (GUI contract `1.22`, developed against Desktop 2.6.6); OpenCode Desktop is developed by the OpenCode team ([opencode.ai](https://opencode.ai)), and this plugin is not affiliated with or endorsed by it.

[![npm](https://img.shields.io/npm/v/opencode-model-health.svg)](https://www.npmjs.com/package/opencode-model-health) [![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-21%2F21-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

**English** · [Русский](README.ru.md)

![Model Health side panel in OpenCode Desktop 2.6.6](https://raw.githubusercontent.com/sunpole/opencode-model-health/main/docs/assets/model-health-panel-dark.png)

*Model Health side panel in OpenCode Desktop 2.6.6 (dark theme).*

## Why use it

- See the live health, prices and availability of OpenCode models in a persistent side panel.
- Works with any connected provider: OpenCode Go and OpenCode use the live `status.opencode.ai` feed; CommandCode, OpenAI, Google and others show their active catalog models, prices and in-provider switching.
- Switch only to models that are actually available; unknown prices are shown as `—`, never as `$0`.
- Avoid false success: the selected reasoning variant and rapid switching races are verified; a malformed API response keeps the last known status.

## Quick start

Requires OpenCode Desktop 2.6.6+ and its bundled CLI (`opencode` 2.6.6+).

```sh
opencode plugin add opencode-model-health@1.3.5     # from npm (latest 1.3.5)
opencode plugin add github:sunpole/opencode-model-health   # or directly from GitHub
```

Pin a GitHub release: `opencode plugin add github:sunpole/opencode-model-health#v1.3.5`.

OpenCode Desktop asks you to approve the plugin on first launch (it requests the `network` capability for `https://status.opencode.ai/api/status`). Manage or reload it in **Settings → Extensions → Plugins**.

> If `opencode plugin add` says "Plugin package has no server, GUI, or TUI entrypoint", your `opencode` CLI is older than 2.6.6. Use the CLI bundled with OpenCode Desktop 2.6.6+ (on Windows: `%LOCALAPPDATA%\Programs\ai.opencode.desktop\opencode-cli.exe`) or the local install below.

Local install (any OpenCode Desktop 2.6.x):

```powershell
git clone https://github.com/sunpole/opencode-model-health.git
cd opencode-model-health
./scripts/install.ps1        # Windows
```

```sh
git clone https://github.com/sunpole/opencode-model-health.git
cd opencode-model-health
sh scripts/install.sh        # macOS / Linux
```

The script copies the plugin to `~/.config/opencode/plugins/model-health` (`%USERPROFILE%\.config\opencode\plugins\model-health` on Windows), where OpenCode Desktop discovers it automatically. Remove it with `-Uninstall` (PowerShell) or `--uninstall` (sh). Try without installing: `opencode-desktop --plugin-dir ./gui`.

## Features

- **Model status side panel** (`AddPanel`, right side area): opens automatically at launch and in a new session, persists across restarts; it reopens if the host restores the layout after the plugin. If you close the tab manually it stays closed for the current run; in a narrow window auto-open is disabled and the panel is available from the "More" menu.
- **Chat header indicator**: dot + short model name + status — `DeepSeek 1214 · OK`, red `сбой` with a one-click switch button to the best live alternative, yellow checking state, grey "no public status", green `в каталоге` for connected providers without a public feed; the `compact` header shows only `OK` / `сбой` / `в каталоге`.
- **Panel contents**: plan status (OpenCode Go / Pay-as-you-go / Free models) and update time; current model, failure reason and speed (`time to first token · tok/s`); a "What to switch to" block with three recommendations; tracked OpenCode models with statuses, speed and switch buttons; expandable enabled OpenCode Go models; for providers without a public status — provider header, current price and the rest of the active catalog with switch buttons; Refresh and "Open status.opencode.ai" buttons.
- **Price difference per model**: `request ±N% · reply ±N% · cache ±N%` relative to the current model (per 1M tokens, cache read); more expensive is red, cheaper is green, the same price is muted `0%`; the current model card shows absolute prices and a legend. Prices come from the server `/api/model` catalog; unknown or invalid values are shown as `—` and never treated as free (`$0`).
- **Notifications**: a toast with "→ <model>" and "Details" buttons plus a system notification when the current model fails (once per continuous outage), and a "works again" toast on recovery. Degraded OpenCode Go / PAYG / Free models get a "сбой" badge via `Models.SetBadges`.
- **Switching** (`Composer.SetModel`): keeps the selected reasoning variant (for example `max`) when the target model has it, otherwise uses its default; the result is verified through `Composer.Model()` (provider, model, variant) and stale checks are cancelled.
- **Commands**: `/modelstatus` opens the panel; command palette — open panel, refresh, hide/show header indicator (`Store` → `visible`), and "demo failure (check)" for the red indicator and replacement flow without waiting for a real incident (it changes no real data).

## Settings and detailed documentation

The panel has no separate settings page: use **Settings → Extensions → Plugins** to reload or disable it, and the command palette for show/hide and refresh. Data source: public `GET https://status.opencode.ai/api/status` (no authorization), polled every 60 s in the active window, 30 s while the current model is failing, 300 s in a hidden window, with a 120 → 240 → 300 s backoff on network errors. Plugin files: `gui/plugin.toml` (manifest, `contract = "1.22"`, `capabilities = ["network"]`, stores `visible`, `alerted`), `gui/init.js`, `gui/locales/{ru,en}.json`.

- Media and screenshots: [docs/MEDIA.md](docs/MEDIA.md)
- Contributing, versioning and manual UI checklist: [CONTRIBUTING.md](CONTRIBUTING.md)
- Release checklist: [PUBLISHING.md](PUBLISHING.md) · Historical audit of 1.2.1: [AUDIT.md](AUDIT.md)
- Disable: toggle in Settings → Extensions → Plugins or add `"-model-health"` to `plugins` in `~/.config/opencode/opencode.jsonc`.

## Verified capabilities and limitations

**Status:** public repository, version 1.3.5, MIT License. npm `latest` is 1.3.5 (2026-12-25). Automated tests: 21/21 pass (`npm test`). The plugin is installed in the maintainer's OpenCode profile; live visual confirmation in OpenCode Desktop 2.6.7 passed on 2026-12-25 (CommandCode catalog chip/panel, prices and provider model switcher).

- Health indicators come from the public status API, model availability from the current OpenCode catalog and prices from `/api/model`; models without a published status are marked as unverified.
- Replacement order for some models is curated manually; it is not an automatic quality rating or a guarantee of the best replacement. When a whole plan is failing, unverified models are not offered as "live" alternatives.
- The plugin does not show static limit estimates, request counts or benchmarks: such values change and must not be read as current guarantees. Check availability and price in OpenCode before switching.
- Real behavior depends on the OpenCode Desktop host (contract `1.22`); the live checks listed above are the current evidence, and newer host versions are not yet verified.

## Other sunpole plugins

| Plugin | What it does | GitHub | npm |
|---|---|---|---|
| **Model Health** | Live model health, prices and availability in an OpenCode Desktop side panel | [sunpole/opencode-model-health](https://github.com/sunpole/opencode-model-health) | [opencode-model-health](https://www.npmjs.com/package/opencode-model-health) |
| **Go Usage Pin** | Pinned usage limits bar (OpenCode Go / CommandCode / ChatGPT via the official Codex CLI) with accurate threshold alerts | [sunpole/opencode-go-usage-pin](https://github.com/sunpole/opencode-go-usage-pin) | [opencode-go-usage-pin](https://www.npmjs.com/package/opencode-go-usage-pin) |
| **AB Lab** | A/B measurement of OpenCode optimization plugins on real projects: local logs, AI-readable report, CLI and MCP | [sunpole/opencode-ab-lab](https://github.com/sunpole/opencode-ab-lab) | [opencode-ab-lab](https://www.npmjs.com/package/opencode-ab-lab) |
| **Prompt Fixer** | Proofreads Russian, English and Chinese prompts before sending: typos, keyboard layout, spacing and punctuation, with a review panel | [sunpole/opencode-prompt-fixer](https://github.com/sunpole/opencode-prompt-fixer) | [opencode-prompt-fixer](https://www.npmjs.com/package/opencode-prompt-fixer) |

## Authorship, license and contacts

- **Author and maintainer:** **Anton Magomedov (sunpole)** — [@sunpole](https://github.com/sunpole).
- **License:** [MIT](LICENSE). **Credits:** [CREDITS.md](CREDITS.md) — developed with the help of **DeepSeek V4.1 Flash 1214 (Max)** (`deepseek-v4.1-flash`, reasoning effort `max`).
- **Contacts:** GitHub Issues in this repository · Telegram [@SunPole](https://t.me/SunPole).
- **Contributing and security:** [CONTRIBUTING.md](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md).
- [Plugin standard](docs/PLUGIN_STANDARD.md) v2.0.
