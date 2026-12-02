#!/usr/bin/env bash
# Reuse an already authenticated dedicated playwright-cli session.
# The caller supplies the installed CLI path; this script installs nothing.
set -eu

bms_qa_cli=${1:?Usage: bms-run-batches.sh CLI RUN_DIRECTORY [SESSION]}
bms_qa_run=${2:?Provide the generated runner directory}
bms_qa_session=${3:-gridstandard-bms}

for bms_qa_phase in actual fixture; do
  for bms_qa_width in 1440 390; do
    for bms_qa_runner in "$bms_qa_run/$bms_qa_phase-$bms_qa_width-"*.js; do
      [ -f "$bms_qa_runner" ] || continue
      "$bms_qa_cli" -s="$bms_qa_session" run-code --filename="$bms_qa_runner" > "${bms_qa_runner%.js}-final.log"
      printf 'BMS browser batch completed: %s\n' "$(basename "$bms_qa_runner")"
    done
  done
done

node scripts/qa/platform-grid/bms-summarize-results.cjs "$bms_qa_run"
