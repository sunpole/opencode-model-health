# Media assets — Model Health

Already captured and used in README: `docs/assets/model-health-panel-dark.png` (real OpenCode Desktop 2.6.6, dark theme).
Social banner captured: `docs/assets/model-health-social.png` (1280×640 PNG, generated background + exact text; upload in GitHub Settings → Social preview).

These assets are for GitHub README, npm page and social previews. Screenshots/demo GIFs must be captured from the real plugin in OpenCode Desktop 2.6.6; do not generate fake UI screenshots with AI. Prompts, project names, tokens and personal paths must be removed.

## Needed files

| File | Size / format | What to show |
|---|---|---|
| `docs/assets/model-health-panel-light.png` | 1200×800 PNG, light theme | The Model Health side panel: current model, health status, prices and available models from the live catalog. Crop to the panel/app window; no personal chat text. |
| `docs/assets/model-health-panel-dark.png` | 1200×800 PNG, dark theme | Same panel in dark theme; shows the persistent side panel and readable unknown-price `—` state. |
| `docs/assets/model-health-social.png` | 1280×640 PNG | Text-only banner for GitHub social preview: title «Model Health», subtitle «OpenCode Desktop plugin — live model health, prices and availability», MIT / unofficial. Can be AI-generated as a clean typography/abstract background; no fake UI. |
| `docs/assets/model-health-demo.gif` | 800 px wide, ≤ 5 MB, 8–12 s | Real screen capture: open the Model Health side panel from the header, show prices/availability, switch model and show feedback. Use ScreenToGif/ShareX/OBS; no audio needed. |

## 30–45 s video script

1. 0–4 s — hook: «Is this model available, and how much does it cost right now?»
2. 4–12 s — open the side panel in OpenCode Desktop; point to model health and prices.
3. 12–25 s — show unknown price as `—`, then switch to an available model with the requested reasoning variant; show honest feedback.
4. 25–35 s — show that a failed/malformed status API does not erase the last known data.
5. 35–45 s — install command `opencode plugin add opencode-model-health@1.3.3`, MIT/unofficial note; honest limits: no guarantee of provider availability.

Record 16:9 1080p/30 fps for GitHub/YouTube (captions in English); if making a vertical short, re-record or reframe at 1080×1920 and keep the same 5 beats.
