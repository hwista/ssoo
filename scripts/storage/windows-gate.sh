#!/usr/bin/env bash
# A Windows-owned marker survives WSL shutdown; never start a managed job during compaction.
storage_windows_gate() {
  local ps=/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe
  if [[ -x "$ps" ]] && grep -qi microsoft /proc/sys/kernel/osrelease; then
    local status=0
    "$ps" -NoProfile -NonInteractive -Command 'if (Test-Path "$env:LOCALAPPDATA\SSOO\Storage\maintenance.json") { Write-Error "SSOO Windows storage maintenance is active or requires recovery"; exit 75 }' || status=$?
    if [[ "$status" -eq 75 || ( "$status" -ne 0 && -z "${SSOO_WINDOWS_STORAGE_DIR:-}" ) ]]; then return "$status"; fi
    if [[ "$status" -ne 0 ]]; then
      node "$(dirname "${BASH_SOURCE[0]}")/windows-mounted.mjs"
    fi
  fi
}
