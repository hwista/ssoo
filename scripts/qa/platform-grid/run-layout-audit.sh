#!/usr/bin/env bash
set -u
audit_app="$1"
audit_root="${2:-output/playwright/grid-rework-20261118/baseline}"
audit_session="${3:-grid-rework}"
audit_cli="${SSOO_GRID_QA_CLI:-/home/a0122024330/.codex/skills/playwright/scripts/playwright_cli.sh}"
while IFS= read -r audit_file; do
  audit_log="${audit_file%.js}.log"
  if test -s "$audit_log" && rg -q '^### Result' "$audit_log"; then
    printf 'Recorded %s\n' "$audit_file"
    continue
  fi
  printf 'Inspecting %s\n' "$audit_file"
  "$audit_cli" -s="$audit_session" run-code --filename="$audit_file" > "$audit_log" 2>&1
  audit_status=$?
  printf 'CLI exit %s: %s\n' "$audit_status" "$audit_file"
  if ! python3 - "$audit_log" <<'PY'
import json,sys
text=open(sys.argv[1]).read()
try:
    data=json.loads(text.split('### Result\n',1)[1].split('\n### ',1)[0])
    rows=data['results']
    missing=[r.get('id') for r in rows if not r.get('layout')]
    print('Captured',len(rows)-len(missing),'of',len(rows),'layout states; missing:',missing)
    sys.exit(1 if missing else 0)
except (ValueError,KeyError,IndexError):
    print('No structured layout result; retain the log and investigate')
    sys.exit(1)
PY
  then
    exit 20
  fi
done < <(python3 - "$audit_root/batches.json" "$audit_app" <<'PY'
import json,sys
for batch in json.load(open(sys.argv[1])):
    if batch['app']==sys.argv[2]: print(batch['file'])
PY
)
