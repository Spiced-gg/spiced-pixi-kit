# Changelog

## 0.1.0 (2026-12-14)

First release.

- Carries `@spiced-gg/dev-tools` 0.1.0 in `tools/` (serve, preflight, pack, mock SDK), checked against npm by `scripts/pin-check.mjs`.
- `example/`: a bare-bones SDK demo, a PixiJS 8.23.0 application under one panel of buttons, built with Vite 8.4.2 and set up from create-pixi.js's Vite template. A button per SDK call prints each result; with the self-test it calls all 20 members of the spiced.gg SDK through `src/spiced/sdk.js`, typed with `@spiced-gg/sdk-types` 1.0.0, signed in or as a guest.
- `?selftest=1` calls every SDK member against the mock and shows a pass count.
- `examples/`: `platform.json` with the example's remote-config key, and an anti-cheat manifest.
- `templates/`: scope card, playtest notes, five-beat gameplay short (CC0).
- CI: pin check, type check, SDK member coverage, build, preflight, pack, and the self-test in headless Chromium, signed in and as a guest, plus a press of the demo's Submit score button.
