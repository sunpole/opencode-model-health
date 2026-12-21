# Publication checklist — Model Health

This folder is a review/staging copy. Nothing has been pushed to GitHub or published to npm.

- [ ] Review the v1.3.1 diff and `AUDIT.md`.
- [ ] Run `npm test` and `npm pack --dry-run --json` after final edits.
- [ ] Manually test the GUI on the intended OpenCode Desktop version, including granting `network`, status failure/recovery, demo mode, and actual model switching.
- [ ] Recheck the curated replacement order and confirm it is presented as advisory, not a benchmark-backed ranking.
- [ ] Select a license and confirm maintainer/author details. No `LICENSE` is included until the owner chooses one.
- [x] Create the GitHub repository and add its URL to `package.json` (`https://github.com/sunpole/opencode-model-health`, private).
- [ ] Recheck npm name availability and version immediately before publishing. The name `opencode-model-health` returned 404 during preparation on 2026-12-21; availability can change.
- [ ] Obtain explicit owner approval before any GitHub push or `npm publish`.
- [ ] After publication, test-install the exact npm version in a clean OpenCode profile and verify `Settings → Extensions → Plugins`.

## Suggested release flow (manual, after explicit approval)

1. Create a GitHub repository and push the reviewed staging folder.
2. From this folder, run `npm test` and `npm pack --dry-run --json`.
3. Sign in to npm using the owner's own account; never share credentials in chat.
4. Only after explicit owner approval, publish with `npm publish --access public` (if the account/package settings require it).
5. Verify the published version with `npm view opencode-model-health version` and install the exact package in a clean OpenCode profile.

## Install command after successful publication

```sh
opencode plugin add opencode-model-health@1.3.1
```