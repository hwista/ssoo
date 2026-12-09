# Template picker action regression

The source `TemplatePickerDialog` is mounted with a controlled original template object. Editor consumers opt into `템플릿 적용`; the viewer omits the optional prop to verify the compatible `미리보기` default. Both must pass the exact original object to `onSelectTemplate` without calling the creation callback. No deployed document editor, AI generation, lease, or persistence is exercised.

Run from repository root with a fresh safe run ID:

```sh
export SSOO_QA_RUN_ID=unique-review-id
export SSOO_QA_OUTPUT="$PWD/output/checkpoints/dms-template-actions-$SSOO_QA_RUN_ID"
export PLAYWRIGHT_CLI=/absolute/path/to/playwright-cli.js
export PLAYWRIGHT_CONFIG=/absolute/path/to/playwright.config.json
node scripts/qa/dms-template-actions/build.cjs
python3 scripts/qa/dms-template-actions/test.py
```

The build uses the installed esbuild 0.25.12 and existing Tailwind preset; no dependency installation occurs. The browser configuration must select the existing Chromium and Korean fonts. Only the isolated fixture origin is served; other requests are blocked. Private logs and screenshots are separated by run ID under `output/private` and `output/playwright`. Existing step logs are never overwritten. Test viewports are 1440×1000, 390×844, and 1440×600. Read the originals directly; automated checks alone are not visual acceptance. The runner closes its own session in `finally`.

## Viewer preview return

With the same freshly built bundle and a unique run ID, run `python3 scripts/qa/dms-template-actions/return-test.py`. This mounts the actual viewer hook, picker and readonly preview together. A real QueryClient is seeded with two isolated templates; no API, lease or stored document is created. At 1440×1000, 390×844, 1440×600 and 390×568 it verifies that the picker remains mounted and inaccessible behind the preview, the preview alone owns keyboard focus, and Escape returns to the same B-row button with its query and scroll position preserved. The lowest mobile viewport also checks explicit close and outside click. Picker cancellation returns to its entry button. The creation callback still closes the picker and passes the original source content to isolated callback spies; it does not execute AI or persistence. The action-label regression above remains separate and unchanged.
