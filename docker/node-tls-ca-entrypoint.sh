#!/usr/bin/env sh
set -eu

# 서버 프로세스는 node 사용자(uid 1000)로 실행한다(결함 대장 #13).
# 컨테이너는 root로 시작해 아래 준비만 하고 setpriv로 권한을 내린 뒤 서버를 실행한다.
#   1) 서버가 쓰는 볼륨·경로와 DMS 협업 상태 파일의 소유권을 node로 맞춘다(이전 root 실행이 만든 파일 포함, 이미 맞으면 바꾸지 않음).
#   2) node가 읽을 수 없는 Git 자격 증명 secret은 node 전용 사본으로 바꿔 쓴다.
RUNTIME_USER=node
DMS_GIT_CREDENTIAL_FILE=/run/secrets/dms_git_http_credentials

if [ "$(id -u)" = "0" ]; then
  for runtime_path in \
    "${DMS_MARKDOWN_ROOT:-/var/lib/ssoo/documents}" \
    "${DMS_INGEST_QUEUE_PATH:-/var/lib/ssoo/document-ingest}" \
    "${DMS_STORAGE_LOCAL_BASE_PATH:-/var/lib/ssoo/document-storage/local}" \
    "${LOCAL_EMBEDDING_CACHE_DIR:-/var/lib/ssoo/models}" \
    "${SNS_IMAGE_STORAGE_PATH:-/app/apps/server/.runtime}"; do
    if [ -d "$runtime_path" ]; then
      find "$runtime_path" -xdev ! -user "$RUNTIME_USER" -exec chown "$RUNTIME_USER:$RUNTIME_USER" {} +
    fi
  done

  # DMS 협업 상태 파일은 이미지 안(apps/web/dms)에 있고, 실행본 교체 때 시작 전 docker cp로 root 소유가 되어 들어온다.
  collaboration_state_file=/app/apps/web/dms/.dms-collaboration-state.json
  if [ -e "$collaboration_state_file" ] && [ "$(stat -c %U "$collaboration_state_file")" != "$RUNTIME_USER" ]; then
    chown "$RUNTIME_USER:$RUNTIME_USER" "$collaboration_state_file"
  fi

  if [ -s /run/secrets/dms_git_http_credentials ] \
    && ! setpriv --reuid="$RUNTIME_USER" --regid="$RUNTIME_USER" --init-groups test -r /run/secrets/dms_git_http_credentials; then
    credential_copy_dir=/run/ssoo-runtime-secrets
    mkdir -p "$credential_copy_dir"
    chown "$RUNTIME_USER:$RUNTIME_USER" "$credential_copy_dir"
    chmod 700 "$credential_copy_dir"
    install -m 600 -o "$RUNTIME_USER" -g "$RUNTIME_USER" /run/secrets/dms_git_http_credentials "$credential_copy_dir/dms_git_http_credentials"
    DMS_GIT_CREDENTIAL_FILE="$credential_copy_dir/dms_git_http_credentials"
  fi
fi

if [ -s /run/secrets/ssoo_tls_ca ]; then
  export NODE_EXTRA_CA_CERTS=/run/secrets/ssoo_tls_ca
fi

if [ -s /run/secrets/dms_git_http_credentials ]; then
  case "${DMS_GIT_HTTP_AUTH_SCOPE:-}" in
    http://* | https://*) ;;
    *)
      echo "[server-entrypoint] DMS_GIT_HTTP_AUTH_SCOPE must be an http(s) origin when the DMS Git credential secret is present" >&2
      exit 1
      ;;
  esac

  if [ -n "${GIT_CONFIG_COUNT:-}" ]; then
    echo "[server-entrypoint] refusing to overwrite an existing GIT_CONFIG_COUNT" >&2
    exit 1
  fi

  export GIT_CONFIG_COUNT=2
  export GIT_CONFIG_KEY_0="credential.${DMS_GIT_HTTP_AUTH_SCOPE}.helper"
  export GIT_CONFIG_VALUE_0="!f() { cat ${DMS_GIT_CREDENTIAL_FILE}; }; f"
  export GIT_CONFIG_KEY_1="credential.${DMS_GIT_HTTP_AUTH_SCOPE}.useHttpPath"
  export GIT_CONFIG_VALUE_1=false
fi

if [ "$(id -u)" = "0" ]; then
  export HOME=/home/node
  exec setpriv --reuid="$RUNTIME_USER" --regid="$RUNTIME_USER" --init-groups "$@"
fi

exec "$@"
