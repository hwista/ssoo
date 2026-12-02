#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mode="${1:-check}"
runtime_node="${2:-$(command -v node)}"
export SSOO_WINDOWS_STORAGE_DIR="${3:-${SSOO_WINDOWS_STORAGE_DIR:-}}"
export PATH="$(dirname "$runtime_node"):$PATH"
[[ "$mode" == check || "$mode" == enroll ]] || exit 64
[[ -x "$runtime_node" && -n "$SSOO_WINDOWS_STORAGE_DIR" ]] || exit 64
# Direct C: verification avoids a Windows->WSL->PowerShell interop round trip.
"$runtime_node" scripts/storage/windows-mounted.mjs
exec 9>/tmp/ssoo-app-runtime.lock
flock -n 9 || exit 75
"$runtime_node" scripts/storage/windows-mounted.mjs
exec "$runtime_node" scripts/storage/runtime-recovery.mjs "$mode"
