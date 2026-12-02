"""Summarize only final PMS browser evidence. Does not contact the service."""
import json
from pathlib import Path
OUT = Path('output/playwright/platform-grid-standard-20261113/pms')
records, events = [], []
for path in [*sorted(OUT.glob('final-*.json')),*sorted(OUT.glob('correction-*.json')),*sorted(OUT.glob('import-final-*.json'))]:
    data = json.loads(path.read_text())
    if 'results' not in data:
        continue
    for record in data['results']:
        record['evidenceFile'] = str(path)
        records.append(record)
    events.extend(data.get('events', []))
rows = {(r['id'], r['width']): r for r in records if 'measure' in r}
mapping = {
'pms-menu':('pms-menu',0,None), 'pms-roles':('pms-roles',0,None),
'pms-import-file-mapping':('pms-import-file-fixture',0,None), 'pms-import-file-preview':('pms-import-file-fixture',1,None),
'pms-template-deliverable-items':('pms-templates-deliverables-fixture',0,None), 'pms-template-condition-items':('pms-templates-conditions-fixture',0,None),
'pms-task-effort-rows':('pms-tasks-fixture',1,'QA 표시 전용 공수 기록'), 'pms-task-editable-rows':('pms-tasks-fixture',2,'QA-TASK-1.1'), 'pms-wbs-hierarchy':('pms-tasks-fixture',0,'QA-WBS-1.1'),
'pms-milestone-rows':('pms-milestones-fixture',1,'QA-MS-1'), 'pms-objective-hierarchy':('pms-milestones-fixture',0,'QA-OBJ-1.1'),
'pms-legacy-issue':('pms-controls-fixture',5,'QA-LEGACY-1'), 'pms-canonical-issue':('pms-controls-fixture',0,'QA-ISSUE-1'),
'pms-requirement':('pms-controls-fixture',1,'QA-REQ-1'), 'pms-risk':('pms-controls-fixture',2,'QA-RISK-1'), 'pms-change':('pms-controls-fixture',3,'QA-CHANGE-1'), 'pms-event':('pms-controls-fixture',4,'QA-EVENT-1'),
'pms-deliverable-rows':('pms-deliverables-fixture',0,'QA-DLV-1'), 'pms-review-pmr-prr-ledger':('pms-review-fixture',0,'PMR/PRR approval_requested'),
'pms-review-launch-feedback':('pms-review-fixture',1,'QA 표시 전용 런칭 피드백'), 'pms-review-event-list':('pms-review-fixture',2,'QA 표시 전용 리뷰 이벤트'), 'pms-review-feedback-queue':('pms-review-fixture',3,'QA 표시 전용 런칭 피드백'),
}
source = json.loads(Path('scripts/qa/platform-grid/pms-retained-table-cases.json').read_text())
coverage = []
for table in source['tables']:
    case, index, marker = mapping[table['case']]
    item = {**table, 'evidence': []}
    for width in [1440,390]:
        record = rows.get((case,width))
        if not record:
            item['evidence'].append({'width':width,'status':'NOT_RUN'})
            continue
        mode = 'mobile-owner-cards' if width==390 and marker else 'table'
        if mode=='table':
            actual = record['measure']['tables'][index]
            evidence = {'headers':[h['text'] for h in actual['headers']], 'rowCount':len(actual['rows']), 'screenshot':next((p for p in record['screenshots'] if p.endswith(f'-table-{index}.png')),None)}
            passed = evidence['rowCount']>0 and bool(evidence['screenshot'])
        else:
            cards = [c for c in record.get('ownerCards',[]) if marker in c.get('text','')]
            paths = [p for p in record['screenshots'] if '-card-' in p]
            evidence = {'marker':marker,'matchedCardCount':len(cards),'screenshotCandidates':paths,'bodyMarkerPresent':marker in record.get('snapshot','')}
            passed = len(cards)>0
        item['evidence'].append({'width':width,'mode':mode,'case':case,'sourceResult':record['evidenceFile'],'status':'PASS' if passed and record['status']=='measured' else 'FAIL',**evidence})
    item['executionStatus']='PASS' if all(e['status']=='PASS' for e in item['evidence']) else 'INCOMPLETE'
    coverage.append(item)
noise=[e for e in events if e.get('kind')=='request-failed' and e.get('duringNavigation') and e.get('url','').endswith('/api/notifications/events') and e.get('reason')=='net::ERR_ABORTED']
meaningful=[e for e in events if e not in noise]
grids={}
for r in rows.values():
    for g in r['measure']['grids']:
        entry=grids.setdefault(g['id'],{'populated':False,'cases':[]});entry['populated'] |= bool(g['rows'] or g['cards']);entry['cases'].append({'id':r['id'],'width':r['width'],'mode':r['mode'],'rows':len(g['rows']),'cards':len(g['cards'])})
summary={'screenVisits':sum('measure' in r for r in records),'dialogActions':sum(len(r.get('dialogs',[])) for r in records),'gridContracts':len(grids),'populatedGridContracts':sum(g['populated'] for g in grids.values()),'gridCoverage':grids,'rows':len(rows),'failedCases':[{'id':r['id'],'width':r['width'],'status':r['status'],'error':r.get('error'),'failedAssertions':[a for a in r.get('assertions',[]) if not a['pass']]} for r in records if r['status']!='measured'], 'navigationSseAborts':len(noise),'errors':meaningful, 'sourceTables':len(coverage),'tablesPassed':sum(t['executionStatus']=='PASS' for t in coverage),'tables':coverage,'caveats':['Fixtures verify deployed owner UI with browser-only responses; no business write or backend authorization success is claimed.','PASS requires rows/cards and assertions, and is supplemented by direct PNG review.']}
(OUT/'final-coverage-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in summary.items() if k not in ['tables','gridCoverage']},ensure_ascii=False,indent=2))
