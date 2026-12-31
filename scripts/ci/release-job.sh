#!/usr/bin/env bash
# Invoked under the host-wide run-app-job lock. No host Node installation required.
set -euo pipefail
umask 077
job="${1:?job required}"
: "${APP_DIR:?}" "${CI_COMMIT_SHA:?}" "${CI_PIPELINE_ID:?}"
[[ "$CI_COMMIT_SHA" =~ ^[a-f0-9]{40}$ && "$CI_PIPELINE_ID" =~ ^[0-9]+$ ]] || exit 2
release_root="${CI_RELEASE_STATE_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/ssoo/releases}"
[[ "$release_root" == /* && "$release_root" != / && "$release_root" != *:* ]] || exit 2
release_dir="$release_root/$CI_PIPELINE_ID-$CI_COMMIT_SHA"
mkdir -p "$release_dir"
node_image="${CI_NODE_IMAGE:-node:22}"
project="${COMPOSE_PROJECT_NAME:-app}"
compose=(docker compose -p "$project" --project-directory "${CI_RELEASE_RUNTIME_DIR:?}" --env-file "${CI_RELEASE_ENV_FILE:?}" -f "$APP_DIR/compose.yaml" -f "$APP_DIR/compose.staging.yaml" -f "$release_dir/compose.env.json")
node_run() {
  docker run --rm -i --network none --user "$(id -u):$(id -g)" \
    --volume "$APP_DIR:$APP_DIR:ro" --volume "$release_root:$release_root" \
    --workdir "$APP_DIR" --entrypoint node "$node_image" "$@"
}
state() { node_run scripts/ci/release-state.mjs "$1" "$release_root" "$release_dir" "${@:2}"; }
# One-time staging database reset (fresh provisioning with demo seeds). The reviewed marker file
# names the deployed release it replaces; it applies only while that release is still the last
# successful one, so the first verified deploy disarms it. db_check rehearses the same mode before
# the manual deploy, and deploy accepts only the mode db_check proved.
staging_db_mode() {
  local marker="$APP_DIR/scripts/ci/staging-db-reset-from" expected previous
  if [[ ! -f "$marker" ]]; then echo upgrade; return; fi
  expected="$(tr -d '[:space:]' < "$marker")"
  [[ "$expected" =~ ^[0-9]+-[a-f0-9]{40}$ ]] || { echo '[release] invalid staging-db-reset-from marker' >&2; return 1; }
  previous="$(state previous)" || return 1
  if [[ "${previous##*/}" == "$expected" ]]; then echo reset; else echo upgrade; fi
}
# Containers of services that no longer exist under their old name (CRM -> BMS) would keep their
# published ports. Stop and remove them before the renamed service starts.
remove_legacy_containers() {
  local legacy ids
  for legacy in crm; do
    mapfile -t ids < <(docker ps -aq --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=$legacy")
    if (( ${#ids[@]} > 0 )); then
      echo "[release] removing legacy $legacy container(s): ${ids[*]}"
      docker rm -f "${ids[@]}" >/dev/null
    fi
  done
}
# Reviewed one-time staging data fixes (scripts/ci/staging-data-fixes/<yyyymmdd>-<name>.sql).
# Each file runs once per database in a single transaction together with its ledger row in
# public._ssoo_staging_data_fixes (outside the Prisma-managed schemas), so a repeat run is a
# no-op. Staging only: the production apply path never runs them. Usage: <container> <label>.
staging_data_fixes() {
  local container="$1" label="$2" dir="$APP_DIR/scripts/ci/staging-data-fixes" file id sum
  [[ -d "$dir" ]] || return 0
  for file in "$dir"/*.sql; do
    [[ -f "$file" ]] || continue
    id="$(basename "$file" .sql)"
    [[ "$id" =~ ^[0-9]{8}-[a-z0-9-]+$ ]] || { echo "[release] invalid staging data fix name: $id" >&2; return 1; }
    sum="$(sha256sum "$file" | cut -d' ' -f1)"
    echo "[release] $label: staging data fix $id"
    { printf '%s\n' \
        'create table if not exists public._ssoo_staging_data_fixes (fix_id text primary key, sha256 text not null, applied_at timestamptz not null default current_timestamp);' \
        "select exists (select 1 from public._ssoo_staging_data_fixes where fix_id = '$id') as staging_fix_applied \\gset" \
        '\if :staging_fix_applied' \
        "\\echo '[release] staging data fix $id already applied'" \
        '\else'
      cat "$file"
      printf '%s\n' \
        "insert into public._ssoo_staging_data_fixes (fix_id, sha256) values ('$id', '$sum');" \
        "\\echo '[release] staging data fix $id applied'" \
        '\endif'
    } | docker exec -i "$container" sh -c 'psql -v ON_ERROR_STOP=1 --single-transaction -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f -' \
      || { echo "[release] $label: staging data fix $id failed (rolled back)" >&2; return 1; }
  done
}
deploy_started=false
storage_running=false
finish() {
  local result=$?
  if [[ "$storage_running" == true ]]; then
    printf '{"status":"failed","exitCode":%s}\n' "$result" > "$release_dir/storage-status.json"
  fi
  if [[ "$result" != 0 && "$deploy_started" == true ]]; then
    local status
    status="$(state status)" || status=unknown
    case "$status" in rolled-back|recovery-required) ;; *) state state recovery-required || true ;; esac
  fi
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
source "$(dirname "${BASH_SOURCE[0]}")/../storage/cache.sh"
capacity() {
  local root free required="${1:-${CI_BUILD_MIN_FREE_KB:-8388608}}" escalate="${2:-}"
  [[ "$required" =~ ^[0-9]+$ ]] || return 1
  root="$(docker info --format '{{.DockerRootDir}}')"
  free="$(engine_free_kb "$root")"
  [[ "$free" =~ ^[0-9]+$ ]] || return 1
  echo "[release] disk free_kb=$free required_kb=$required"
  if (( free < required )); then
    docker builder prune --force --keep-storage "${CI_BUILD_CACHE_KEEP_STORAGE:-8GB}"
    free="$(engine_free_kb "$root")"
  fi
  if (( free < required )) && [[ "$escalate" == full ]]; then
    # Build targets on the small staging runner: like the previous runner, drop every unused
    # BuildKit cache entry and dangling image. Tagged images and running containers are kept.
    echo "[release] disk pressure (free_kb=$free required_kb=$required); pruning all unused BuildKit cache"
    docker builder prune --all --force
    docker image prune --force
    free="$(engine_free_kb "$root")"
  fi
  (( free >= required )) || { echo "[release] insufficient disk space; running/recovery images preserved (free_kb=$free required_kb=$required)" >&2; return 1; }
}
engine_free_kb() {
  local layer_free host_free
  # containerd's writable layers can live on a different filesystem from
  # DockerRootDir. Both stores must have enough space to build/unpack an image.
  layer_free="$(docker run --rm --network none --entrypoint df "$node_image" -Pk / | awk 'NR==2 {print $4}')"
  [[ "$layer_free" =~ ^[0-9]+$ ]] || return 1
  if [[ -d "$1" ]]; then
    host_free="$(df -Pk "$1" | awk 'NR==2 {print $4}')"
    [[ "$host_free" =~ ^[0-9]+$ ]] || return 1
    if (( host_free < layer_free )); then layer_free="$host_free"; fi
  fi
  printf '%s\n' "$layer_free"
}
release_capacity() {
  local required="$1" free
  free="$(df -Pk "$release_dir" | awk 'NR==2 {print $4}')"
  [[ "$free" =~ ^[0-9]+$ ]] || return 1
  echo "[release] release storage free_kb=$free required_kb=$required"
  (( free >= required )) || { echo '[release] insufficient release storage; runtime unchanged' >&2; return 1; }
}
assert_images() {
  state list > "$release_dir/image-list.tsv"
  while IFS=$'\t' read -r service image expected; do
    actual="$(docker image inspect "$image" --format '{{.Id}}')"
    [[ -z "$expected" || "$actual" == "$expected" ]] || { echo "[release] image changed: $service" >&2; return 1; }
  done < "$release_dir/image-list.tsv"
}
wait_core() {
  local attempt server_id
  for attempt in $(seq 1 30); do
    server_id="$("${runtime[@]}" ps -q server)" || return 1
    if [[ -n "$server_id" ]] && docker exec "$server_id" node -e "fetch('http://127.0.0.1:4000/api/health/core-readiness',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then return 0; fi
    sleep 4
  done
  return 1
}
verify_release() {
  local actual container_id service image expected
  local verify_compose=(docker compose -p "$project" -f "$release_dir/compose.runtime.json")
  local smoke_env=()
  for name in CI_SMOKE_HOST CI_SERVER_SMOKE_URL CI_ADMIN_SMOKE_URL CI_BMS_SMOKE_URL CI_PMS_SMOKE_URL CI_DMS_SMOKE_URL CI_SNS_SMOKE_URL; do
    [[ ! -v "$name" ]] || smoke_env+=(--env "$name=${!name}")
  done
  : "${CI_SMOKE_TOKEN_FILE:?Set a host file containing a dedicated smoke account token}"
  [[ -s "$CI_SMOKE_TOKEN_FILE" ]] || return 1
  docker run --rm --network "${CI_SMOKE_NETWORK:-host}" --user "$(id -u):$(id -g)" "${smoke_env[@]}" \
    --volume "$APP_DIR:$APP_DIR:ro" --volume "$release_root:$release_root" \
    --volume "$CI_SMOKE_TOKEN_FILE:/run/smoke-token:ro" --env CI_SMOKE_TOKEN_FILE=/run/smoke-token \
    --workdir "$APP_DIR" --entrypoint node "$node_image" \
    scripts/ci/verify-platform-release.mjs "$release_dir/release.json" "$release_dir/evidence.json" || return 1
  state list > "$release_dir/image-list.tsv" || return 1
  while IFS=$'\t' read -r service image expected; do
    [[ "$service" == db-init ]] && continue
    container_id="$("${verify_compose[@]}" ps -q "$service")" || return 1
    [[ -n "$container_id" ]] || return 1
    actual="$(docker inspect "$container_id" --format '{{.Image}}')" || return 1
    [[ "$actual" == "$expected" ]] || { echo "[release] deployed image mismatch: $service" >&2; return 1; }
  done < "$release_dir/image-list.tsv"
}
# Staging mode: no smoke account; every app container must run the sealed image and report healthy.
verify_staging() {
  local actual container_id service image expected health
  local verify_compose=(docker compose -p "$project" -f "$release_dir/compose.runtime.json")
  state list > "$release_dir/image-list.tsv" || return 1
  while IFS=$'\t' read -r service image expected; do
    [[ "$service" == db-init ]] && continue
    container_id="$("${verify_compose[@]}" ps -q "$service")" || return 1
    [[ -n "$container_id" ]] || return 1
    actual="$(docker inspect "$container_id" --format '{{.Image}}')" || return 1
    [[ "$actual" == "$expected" ]] || { echo "[release] deployed image mismatch: $service" >&2; return 1; }
    health="$(docker inspect "$container_id" --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}')" || return 1
    [[ "$health" == healthy ]] || { echo "[release] waiting for $service health=$health"; return 1; }
  done < "$release_dir/image-list.tsv"
  state staging-evidence
}
verify_deployment() {
  if [[ "$deploy_mode" == staging ]]; then verify_staging; else verify_release; fi
}
# Reads the server's DMS runtime volumes. A server that crash-loops (12-31: pipeline 254 could not
# replace the broken 253 server) cannot take docker exec, so read the same volumes through a
# throwaway container of the server's image with no network and only the three DMS paths set.
server_runtime_sh() {
  local server_id="$1" script="$2" image name value env_args=()
  if [[ "$(docker inspect "$server_id" --format '{{.State.Running}} {{.State.Restarting}}')" == 'true false' ]]; then
    docker exec "$server_id" sh -c "$script"
    return
  fi
  echo '[release] server is not running; reading its runtime volumes through a throwaway container' >&2
  image="$(docker inspect "$server_id" --format '{{.Image}}')"
  for name in DMS_MARKDOWN_ROOT DMS_INGEST_QUEUE_PATH DMS_STORAGE_LOCAL_BASE_PATH; do
    value="$(docker inspect "$server_id" --format '{{range .Config.Env}}{{println .}}{{end}}' | sed -n "s/^$name=//p" | head -n 1)"
    [[ -n "$value" ]] || { echo "[release] server has no $name" >&2; return 1; }
    env_args+=(--env "$name=$value")
  done
  docker run --rm --network none --volumes-from "$server_id" "${env_args[@]}" --entrypoint sh "$image" -c "$script"
}
# Staging mode: plain dump of the live database and DMS runtime files for manual recovery.
# No restore drill; the archive stays in the private release directory (umask 077).
staging_backup() {
  local backup_dir="$release_dir/staging-backup" postgres_id server_id db_bytes runtime_kb estimate_kb margin_kb
  mkdir -p "$backup_dir"
  postgres_id="$("${runtime[@]}" ps -q postgres)"
  [[ -n "$postgres_id" ]] || { echo '[release] staging backup: postgres is not running' >&2; return 1; }
  server_id="$("${runtime[@]}" ps -q server)"
  [[ -n "$server_id" ]] || { echo '[release] staging backup: server is not running' >&2; return 1; }
  db_bytes="$(docker exec "$postgres_id" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atqc "SELECT pg_database_size(current_database())"')"
  runtime_kb="$(server_runtime_sh "$server_id" 'du -sk "$DMS_MARKDOWN_ROOT" "$DMS_INGEST_QUEUE_PATH" "$DMS_STORAGE_LOCAL_BASE_PATH"' | awk '{sum += $1} END {printf "%.0f\n", sum}')"
  [[ "$db_bytes" =~ ^[1-9][0-9]{0,14}$ && "$runtime_kb" =~ ^[0-9]{1,12}$ ]] || { echo '[release] invalid backup size estimate' >&2; return 1; }
  estimate_kb=$(( (db_bytes + 1023) / 1024 + runtime_kb ))
  # Source sizes are estimates, not a promise about archive size or concurrent
  # writes. Allow 10% (at least 256 MiB) and recheck the reserve after backup.
  margin_kb=$(( (estimate_kb + 9) / 10 ))
  if (( margin_kb < 262144 )); then margin_kb=262144; fi
  echo "[release] staging backup estimate_kb=$estimate_kb margin_kb=$margin_kb reserve_kb=$deploy_min_free_kb"
  release_capacity "$((deploy_min_free_kb + estimate_kb + margin_kb))"
  docker exec "$postgres_id" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$backup_dir/database.dump"
  server_runtime_sh "$server_id" 'tar -czf - "$DMS_MARKDOWN_ROOT" "$DMS_INGEST_QUEUE_PATH" "$DMS_STORAGE_LOCAL_BASE_PATH" 2>/dev/null' \
    > "$backup_dir/dms-runtime.tar.gz"
  [[ -s "$backup_dir/database.dump" && -s "$backup_dir/dms-runtime.tar.gz" ]] || { echo '[release] staging backup is empty' >&2; return 1; }
  (cd "$backup_dir" && sha256sum database.dump dms-runtime.tar.gz > SHA256SUMS)
  echo "[release] staging backup: $backup_dir ($(du -sh "$backup_dir" | cut -f1))"
}
# db_check job: run the sealed db-init twice against a throwaway copy of the live database before the
# manual deploy. Nothing on the running stack changes. The copy keeps the staging host/DB names
# (ssoo-postgres/ssoo_dev) on its own network so the guarded db push behaves exactly as in deploy.
db_check_network="ssoo-dbcheck-$CI_PIPELINE_ID"
db_check_postgres="ssoo-dbcheck-$CI_PIPELINE_ID-postgres"
cleanup_db_check() {
  docker rm -f "$db_check_postgres" >/dev/null 2>&1 || true
  docker network rm "$db_check_network" >/dev/null 2>&1 || true
}
db_check() {
  local check_dir="$release_dir/db-check" live_postgres postgres_image db_init_image attempt ready=0 run db_mode
  local check_url="postgresql://ssoo:db-check-only@ssoo-postgres:5432/ssoo_dev?schema=public"
  db_mode="$(staging_db_mode)"
  assert_images
  runtime=(docker compose -p "$project" -f "$release_dir/compose.runtime.json")
  mkdir -p "$check_dir"
  live_postgres="$("${runtime[@]}" ps -q postgres)"
  [[ -n "$live_postgres" ]] || { echo '[release] db-check: postgres is not running' >&2; return 1; }
  if [[ "$db_mode" == upgrade ]]; then
    docker exec "$live_postgres" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$check_dir/database.dump"
    [[ -s "$check_dir/database.dump" ]] || { echo '[release] db-check: empty dump' >&2; return 1; }
  fi
  postgres_image="$(docker inspect "$live_postgres" --format '{{.Config.Image}}')"
  db_init_image="$(state list | awk -F '\t' '$1 == "db-init" { print $3 }')"
  [[ -n "$db_init_image" ]] || { echo '[release] db-check: sealed db-init image missing' >&2; return 1; }
  cleanup_db_check
  docker network create "$db_check_network" >/dev/null
  docker run -d --name "$db_check_postgres" --network "$db_check_network" --network-alias ssoo-postgres \
    -e POSTGRES_USER=ssoo -e POSTGRES_PASSWORD=db-check-only -e POSTGRES_DB=ssoo_dev "$postgres_image" >/dev/null
  for attempt in $(seq 1 30); do
    if docker exec "$db_check_postgres" pg_isready -U ssoo -d ssoo_dev >/dev/null 2>&1; then ready=1; break; fi
    sleep 2
  done
  [[ "$ready" == 1 ]] || { echo '[release] db-check: temporary postgres did not start' >&2; return 1; }
  if [[ "$db_mode" == reset ]]; then
    # Reset rehearsal: the live database is not copied; prove fresh provisioning and a repeat upgrade.
    echo '[release] db-check: db-init run 1/2 provisioning an empty database (reset mode, demo seeds)'
    docker run --rm --network "$db_check_network" -e "DATABASE_URL=$check_url" \
      -e DB_INIT_BASELINE_MODE=compat -e DB_INIT_SEED_MODE=demo "$db_init_image"
    echo '[release] db-check: db-init run 2/2 upgrading the provisioned database'
    docker run --rm --network "$db_check_network" -e "DATABASE_URL=$check_url" \
      -e DB_INIT_BASELINE_MODE=strict -e DB_INIT_SEED_MODE=upgrade "$db_init_image"
  else
    docker exec -i "$db_check_postgres" pg_restore --exit-on-error --no-owner --no-acl -U ssoo -d ssoo_dev \
      < "$check_dir/database.dump"
    for run in 1 2; do
      echo "[release] db-check: db-init run $run/2 on a copy of the live database"
      docker run --rm --network "$db_check_network" -e "DATABASE_URL=$check_url" \
        -e DB_INIT_BASELINE_MODE=compat -e DB_INIT_SEED_MODE=upgrade "$db_init_image"
    done
  fi
  # Data fixes run on the rehearsal copy twice: the first applies, the second must be a no-op.
  for run in 1 2; do
    staging_data_fixes "$db_check_postgres" "db-check run $run/2" || return 1
  done
  state db-check-passed "$db_mode"
  echo "[release] db-check passed ($db_mode); deploy_dev may run for this release"
}
storage_cleanup() {
    storage_running=true
    printf '{"status":"running"}\n' > "$release_dir/storage-status.json"
    docker system df > "$release_dir/storage-before.txt"
    mapfile -t retention_refs < <(docker image ls 'app-*' --format '{{.Repository}}:{{.Tag}}' | grep -E '^app-[a-z-]+:[a-f0-9]{40}$' || true)
    if (( ${#retention_refs[@]} > 0 )); then
      docker image inspect "${retention_refs[@]}" > "$release_dir/retention-images.json"
      mapfile -t containers < <(docker ps -aq)
      if (( ${#containers[@]} > 0 )); then docker inspect "${containers[@]}" > "$release_dir/retention-containers.json"
      else printf '[]' > "$release_dir/retention-containers.json"; fi
      # Verify's checkout is not a deployment artifact and never authorizes deletions.
      state retired-images > "$release_dir/retired-images.txt"
      while IFS= read -r ref; do docker image rm "$ref"; done < "$release_dir/retired-images.txt"
    fi
    storage_cache_cleanup
    docker system df > "$release_dir/storage-after.txt"
    printf '{"status":"passed"}\n' > "$release_dir/storage-status.json"
    storage_running=false
}
prepare() {
    docker image inspect "$node_image" >/dev/null 2>&1 || docker pull "$node_image"
    storage_cleanup
    # verify/plan: the verify image build leaves BuildKit cache behind on the small runner (#194 plan).
    # Verify passes its own threshold: building and unpacking its image needed more than 8 GiB (#203).
    capacity "${1:-}" full
}
state env-overlay "$CI_RELEASE_ENV_FILE" "${CI_RELEASE_DMS_ENV_FILE:?}" "$APP_DIR"
case "$job" in
  prepare) prepare "${CI_VERIFY_MIN_FREE_KB:-10485760}" ;;
  db-check)
    trap 'cleanup_db_check; finish' EXIT
    db_check
    ;;
  plan)
    prepare
    [[ ! -e "$release_dir/plan.json" ]] || { echo '[release] plan exists; use a new pipeline to change it' >&2; exit 1; }
    "${compose[@]}" config --format json > "$release_dir/config.json"
    mkdir -p "$release_dir/secrets"
    state secrets > "$release_dir/secret-list.tsv"
    while IFS=$'\t' read -r name file; do
      cp "$file" "$release_dir/secrets/$name"
      chmod 600 "$release_dir/secrets/$name"
    done < "$release_dir/secret-list.tsv"
    git ls-files -z > "$release_dir/tracked-files"
    docker image inspect "$node_image" > "$release_dir/base-images.json"
    state plan "$APP_DIR" "$CI_COMMIT_SHA" "$CI_PIPELINE_ID" "${CI_INCREMENTAL_BUILD:-false}"
    state state prepared
    ;;
  build)
    [[ -f "$release_dir/plan.json" ]] || exit 1
    "${compose[@]}" config --format json > "$release_dir/current-config.json"
    cmp -s "$release_dir/config.json" "$release_dir/current-config.json" || { echo '[release] configuration changed since planning' >&2; exit 1; }
    state secrets > "$release_dir/secret-list.tsv"
    while IFS=$'\t' read -r name file; do
      cmp -s "$file" "$release_dir/secrets/$name" || { echo '[release] secret changed since planning' >&2; exit 1; }
    done < "$release_dir/secret-list.tsv"
    "${compose[@]}" build --print > "$release_dir/bake.json"
    base_ref="$(state base-ref)"
    bake_allow_args=()
    while IFS=$'\t' read -r name file; do bake_allow_args+=("--allow=fs.read=$file"); done < "$release_dir/secret-list.tsv"
    state list build > "$release_dir/build-list.tsv"
    built_targets=0
    while IFS=$'\t' read -r service image expected; do
      # Full threshold before the first target, the smaller per-target threshold afterwards (#193).
      if (( built_targets == 0 )); then capacity "" full
      else capacity "${CI_BUILD_TARGET_MIN_FREE_KB:-3145728}" full; fi
      built_targets=$((built_targets + 1))
      if docker image inspect "$image" >/dev/null 2>&1; then
        echo "[release] immutable build tag already exists: $image; use a new pipeline" >&2; exit 1
      fi
      docker buildx bake "${bake_allow_args[@]}" --file "$release_dir/bake.json" \
        --set "$service.tags=$image" --set "$service.args.SSOO_RELEASE_SHA=$CI_COMMIT_SHA" \
        --set "$service.args.SSOO_NODE_IMAGE=$base_ref" --load "$service"
    done < "$release_dir/build-list.tsv"
    assert_images
    mapfile -t refs < <(cut -f2 "$release_dir/image-list.tsv")
    docker image inspect "${refs[@]}" > "$release_dir/images.json"
    state seal
    state state built
    storage_cleanup
    ;;
  rehearse)
    assert_images
    bash scripts/ci/rehearse-release.sh "$release_dir" "$release_root" "$node_image"
    state proof
    state state rehearsed
    ;;
  deploy)
    # Validate all inputs BEFORE selecting images or touching the running stack.
    deploy_mode="${CI_DEPLOY_MODE:-plan-only}"
    case "$deploy_mode" in
      plan-only) echo "[release] plan-only: $release_dir (no runtime changes)"; exit 1 ;;
      apply|staging) ;;
      *) echo '[release] invalid CI_DEPLOY_MODE' >&2; exit 2 ;;
    esac
    if [[ "$deploy_mode" == apply ]]; then
      : "${CI_SMOKE_TOKEN_FILE:?required before deployment}"
      [[ -s "$CI_SMOKE_TOKEN_FILE" ]] || exit 1
    fi
    "${compose[@]}" config --format json > "$release_dir/current-config.json"
    staging_mode=upgrade
    if [[ "$deploy_mode" == apply ]]; then
      state check
    else
      staging_mode="$(staging_db_mode)"
      state check-staging; state db-check-required "$staging_mode"
    fi
    state secrets > "$release_dir/secret-list.tsv"
    while IFS=$'\t' read -r name file; do
      cmp -s "$file" "$release_dir/secrets/$name" || { echo '[release] secret changed since build' >&2; exit 1; }
    done < "$release_dir/secret-list.tsv"
    assert_images
    # Images are already built and sealed. Deployment needs runtime headroom,
    # not the first build target's 8 GiB budget. Backup space is checked separately.
    deploy_min_gib="$(sed -n 's/.*"deploymentMinimumFreeGiB": *\([0-9]*\).*/\1/p' scripts/storage/policy.json)"
    [[ "$deploy_min_gib" =~ ^[1-9][0-9]{0,3}$ ]] || exit 2
    deploy_min_free_kb="${CI_DEPLOY_MIN_FREE_KB:-$((deploy_min_gib * 1024 * 1024))}"
    [[ "$deploy_min_free_kb" =~ ^[1-9][0-9]{0,9}$ ]] || { echo '[release] invalid deployment space threshold' >&2; exit 2; }
    capacity "$deploy_min_free_kb"
    release_capacity "$deploy_min_free_kb"
    runtime=(docker compose -p "$project" -f "$release_dir/compose.runtime.json")
    if [[ "$deploy_mode" == apply ]]; then
      # A verified, consistent DB+files backup is an explicit prerequisite. Do not
      # manufacture restoration evidence from an untested pg_dump or a boolean flag.
      : "${CI_RELEASE_BACKUP_EVIDENCE:?Path to verified backup JSON for this release}"
      cp "$CI_RELEASE_BACKUP_EVIDENCE" "$release_dir/backup-evidence.json"
      state backup-check
    else
      staging_backup
    fi
    # Neither DB migration nor app replacement may start if backup consumption
    # (or other host activity) exhausted the runtime or release-storage reserve.
    capacity "$deploy_min_free_kb"
    release_capacity "$deploy_min_free_kb"
    previous_dir="$(state previous)"
    state state backed-up
    "${runtime[@]}" run --rm --no-deps --entrypoint node server -e "import('/app/apps/server/dist/config/config.validation.js').then(m=>{if(m.configValidationSchema.validate(process.env,{allowUnknown:true}).error)process.exit(1)}).catch(()=>process.exit(1))"
    if [[ "$deploy_mode" == staging && "$staging_mode" == reset ]]; then
      # Prove before any stop or drop that the runtime DATABASE_URL may receive demo provisioning
      # (local compose host and a dev/test database name); db_check used its own throwaway URL.
      "${runtime[@]}" --profile operations run --rm --no-deps -e DB_INIT_BASELINE_MODE=compat -e DB_INIT_SEED_MODE=demo \
        --entrypoint node db-init packages/database/scripts/db-init-policy.mjs 0 \
        || { echo '[release] staging reset refused: the runtime database is not a disposable demo target; nothing was stopped' >&2; exit 1; }
    fi
    db_changed="$(state db-changed)"
    state begin-deploy
    deploy_started=true
    if [[ "$deploy_mode" == staging && "$staging_mode" == reset ]]; then
      # Backed up above. Stop every app (and legacy-named ones), recreate the empty database and
      # provision it on the launch-managed path; db-init verifies the runtime contract at the end.
      db_changed=true
      "${runtime[@]}" stop server admin bms pms dms sns
      remove_legacy_containers
      live_postgres="$("${runtime[@]}" ps -q postgres)"
      [[ -n "$live_postgres" ]] || { state state recovery-required; echo '[release] reset: postgres is not running' >&2; exit 1; }
      state state db-applying
      echo "[release] staging reset: recreating the database (backup: $release_dir/staging-backup)"
      if ! docker exec "$live_postgres" sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres \
          -c "DROP DATABASE \"$POSTGRES_DB\" WITH (FORCE)" -c "CREATE DATABASE \"$POSTGRES_DB\" OWNER \"$POSTGRES_USER\""' \
        || ! "${runtime[@]}" --profile operations run --rm --no-deps -e DB_INIT_BASELINE_MODE=compat -e DB_INIT_SEED_MODE=demo db-init; then
        state state recovery-required
        bash scripts/ci/diagnose-runtime.sh || true
        echo "[release] staging reset failed; apps are stopped. Restore from $release_dir/staging-backup" >&2
        exit 1
      fi
    elif [[ "$db_changed" == true && "$deploy_mode" == staging ]]; then
      # The staging DB predates the launch baseline (no public._prisma_migrations), so strict
      # db-init and db:runtime:verify reject it by design. Use the compat path staging has always
      # used, and keep the running apps up so a failed db-init leaves the old release serving.
      state state db-applying
      if ! "${runtime[@]}" --profile operations run --rm --no-deps -e DB_INIT_BASELINE_MODE=compat db-init; then
        state state recovery-required
        bash scripts/ci/diagnose-runtime.sh || true
        echo "[release] staging db-init failed; previous apps keep running. Dump: $release_dir/staging-backup" >&2
        exit 1
      fi
    elif [[ "$db_changed" == true ]]; then
      # Until old-app/new-schema compatibility is proved, use a maintenance
      # window: no old process may write while migrations change its contract.
      "${runtime[@]}" stop server admin bms pms dms sns
      state state db-applying
      if ! "${runtime[@]}" --profile operations run --rm --no-deps db-init; then
        state state recovery-required
        bash scripts/ci/diagnose-runtime.sh || true
        echo '[release] DB application failed; no application replacement or old db-init replay' >&2
        exit 1
      fi
    fi
    if [[ "$deploy_mode" == staging ]]; then
      live_postgres="$("${runtime[@]}" ps -q postgres)"
      if [[ -z "$live_postgres" ]] || ! staging_data_fixes "$live_postgres" staging; then
        state state recovery-required
        echo "[release] staging data fix failed; the fix transaction rolled back. Backup: $release_dir/staging-backup" >&2
        exit 1
      fi
    fi
    if [[ "$deploy_mode" == staging && "$staging_mode" == reset ]]; then
      echo '[release] staging reset: runtime contract verified by db-init (launch-managed database)'
    elif [[ "$deploy_mode" == staging ]]; then
      echo '[release] staging: db:runtime:verify skipped (pre-baseline compat database)'
    elif ! "${runtime[@]}" --profile operations run --rm --no-deps --entrypoint pnpm db-init --filter @ssoo/database db:runtime:verify; then
      state state recovery-required
      exit 1
    fi
    state state db-applied
    state changed > "$release_dir/changed-services.txt"
    mapfile -t changed < "$release_dir/changed-services.txt"
    if [[ "$db_changed" == true ]]; then changed=(server admin bms pms dms sns); fi
    if [[ "$deploy_mode" == staging ]] && printf '%s\n' "${changed[@]}" | grep -qx bms; then remove_legacy_containers; fi
    failed=0
    if printf '%s\n' "${changed[@]}" | grep -qx server; then
      "${runtime[@]}" up -d --no-build --no-deps server || failed=1
    fi
    if [[ "$failed" == 0 ]]; then wait_core || failed=1; fi
    if [[ "$failed" == 0 ]]; then
      state state core-ready
      for service in "${changed[@]}"; do
        [[ "$service" == server ]] && continue
        "${runtime[@]}" up -d --no-build --no-deps "$service" || { failed=1; break; }
      done
    fi
    if [[ "$failed" == 0 ]]; then
      state state apps-ready
      # Bounded retries allow new web listeners to finish starting (staging waits for healthchecks).
      verified=0
      verify_attempts=12
      if [[ "$deploy_mode" == staging ]]; then verify_attempts=36; fi
      for attempt in $(seq 1 "$verify_attempts"); do
        if verify_deployment; then verified=1; break; fi
        sleep 5
      done
      [[ "$verified" == 1 ]] || failed=1
    fi
    if [[ "$failed" == 1 ]]; then
      bash scripts/ci/diagnose-runtime.sh || true
      # Auto-rollback is initially limited to unchanged DB contracts. Broader
      # compatibility requires recorded old-app tests against the migrated clone.
      if [[ "$db_changed" == false && -n "$previous_dir" && -s "$previous_dir/compose.runtime.json" ]]; then
        if docker compose -p "$project" -f "$previous_dir/compose.runtime.json" up -d --no-build --no-deps server admin bms pms dms sns && wait_core; then
          state state rollback-pending-verification
          failed_dir="$release_dir"; release_dir="$previous_dir"
          if verify_deployment; then release_dir="$failed_dir"; state state rolled-back
          else release_dir="$failed_dir"; state state recovery-required; fi
        else state state recovery-required; fi
      else
        state state recovery-required
        echo '[release] automatic rollback forbidden: DB compatibility is unknown or changed' >&2
      fi
      exit 1
    fi
    state state verified
    state commit
    state state committed
    # Cleanup failure must fail the job without misclassifying a verified deployment as DB recovery.
    deploy_started=false
    storage_cleanup
    echo "[release] deployed $CI_PIPELINE_ID-$CI_COMMIT_SHA"
    ;;
  *) echo "unknown release stage: $job" >&2; exit 2 ;;
esac
