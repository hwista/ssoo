# @ssoo/database

> SSOO 서비스의 데이터베이스 스키마 및 Prisma 클라이언트 패키지

---

## 📋 개요

`@ssoo/database`는 **Prisma ORM**을 사용하여 데이터베이스 스키마를 정의하고, 타입 안전한 DB 클라이언트를 제공하는 패키지입니다.

### 왜 이렇게 만들어졌나?

```
Prisma를 별도 패키지로 분리한 이유:

1. 스키마 중앙화
   └── DB 스키마 변경이 한 곳에서만 이루어짐

2. 클라이언트 공유
   └── 여러 서비스에서 동일한 Prisma 클라이언트 사용 가능

3. 마이그레이션 관리
   └── DB 버전 관리가 독립적으로 가능
```

---

## 📁 구조

```
packages/database/
├── prisma/
│   ├── schema.prisma    # 데이터베이스 스키마 정의
│   ├── seeds/           # 초기 데이터 SQL
│   └── triggers/        # 히스토리 트리거 SQL
├── scripts/
│   ├── apply-triggers.ts  # 트리거 적용
│   ├── check-data.ts      # 데이터 검증
│   ├── export-dbml.js     # DBML 내보내기
│   ├── render-dbml.js     # DBML 렌더링
│   ├── run-sql.ts         # SQL 실행
│   └── split-dbml.js      # DBML 분리
├── src/
│   └── index.ts         # Prisma 클라이언트 export
├── dist/                # 빌드 결과물
├── package.json
└── tsconfig.json
```

---

## 🗄️ PostgreSQL 멀티스키마 구조

### 스키마 분리 원칙

| 스키마 | 접두사 | 설명 | 테이블 수 |
|--------|--------|------|-----------|
| `common` | `cm_*` | 공통코드/사용자/인증/세션/조직/권한 foundation (모든 시스템 공유) | schema.prisma 기준 |
| `pms` | `cm_*`, `pr_*` | PMS 전용 (메뉴, 프로젝트) | schema.prisma 기준 |
| `dms` | `dm_*` | 문서 관리 시스템 | schema.prisma 기준 |

### Prisma 설정

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  schemas  = ["common", "pms", "dms"]
}
```

> **Note**: Prisma 6.x부터 `multiSchema`가 stable 기능으로 전환되어 `previewFeatures` 설정이 필요 없습니다.

---

## 📊 주요 모델

### common 스키마 (플랫폼 공통코드·사용자 관련)

| 모델 | 테이블명 | 설명 |
|------|----------|------|
| `CmCode` | `cm_code_m` | 공통 코드 마스터 |
| `CmCodeHistory` | `cm_code_h` | 공통 코드 이력 |
| `User` | `cm_user_m` | 사용자 마스터 |
| `UserHistory` | `cm_user_h` | 사용자 변경 이력 |
| `UserAuth` | `cm_user_auth_m` | 인증 계정 bridge |
| `UserAuthHistory` | `cm_user_auth_h` | 인증 계정 변경 이력 |
| `UserSession` | `cm_user_session_m` | 세션 bridge |
| `UserSessionHistory` | `cm_user_session_h` | 세션 변경 이력 |
| `UserInvitation` | `cm_user_invitation_m` | 초대 bridge |
| `UserInvitationHistory` | `cm_user_invitation_h` | 초대 변경 이력 |
| `Organization` | `cm_organization_m` | 공통 조직 마스터 |
| `OrganizationHistory` | `cm_organization_h` | 조직 변경 이력 |
| `UserOrganizationRelation` | `cm_user_org_r` | 사용자-조직 관계 bridge |
| `UserOrganizationRelationHistory` | `cm_user_org_h` | 사용자-조직 관계 변경 이력 |
| `Permission` | `cm_permission_m` | 공통 permission vocabulary |
| `PermissionHistory` | `cm_permission_h` | permission 변경 이력 |
| `Role` | `cm_role_m` | system/global role vocabulary |
| `RoleHistory` | `cm_role_h` | role 변경 이력 |
| `RolePermission` | `cm_role_permission_r` | role baseline grant |
| `RolePermissionHistory` | `cm_role_permission_h` | role-permission 변경 이력 |
| `OrganizationPermission` | `cm_org_permission_r` | 조직 baseline grant |
| `OrganizationPermissionHistory` | `cm_org_permission_h` | 조직 baseline grant 변경 이력 |
| `UserPermissionException` | `cm_user_permission_exception_r` | 사용자별 permission exception |
| `UserPermissionExceptionHistory` | `cm_user_permission_exception_h` | 사용자 permission exception 변경 이력 |

```prisma
model User {
  id              BigInt   @id @default(autoincrement()) @map("user_id")
  isSystemUser    Boolean  @default(false) @map("is_system_user")
  loginId         String?  @unique @map("login_id")
  userName        String   @map("user_name")
  email           String   @unique
  roleCode        String   @default("viewer") @map("role_code")
  userTypeCode    String   @default("internal") @map("user_type_code")
  userStatusCode  String   @default("registered") @map("user_status_code")
  // ... 생략
  @@map("cm_user_m")
  @@schema("common")
}
```

### pms 스키마 (PMS 전용)

#### 메뉴
| 모델 | 테이블명 | 설명 |
|------|----------|------|
| `Menu` | `cm_menu_m` | 메뉴 마스터 |
| `RoleMenu` | `cm_role_menu_r` | 역할별 메뉴 권한 |
| `UserMenu` | `cm_user_menu_r` | 사용자별 메뉴 권한 |

#### 프로젝트 관련
| 모델 | 테이블명 | 설명 |
|------|----------|------|
| `Project` | `pr_project_m` | 프로젝트 마스터 |
| `ProjectStatus` | `pr_project_status_m` | 프로젝트 상태별 상세 |
| `ProjectRolePermission` | `pr_project_role_permission_r` | PROJECT_MEMBER_ROLE 기반 프로젝트 capability 매핑 |
| `Deliverable` | `pr_deliverable_m` | 산출물 마스터 |
| `DeliverableGroup` | `pr_deliverable_group_m` | 산출물 그룹 |
| `CloseConditionGroup` | `pr_close_condition_group_m` | 종료조건 그룹 |

```prisma
model Project {
  id              BigInt   @id @default(autoincrement()) @map("project_id")
  projectName     String   @map("project_name")
  statusCode      String   @map("status_code")  // request, proposal, execution, transition
  stageCode       String   @map("stage_code")   // waiting, in_progress, done
  ownerOrganizationId BigInt? @map("owner_organization_id")
  // ... 생략
  @@map("pr_project_m")
  @@schema("pms")
}
```

---

## 🔧 Prisma 클라이언트

### 싱글톤 패턴

```typescript
// src/index.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' 
      ? ['query', 'error', 'warn'] 
      : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export * from '@prisma/client';
