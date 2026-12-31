ARG SSOO_NODE_IMAGE=node:22
FROM ${SSOO_NODE_IMAGE} AS base
RUN corepack enable && \
    corepack prepare pnpm@11.13.1 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/admin/package.json apps/web/admin/package.json
COPY apps/web/bms/package.json apps/web/bms/package.json
COPY apps/web/dms/package.json apps/web/dms/package.json
COPY apps/web/pms/package.json apps/web/pms/package.json
COPY apps/web/sns/package.json apps/web/sns/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/web-auth/package.json packages/web-auth/package.json
COPY packages/web-shell/package.json packages/web-shell/package.json
COPY packages/web-ui/package.json packages/web-ui/package.json
RUN --mount=type=secret,id=ssoo_tls_ca,required=false \
    --mount=type=cache,id=ssoo-pnpm-v11,target=/root/.local/share/pnpm/store,sharing=locked \
    --mount=type=cache,id=ssoo-pnpm-v11-metadata,target=/root/.cache/pnpm,sharing=locked \
    if [ -s /run/secrets/ssoo_tls_ca ]; then \
      export NODE_EXTRA_CA_CERTS=/run/secrets/ssoo_tls_ca; \
    fi && \
    pnpm install --filter server... --frozen-lockfile

FROM base AS builder
ARG SSOO_RELEASE_SHA=local-development
COPY --from=deps /app/ ./
COPY apps/server/ apps/server/
COPY packages/database/ packages/database/
COPY packages/types/ packages/types/

ENV NODE_ENV=production
ENV SSOO_RELEASE_SHA=${SSOO_RELEASE_SHA}
RUN --mount=type=secret,id=ssoo_tls_ca,required=false \
    if [ -s /run/secrets/ssoo_tls_ca ]; then \
      export NODE_EXTRA_CA_CERTS=/run/secrets/ssoo_tls_ca; \
    fi && \
    pnpm --filter @ssoo/database db:generate && \
    pnpm --filter @ssoo/types build && \
    pnpm --filter @ssoo/database build && \
    pnpm --filter server build
# 빌드 소스는 umask 077로 갱신된 CI 작업 디렉토리에서 올 수 있어(scripts/ci/run-app-job.sh) 파일이 600으로 들어온다.
# 서버는 node 사용자로 실행되므로 runner로 복사하기 전에 모두가 읽을 수 있게 맞춘다(쓰기 권한은 주지 않음).
RUN chmod -R a+rX /app

FROM ${SSOO_NODE_IMAGE} AS runner
ARG SSOO_RELEASE_SHA=local-development
RUN apt-get update -qq && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
RUN git config --system --add safe.directory /var/lib/ssoo/documents
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV SSOO_RELEASE_SHA=${SSOO_RELEASE_SHA}

COPY --from=builder /app /app
COPY --chmod=755 docker/node-tls-ca-entrypoint.sh /usr/local/bin/node-tls-ca-entrypoint
# 서버 프로세스는 node 사용자로 실행한다(엔트리포인트가 볼륨 소유권을 맞춘 뒤 권한을 내림).
# 서버가 이미지 안에 쓰는 곳: DMS 협업 상태 파일(apps/web/dms), SNS 이미지 기본 경로(apps/server/.runtime).
RUN mkdir -p /var/lib/ssoo/documents /var/lib/ssoo/document-ingest /var/lib/ssoo/document-storage/local \
      /var/lib/ssoo/models /app/apps/server/.runtime /app/apps/web/dms \
    && chown node:node /var/lib/ssoo/documents /var/lib/ssoo/document-ingest /var/lib/ssoo/document-storage/local \
      /var/lib/ssoo/models /app/apps/server/.runtime /app/apps/web/dms

WORKDIR /app/apps/server

EXPOSE 4000

ENTRYPOINT ["node-tls-ca-entrypoint"]
CMD ["node", "dist/main.js"]
