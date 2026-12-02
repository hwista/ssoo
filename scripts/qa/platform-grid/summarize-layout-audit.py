"""Inventory fresh evidence and layout observations; never turn geometry into usability PASS."""
import json
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'output/playwright/grid-rework-20261118/baseline')
batches = json.loads((root / 'batches.json').read_text())
records, missing, issues = [], [], []
for batch in batches:
    log = Path(batch['file']).with_suffix('.log')
    try:
        raw = log.read_text()
        result = json.loads(raw.split('### Result\n', 1)[1].split('\n### ', 1)[0])
    except (OSError, ValueError, IndexError):
        missing.append(batch['file'])
        continue
    for record in result.get('results', []):
        layout = record.get('layout')
        row = {'app': batch['app'], 'id': record['id'], 'width': record['width'], 'log': str(log),
               'mode': record.get('classification', record.get('mode', 'read-response-fixture' if record.get('readResponseFixture') else 'actual-api')),
               'captured': bool(layout), 'error': record.get('error'), 'visualReview': 'pending',
               'events': record.get('events', [e for e in result.get('events', []) if e.get('id', e.get('case')) == record['id']])}
        if layout:
            first = layout['first']
            row.update({'screenshot': layout['firstScreenshot'], 'grids': [g['id'] for g in first['grids']], 'tables': len(first['tables'])})
            observations = []
            for grid in first['grids']:
                if grid['rows']:
                    first_row = grid['rows'][0]
                    if first_row['card'] and first_row['rect']['height'] > 280:
                        observations.append({'kind': 'long-mobile-card', 'grid': grid['id'], 'height': first_row['rect']['height']})
                    if first_row['rect']['y'] > first['viewport']['height'] * .6:
                        observations.append({'kind': 'data-low-in-first-screen', 'grid': grid['id'], 'top': first_row['rect']['y']})
                if grid['footer'] and grid['footer']['bottom'] > first['viewport']['height']:
                    observations.append({'kind': 'footer-below-viewport', 'grid': grid['id'], 'bottom': grid['footer']['bottom']})
            for motion in layout['motions']:
                before = {g['id']: g for g in motion['before']['grids']}
                for grid in motion['after']['grids']:
                    if grid['id'] not in before:
                        continue
                    old, new = before[grid['id']]['rect'], grid['rect']
                    delta_y, delta_height = round(new['y']-old['y'], 1), round(new['height']-old['height'], 1)
                    if abs(delta_y) > 3 or abs(delta_height) > 3:
                        observations.append({'kind': 'wheel-moves-or-resizes-grid', 'grid': grid['id'], 'deltaY': delta_y, 'deltaHeight': delta_height})
            row['observations'] = observations
        records.append(row)
        if row['error'] or not layout:
            issues.append({'id': record['id'], 'width': record['width'], 'error': row['error']})
report = {'status': 'EVIDENCE_CAPTURE_NOT_USABILITY_ACCEPTANCE', 'expectedVisits': sum(b['count'] for b in batches),
          'recordedVisits': len(records), 'capturedVisits': sum(r['captured'] for r in records),
          'missingBatches': missing, 'blocked': issues, 'records': records}
(root / 'coverage.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
print(json.dumps({k:v for k,v in report.items() if k!='records'}, ensure_ascii=False, indent=2))