export default prisma;
```

---

## 📦 사용 방법

### Server에서 사용

```typescript
// apps/server/src/modules/pms/project/project.service.ts
import { prisma } from '@ssoo/database';

async findAll() {
  return prisma.project.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' }
  });
}
```

---

## 🛠 개발 명령어

```powershell
# Prisma 클라이언트 생성
pnpm db:generate

# 폐기 가능한 로컬 DB 스키마 실험 (마이그레이션 없이)
pnpm db:push:unsafe-local

# 새 DB/launch-managed DB 마이그레이션 적용 및 상태 확인
pnpm db:migrate:deploy
pnpm db:migrate:status

# launch-managed 개발 DB에서 다음 migration 생성
pnpm db:migrate -- --name <migration_name>

# 빈 일회용 DB에서 launch baseline/schema/35 seed/native constraint/79 trigger 재현성 검증
pnpm db:baseline:verify

# 실제 DB의 migration checksum/native contract/pending/drift 사전 검증
pnpm db:runtime:verify -- --phase=schema

# trigger까지 포함한 실제 DB 전체 계약 검증
pnpm db:runtime:verify

# DB launch 계약 단위 테스트
pnpm db:contract:test

# Prisma Studio (DB GUI)
pnpm db:studio

# TypeScript 빌드
pnpm build
```

### 보안 환경 (SSL 이슈 시)

```powershell
$env:NODE_EXTRA_CA_CERTS='C:\secure\company-root-ca.pem'
pnpm config set cafile 'C:\secure\company-root-ca.pem'
node ./node_modules/prisma/build/index.js generate
pnpm db:push:unsafe-local
```

TLS 인증서 검증 비활성화는 사용하지 않습니다. 사내 프록시 CA가 없으면 보안팀에 승인된 PEM 배포를 요청합니다.

---

## 🌱 Seed 데이터

초기 데이터는 `prisma/seeds/` 폴더에서 관리됩니다.

배포 초기화는 `DB_INIT_SEED_MODE=upgrade`가 기본이며 기존 DB에 seed를 재실행하지 않습니다. 빈 DB만 명시적인 `bootstrap`으로 `apply_reference_seeds.sql`의 기준정보 20개를 적용하거나, 로컬 폐기 DB에서 `demo`로 개발 master를 실행할 수 있습니다. 운영/리허설은 upgrade로 고정하며 demo는 strict/production에서 거부합니다. 최초 계정/온보딩과 공급자·템플릿 준비는 별도 절차입니다. 기존 DB의 필수 기준정보 변경은 seed 수정이 아닌 launch migration으로 관리합니다. [DB 가이드](../../docs/common/guides/database-guide.md#7-seed-데이터)에 실행 조건과 격리 검증 명령을 설명합니다.

### 파일 구조

| 파일 | 스키마 | 설명 |
|------|--------|------|
| `00_user_code.sql` | common | 사용자 유형/상태 코드 |
| `01_project_status_code.sql` | common | 프로젝트 상태 코드 |
| `02_project_deliverable_status.sql` | common | 산출물 제출 상태 |
| `03_project_close_condition.sql` | common | 종료조건 코드 |
| `04_project_handoff_type.sql` | common | 핸드오프 유형 |
| `05_menu_data.sql` | pms | 메뉴 마스터 데이터 |
| `06_role_menu_permission.sql` | pms | 역할별 메뉴 권한 |
| `07_user_menu_permission.sql` | pms | 사용자별 메뉴 권한 |
| `09_project_request_sample.sql` | pms | PMS 프로젝트/요청 샘플 |
| `10_project_member_task_issue_code.sql` | common | PMS 멤버/태스크/이슈 코드 |
| `11_demo_users_customers.sql` | common+pms | 데모 사용자/고객사 및 로그인 계정 |
| `12_org_foundation_bridge.sql` | **common** | 데모 업무 조직(사업부 1000 전선/기계ITO사업부) 하나와 내부 데모 사용자 소속 |
| `12_demo_project_members.sql` | pms | 프로젝트별 데모 멤버 배정 |
| `13_permission_foundation.sql` | **common** | permission/role foundation vocabulary 및 admin baseline |
| `13_demo_tasks.sql` | pms | 프로젝트별 데모 태스크 |
| `14_pms_project_policy_foundation.sql` | common+pms | PMS project capability vocabulary / baseline |
| `14_demo_milestones.sql` | pms | 프로젝트별 데모 마일스톤 |
| `15_dms_access_policy_foundation.sql` | **common** | DMS access feature baseline |
| `15_demo_issues.sql` | pms | 프로젝트별 데모 이슈 |
| `16_sns_access_policy_foundation.sql` | **common** | SNS access feature baseline |
| `16_demo_deliverables_conditions.sql` | pms | 프로젝트별 데모 산출물/종료조건 |
| `17_demo_project_access_context.sql` | common+pms | Docker 런타임 검증용 PMS owner/org baseline |
| `99_user_initial_admin.sql` | **common** | 초기 관리자 계정 |
| `apply_all_seeds.sql` | - | 전체 실행 스크립트 |

### 실행 방법

```powershell
# 전체 실행
psql -U appuser -d appdb -f prisma/seeds/apply_all_seeds.sql

