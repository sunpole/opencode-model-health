# Model Health — post-fix staging audit

> **Historical document.** This audit describes the v1.2.1 staging snapshot. The repository is now public (MIT),
> releases `v1.3.0`/`v1.3.1` are published on GitHub; see `CHANGELOG.md` and `PUBLISHING.md` for the current state.

Reviewed 2026-12-21. The staging package is version 1.2.1; the installed v1.2.0 plugin has not yet been updated. This is a static/code-and-mock review, not a security certification or full OpenCode Desktop integration test.

## Findings addressed in staging

1. **Remote object keys:** `components` and model `breakdown` dictionaries, including the demo copy, now use null prototypes. Regression test covers `__proto__` and `constructor` keys.
2. **Repeated alerts without incident IDs:** a degraded state now alerts once per continuous failure, independent of `updatedAt` buckets. Recovery clears the alert key and rearms later alerts. Regression test covers a failure spanning 15 minutes and a subsequent recovery/new failure.
3. **Static and potentially stale claims:** removed hard-coded monthly limits, request estimates, benchmark values, and subjective model-quality/price claims from the UI/locales and README. Prices still come from `/api/model`. Preferred model order remains curated and is explicitly described as advisory.
4. **Static catalog allowlist:** replacement and “other Go models” visibility now requires the live model catalog; enabled Go models newly returned by the catalog are included. Regression test covers a model absent from the old static list.
5. **No automated tests:** added four portable mock regression tests for hostile keys/demo rendering, alert dedupe/rearm, dynamic catalog entries, and preservation of a supported reasoning variant when switching.

## Checks run

- `node --check gui/init.js` and `node --check test-model-health.js`: passed.
- Both locale files parse and have matching 99 keys.
- `npm test`: all 4 tests pass.
- `npm pack --dry-run --json`: expected package contents verified (rerun after any edits).
- Read-only request to `https://status.opencode.ai/api/status` succeeded on 2026-12-21; the JSON shape matched the parser's expected `components` / `breakdown` / `incidents` structure. This did not test plugin rendering or host service behavior.
- `npm view opencode-model-health name version --json` returned 404 on 2026-12-21. Recheck availability immediately before release.

## Remaining pre-release checks

- Manually test reload/permission prompt, header chip, popover/dialog, network error/stale display, alert/recovery, demo switch, model switching, and model badges in the target OpenCode Desktop version.
- Contract `1.22` and the public status/API catalog are experimental/external dependencies; verify against the exact release being targeted.
- The recommendation precedence (`PEERS` / `GO_ORDER`) is still maintained manually. It makes no quality or price guarantee; verify it or revise it before publication.
- Choose license and maintainer identity; add repository URL after the GitHub repo exists.

## Scope

The tested v1.2.1 source, manifest version, locales, README, and changelog have now been copied into the installed plugin folder. Full Desktop integration/manual UI validation is still pending. No `git init`, commit, GitHub push, or npm publish has been performed.