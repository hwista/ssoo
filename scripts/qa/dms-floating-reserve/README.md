# DMS floating action space regression

This isolated fixture mounts the source `SsooAppFrame`, `FloatingAssistantButton`, `useFloatingButtonDrag`, visibility resolver, `CommentInput`, and the original internal `UserSettingsSurface`. The build plugin exports the latter only in memory; it does not edit production sources. Account values and callbacks are controlled locally. All non-fixture network requests are blocked. This does not prove authentication wiring, deployed DMS routes, AI responses, or business persistence.

From the repository root, use a unique run ID for each run. The driver rejects unsafe IDs and refuses to overwrite existing step logs. Existing evidence must not be deleted to repeat a test.

```sh
export SSOO_QA_RUN_ID=review-unique-id
export SSOO_QA_OUTPUT="$PWD/output/checkpoints/dms-floating-reserve-$SSOO_QA_RUN_ID"
export PLAYWRIGHT_CLI=/absolute/path/to/playwright-cli.js
export PLAYWRIGHT_CONFIG=/absolute/path/to/playwright.config.json
node scripts/qa/dms-floating-reserve/build.cjs
node apps/web/dms/node_modules/tailwindcss/lib/cli.js \
  -c scripts/qa/dms-floating-reserve/tailwind.config.cjs \
  -i packages/web-shell/src/styles/ssoo-global.css \
  -o "$SSOO_QA_OUTPUT/fixture.css"
node --test apps/web/dms/scripts/validate-floating-assistant-visibility.test.mjs
python3 scripts/qa/dms-floating-reserve/cli.py open open
python3 scripts/qa/dms-floating-reserve/cli.py install install
python3 scripts/qa/dms-floating-reserve/test.py
python3 scripts/qa/dms-floating-reserve/cli.py close close
```

If a test fails, preserve its output and close that run's exact browser session. The fixture uses the repository's installed esbuild 0.25.12; no package installation is performed. Browser configuration must select the installed Chromium and Korean font configuration used by the review environment.

The full run checks PC 1440×1000, mobile 390×844, and low-height 1440×600. It separates default-position hit tests, body scroll, route/capability visibility, default-off behavior, drag, snap, and click suppression. Read the saved PNGs directly before accepting visual usability. A user-dragged button may overlap content; the reservation protects the default position without changing drag ownership.

For resize and runner-isolation smoke, choose another unique `SSOO_QA_RUN_ID`, build JS/CSS into its output directory with the same commands, then run `python3 scripts/qa/dms-floating-reserve/resize-smoke.py`. This script opens and closes its own session. Artifacts live in `output/playwright/dms-floating-reserve-<run-id>`, private CLI logs in `output/private/dms-floating-reserve-<run-id>`.