# 개별 실행
psql -U appuser -d appdb -f prisma/seeds/00_user_code.sql
```

---

## ⚡ 히스토리 트리거

모든 마스터 테이블은 트리거를 통해 변경 이력이 자동 기록됩니다.

### 트리거 파일 구조

| 파일 | 스키마 | 설명 |
|------|--------|------|
| `01_cm_code_h_trigger.sql` | common | 공통 코드 이력 |
| `02_cm_user_h_trigger.sql` | **common** | 사용자 이력 |
| `03~11_pr_*.sql` | pms | 프로젝트 관련 이력 |
| `12~14_cm_menu_*.sql` | pms | 메뉴/권한 이력 |
| `23_cm_user_auth_h_trigger.sql` | **common** | 인증 계정 이력 |
| `24_cm_user_session_h_trigger.sql` | **common** | 세션 이력 |
| `25_cm_user_invitation_h_trigger.sql` | **common** | 초대 이력 |
| `26_cm_organization_h_trigger.sql` | **common** | 조직 이력 |
| `27_cm_user_org_h_trigger.sql` | **common** | 사용자-조직 관계 이력 |
| `28_cm_permission_h_trigger.sql` | **common** | permission vocabulary 이력 |
| `29_cm_role_h_trigger.sql` | **common** | role vocabulary 이력 |
| `30_cm_role_permission_h_trigger.sql` | **common** | role baseline grant 이력 |
| `31_cm_org_permission_h_trigger.sql` | **common** | 조직 baseline grant 이력 |
| `32_cm_user_permission_exception_h_trigger.sql` | **common** | 사용자 permission exception 이력 |
| `apply_all_triggers.sql` | - | 전체 설치 스크립트 |

### 실행 방법

```powershell
psql -U appuser -d appdb -f prisma/triggers/apply_all_triggers.sql
```

---

## 🧹 CRM 거래 데이터 초기화

개발·운영 DB의 CRM 거래 데이터(영업기회, 계약, 사업계획, 원가계획 입력, 고객활동, 보고 확정, 작업 이력, DMS handoff 기록과 그 이력)를 지운다. 기준정보(사업연도, 내부인력 단가, CRM 설정, 견적 판매자, 고객, AMS 업체·업체-WBS 매핑)는 남긴다. 고객의 원천 영업기회와 업체-WBS 매핑의 계약 참조는 FK(SET NULL)로 끊긴다.

```bash
pnpm db:crm-transaction-reset                       # dry-run: 대상·건수만 출력
pg_dump ... > backup.sql                            # 실제 삭제 전 백업 필수
CRM_TRANSACTION_RESET_CONFIRM=<host:port/db> pnpm db:crm-transaction-reset -- --apply
```

- 확인값은 dry-run이 출력하는 대상(`host:port/db`)과 정확히 같아야 한다. 하나의 트랜잭션으로 지우고 남은 행이 있으면 롤백한다.
- 분류되지 않은 `crm` 테이블이 있으면 실행을 거부한다. 새 CRM 테이블을 추가하면 `scripts/crm-transaction-reset.mjs` 목록에 먼저 분류한다.
- 운영은 개발 → 운영 백업 복원본 리허설 → 운영 순서로 진행한다. DMS 저장소로 넘긴 계약·견적 문서는 DB와 별개라 따로 정리한다.

## 🔗 의존성

| 패키지 | 버전 | 용도 |
|--------|------|------|
| `@prisma/client` | ^6.x | Prisma ORM 클라이언트 |
| `prisma` | ^6.x | Prisma CLI (개발용) |
| `typescript` | ^5.x | TypeScript 컴파일러 |

---

## 📌 스키마 변경 가이드

1. `prisma/schema.prisma` 수정
2. `@@schema("common")` 또는 `@@schema("pms")` 지시어 확인
3. Prisma 클라이언트 재생성: `pnpm db:generate`
4. 폐기 가능한 로컬 DB의 임시 실험은 `pnpm db:push:unsafe-local`, 새 DB/launch-managed DB 배포는 `pnpm db:migrate:deploy`
   - 보존 중인 pre-baseline dev volume에도 필요한 비파괴 변경이면 `prisma/compat/`에서 canonical launch migration을 `\ir`로 참조하는 compatibility bridge를 함께 둡니다.
5. 필요시 트리거/시드 파일에 스키마 prefix 반영
6. 필요시 `@ssoo/types`에 해당 타입 추가

운영 이력 정본은 `prisma.launch.config.ts`가 가리키는 `prisma/launch-migrations/`입니다. 기존 `prisma/migrations/` SQL은 pre-baseline volume 호환용으로 보존합니다. 기존 `db:push` 명령은 호환 alias로 유지하지만 신규 작업에는 사용하지 않습니다. 두 db push 명령은 local/compose host의 dev/test/local/scratch/tmp/candidate DB만 허용하고 production/strict mode는 거부합니다. 기존 DB를 baseline 처리할 때는 백업 후 schema drift가 0인 경우에만 `DATABASE_URL=... DB_BASELINE_RESOLVE_CONFIRM=0_launch_baseline pnpm db:baseline:resolve`를 실행합니다. 운영 시작 전에는 `pnpm db:runtime:verify`가 통과해야 합니다.

---

## Changelog

- 2026-12-08: `59_crm_demo_code_values.sql`(apply_all_seeds 전용) 추가. 데모 거래 데이터의 이전 사업구분·계열·수금조건 값(예: 내부SI→SI, 삼성→Z, monthly→L)을 확정 업무 코드값으로 바꾼다. crm 스키마의 이력(_h)이 아닌 모든 테이블의 business_type·industry_line·payment_term_code 열이 대상.
- 2026-12-15: 업무 조직을 사업부 하나로 통합하는 운영 스크립트 `scripts/consolidate-business-organization.sql` 추가(미리보기 기본, `-v apply=true` 반영, `-v target_code`·`-v target_name` 필수, 반영 전 pg_dump 백업 필수). 데모 시드 12·17·59가 조직 1000 하나만 쓰도록 변경.
- 2026-12-08: `20261208090000_crm_quote_seller_seal`로 `crm.crm_quote_seller_profile_m/_h.seal_storage_ref`(VARCHAR(300), nullable) 추가. 견적서 대표이사 옆 직인 이미지 저장소 참조. 이력 트리거 함수에 새 컬럼 반영(`73_crm_quote_seller_profile_h_trigger.sql` 동기화).
- 2026-12-07: `20261207090000_crm_business_codes`로 CRM 업무 코드(수금조건 21·사업구분 5·계열구분 3·인력등급 5)를 확정 목록으로 맞춤. 목록 밖 코드는 삭제(cm_code_h 이력 남음). `57_crm_launch_operations.sql`은 원장 값에서 코드를 모으던 방식 대신 같은 목록을 넣고, `58_crm_source_uiux_reference.sql`은 코드를 따로 등록하지 않아 새 환경(db:setup, bootstrap, demo)도 이 목록만 갖는다. 두 목록이 같은지 `db:contract:test`(TC-DB-10)가 확인.
- 2026-12-07: CRM 거래 데이터 초기화 스크립트 `scripts/crm-transaction-reset.mjs`(`pnpm db:crm-transaction-reset`) 추가. 기본 dry-run, `--apply`와 대상 확인값이 있어야 삭제. 테이블 분류 테스트를 `db:contract:test`에 포함.
- 2026-12-04: `20261204090000_crm_business_plan_customer_name`로 `crm.crm_business_plan_line_d.customer_name`(VARCHAR(200), NOT NULL DEFAULT '') 추가. 사업계획 행의 선택 입력 '고객사'. 라인 이력 테이블은 없어 트리거 변경 없음.
- 2026-12-01: `20261201090000_crm_contract_dates`로 `crm.crm_opportunity_m/_h.expected_contract_date`, `crm.crm_contract_m/_h.contract_date`(DATE, nullable) 추가. 영업기회·계약 이력 트리거 함수에 새 컬럼 반영(`66_crm_opportunity_h_trigger.sql` 동기화).
- 2026-11-30: `20261130090000_crm_labor_unit_prices`로 CRM 내부인력 단가 `crm.crm_labor_unit_price_m`/`crm_labor_unit_price_h`, 이력 트리거(`90_crm_labor_unit_price_h_trigger.sql`), `crm.labor-unit-price.read/manage` 권한을 추가. 사업연도·인력등급 유일 인덱스. [기능 계약](../../docs/crm/reference/labor-unit-price.md).
- 2026-09-30: `20260930100000_move_common_codes`로 공통코드 마스터/이력을 `common`으로 이전하고 `/api/codes` 모듈을 CommonModule로 이관. 도메인 의미·특화 화면은 각 서비스 소유로 유지. [소유권 계약](../../docs/common/explanation/architecture/common-code-ownership.md).
- 2026-09-30: `20260930090000_move_crm_business_years`로 사업연도와 이력을 `crm.crm_business_year_m`/`crm_business_year_h`로 이전. 공용 코드의 `biz_year` 재생성을 CHECK로 차단. `scripts/verify-crm-business-year-migration.mjs`로 populated 이전·rollback·이력 보존을 검증.

- 2026-09-17: 프로젝트 사용자 설정과 변경 이력, 보기 값 제약을 추가. launch migration 12개·trigger 84개, 빈 DB 설치·데이터 백업 복원·drift 0 검증. [계약](../../docs/common/reference/db/pms-user-settings.md).

| 날짜 | 변경 내용 |
|------|----------|
| 2026-08-20 | `dm_user_document_activity_m/_h`와 trigger를 추가해 DMS 사용자별 성공 문서 열람을 감사 가능한 홈 최근 문서 정본으로 저장 |
| 2026-07-22 | 운영 strict baseline mode, 실제 DB release-ready verifier, DB 계약 테스트, local-only db push 경계 추가 |
| 2026-07-20 | launch migration 정본, 일회용 baseline verifier, zero-drift baseline resolve 절차 추가 |
| 2026-04-21 | `dm_document_comment_m` 및 대응 history table/trigger를 추가해 DMS `comments/discussion` metadata 의 canonical relation 분리를 시작 |
| 2026-04-09 | `cm_permission_m`, `cm_role_m`, `cm_role_permission_r`, `cm_org_permission_r`, `cm_user_permission_exception_r` 및 대응 history table/trigger, permission foundation seed를 추가 |
| 2026-04-09 | `cm_organization_m`, `cm_user_org_r` 및 대응 history table/trigger, legacy user/customer 기준 org foundation bridge seed를 추가 |
| 2026-04-09 | `cm_user_auth_m`, `cm_user_session_m`, `cm_user_invitation_m` 및 대응 history table/trigger를 추가해 auth foundation bridge를 도입 |
