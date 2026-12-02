"""Materialize playwright-cli run-code files; does not open a browser."""
import json
from pathlib import Path
out = Path('output/playwright/platform-grid-standard-20261113/pms')
(out/'final').mkdir(exist_ok=True)
manifest = json.loads((out/'run-manifest.json').read_text())
runner = Path('scripts/qa/platform-grid/pms-browser-runner.js').read_text().replace("const out = 'output/playwright/platform-grid-standard-20261113/pms';", "const out = 'output/playwright/platform-grid-standard-20261113/pms/final';")
for mode in ['real','fixture']:
    for width in manifest['widths']:
        for index in range(0,len(manifest[mode]),3):
            (out/f'final-{mode}-{width}-{index}.js').write_text(runner.replace('__CASES__',json.dumps(manifest[mode][index:index+3],ensure_ascii=False)).replace('__WIDTH__',str(width)))
runner = Path('scripts/qa/platform-grid/pms-dialog-runner.js').read_text().replace('20261113/pms/dialog-','20261113/pms/final/dialog-')
cases = json.loads(Path('scripts/qa/platform-grid/pms-dialog-cases.json').read_text())
for width in manifest['widths']:
    for index in range(0,len(cases),3):
        (out/f'final-dialog-{width}-{index}.js').write_text(runner.replace('__CASES__',json.dumps(cases[index:index+3],ensure_ascii=False)).replace('__WIDTH__',str(width)))
print('Prepared final PMS CLI runners: 60 route visits, 46 dialog open/cancel actions.')
