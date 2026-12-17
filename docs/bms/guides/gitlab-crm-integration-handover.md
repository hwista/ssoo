# GitLab CRM 작업 → BMS 통합 인수인계

> 2026-12-17 통합. 대상: GitLab `development`에 CRM 이름으로 작업하던 팀원과 이후 BMS 작업자.
> 통합 커밋: `343976a8`..`3507d204`(이식), `d52fd896`(병합 기록), `f48888f3`(HANDOFF). GitHub `launch/rebaseline-20260721`과 GitLab `development`가 같은 커밋을 가리킨다.

## 1. 무슨 일이 있었나

- 2026-11-25에 앱 이름이 CRM에서 **BMS(사업관리 시스템)**로 바뀌었다. 앱·서버 모듈·DB 스키마·권한 코드·타입 경로가 모두 `bms`가 정본이다. 근거와 기존 참조 호환 규칙은 [BMS 제품 명칭과 기존 참조 이관 계약](../reference/product-identity-migration.md)을 따른다.
- GitLab `development`에는 그 개명 이전 커밋 `bb783855`를 기준으로 팀원 커밋 **23개**(2026-11-10~12-15, seulki.kim)가 올라가 있었다. 이 커밋들은 `apps/web/crm`, `modules/crm`, `crm` 스키마를 수정하므로 BMS 코드 위에 그대로 병합할 수 없었다.
- 팀원 작업은 지우지 않고 **기능 단위로 BMS 코드에 다시 구현(이식)**했다. 이식 커밋마다 `Ported-from: <원 커밋>`과 공동 작성자 표기를 남겼다. 그다음 팀원 브랜치를 병합 커밋 `d52fd896`(트리는 BMS 그대로)으로 이력에 연결해 GitLab에 강제 push 없이 올렸다.
- 병합 커밋 메시지의 "26 commits"는 잘못 센 숫자이며 실제는 23개다.

결과적으로 **CRM 이름의 경로·마이그레이션·스크립트는 저장소에 더 이상 없다.** 같은 기능은 아래 대응표의 BMS 위치에 있다.

## 2. 이어서 작업하는 방법

팀원 커밋 23개는 통합된 `development` 이력에 그대로 들어 있다(팀원 마지막 커밋 `b5894b23`이 통합본의 조상). 코드만 CRM→BMS 개명에 맞춰 다른 위치로 옮겨졌다.

1. 받기
   - **push하지 않은 로컬 작업이 없으면** 빨리 감기로 받는다.
     ```bash
     git switch development
     git pull --ff-only
     ```
   - **push하지 않은 CRM 기준 커밋이나 수정이 있으면** 먼저 보관한 뒤 원격에 맞춘다(`--ff-only`가 실패하는 경우도 같다).
     ```bash
     git switch development
     git add -A && git commit -m "wip: crm local"   # 커밋하지 않은 수정이 있을 때만
     git branch keep/crm-local
     git fetch origin
     git reset --hard origin/development
     ```
2. 의존성과 Prisma Client를 다시 만든다.
   ```bash
   pnpm install
   pnpm db:generate
   ```
3. 로컬 개발 DB는 새로 만든다: `pnpm db:setup`(데모 데이터). CRM 이름 마이그레이션 5개가 적용된 기존 DB에 통합본 마이그레이션을 올리면 같은 표를 다시 만들다가 충돌한다(4절). 사내 준운영도 같은 이유로 새로 구성했다(7절).
4. 보관한 CRM 작업(`keep/crm-local`)은 rebase하지 말고, 3절 대응표로 경로를 바꿔 BMS 파일에 다시 적용한다. 개명 때문에 rebase는 대부분 충돌한다. 적용이 끝나면 보관 브랜치는 지워도 된다.
5. 새 작업은 `apps/web/bms`, `apps/server/src/modules/bms`, `packages/types/src/bms`, DB `bms` 스키마에서 한다. 커밋 scope는 `web-bms`, `server`, `database`, `types`, `docs`를 쓴다.
6. 로그인·사용자 동기화(`user.service.ts`)나 조직·계정 시드를 고칠 계획이면 먼저 맞춘다. 조직·계정 실데이터 작업([조직·계정 실데이터 가이드](../../common/guides/org-account-data.md)의 결정 항목)이 같은 곳을 바꾼다.
7. 사내 준운영(lsiddms01)은 2026-12-17 DB를 새로 구성했으므로 데모 계정(`admin` 등)으로 로그인한다. 이전 준운영 계정·데이터는 백업에만 있다.

## 3. 이름 대응표

| CRM(팀원 브랜치) | BMS(현재) |
|---|---|
| `apps/web/crm/**` | `apps/web/bms/**` (포트 3001 동일) |
| `apps/web/crm/src/app/api/crm/**` | `apps/web/bms/src/app/api/bms/**` |
| `apps/server/src/modules/crm/**` | `apps/server/src/modules/bms/**` |
| `packages/types/src/crm/**` | `packages/types/src/bms/**` |
| DB 스키마 `crm`, 테이블 `crm_*` | 스키마 `bms`, 테이블 `bms_*` |
| 권한 `crm.*` (예: `crm.labor-unit-price.read`) | `bms.*` (예: `bms.labor-unit-price.read`) |
| API `/api/crm/*` | `/api/bms/*` (구 경로는 서버·웹에서 호환 연결) |
| `lib/crmCommonCodeOptions.ts` | `lib/bmsCommonCodeOptions.ts` (`useBmsCodeLabel` 추가) |
| `lib/crmNavigation.ts`, `lib/crmWorkspaceRoutes.ts` | `lib/bmsNavigation.ts`, `lib/bmsWorkspaceRoutes.ts` |
| `lib/useLaborUnitPriceLookup.ts` | `lib/useBmsLaborUnitPriceLookup.ts`, `lib/laborUnitPrices.ts` |
| `components/pages/settings/CrmCodeManagement.tsx` | `components/pages/settings/BmsCodeManagement.tsx` |
| `lib/useCrmDefaultBusinessOrganization.ts` | 이식 안 함. `components/common/BusinessOrganizationField.tsx`의 `useBmsDivisionQueryDefault`(BMS 사업부 기본값)가 대신한다 |
| 트리거 `90_crm_labor_unit_price_h_trigger.sql` | `93_bms_labor_unit_price_h_trigger.sql` (90번은 이미 사용 중) |
| `packages/database/scripts/crm-transaction-reset.mjs` | `packages/database/scripts/bms-transaction-reset.mjs` |
| `scripts/verify-crm-quote-parity.mjs` | `scripts/verify-bms-quote-parity.mjs` |
| `docs/crm/reference/labor-unit-price.md` | `docs/bms/reference/labor-unit-price.md` |
| 내부인력 단가 메뉴(팀원 브랜치에는 메뉴 행 없음) | 사이드바 `bms.labor-unit-price` `/labor-unit-prices` (마이그레이션 `20261217150000`, 시드 41) |

## 4. 마이그레이션 대응

팀원 마이그레이션 5개는 같은 내용을 BMS 이름의 마이그레이션으로 다시 만들었다. **파일 이름이 달라서 Prisma는 서로 다른 마이그레이션으로 본다.**

| 팀원(CRM) | BMS | 차이 |
|---|---|---|
| `20261130090000_crm_labor_unit_prices` | `20261217110000_bms_labor_unit_prices` | 테이블 `bms.bms_labor_unit_price_m/_h`, 트리거 93 |
| `20261201090000_crm_contract_dates` | `20261217120000_bms_contract_dates` | 같음 |
| `20261204090000_crm_business_plan_customer_name` | `20261217130000_bms_business_plan_customer_name` | 같음 |
| `20261207090000_crm_business_codes` | `20261217100000_bms_business_codes` | **기존 저장 값을 새 코드로 변환한 뒤** 목록 밖 코드를 지운다(5절) |
| `20261208090000_crm_quote_seller_seal` | `20261217140000_bms_quote_seller_seal` | 같음 |
| (없음) | `20261217150000_bms_labor_unit_price_menu` | 사이드바 메뉴 행 |

- 개명 마이그레이션 `20261125090000_bms_product_identity`가 `crm` 스키마를 `bms`로 옮긴다. CRM 이름 마이그레이션 5개가 이미 적용된 DB(팀원 개발 DB, 사내 스테이징 DB)는 그대로 `migrate deploy`하면 같은 열·테이블을 두 번 만들려다 실패한다. 이런 DB는 별도 전환 절차가 필요하다(7절).
- 새로 만드는 DB와 CRM 마이그레이션이 없는 DB는 그대로 `migrate deploy`하면 된다.

## 5. 사용자 확정 사항 (2026-12-17)

| 항목 | 팀원 원안 | 통합 결정 |
|---|---|---|
| 조직 통합 `87dd0dd6`(모든 사업 조직을 division 1000 하나로 합치는 수동 SQL) | 다른 조직 삭제, 사용자 소속 1개로 축소 | **반영 안 함.** 승인된 BMS 조직 범위 설계(본부>사업부>팀 유지, 팀→사업부 매핑, [설계](../planning/2026-12-11-organization-scope-design.md))와 충돌한다. "한 사업부로 운영"은 BMS 조직 매핑으로 대신한다 |
| 사업 코드 고정 목록 `f82c8238` | 목록 밖 코드 삭제, 저장 값은 그대로 | 고정 목록(수금조건 A~U 21개, 사업구분 A/SI/SO/M/G, 계열 A/B/Z, 인력등급 5개) **+ 기존 저장 값 변환**(예: `SI 구축`→`SI`, `NET30`→`G`, 매핑 없는 계열→`Z`). 변환할 수 없는 사업구분·수금조건이 있으면 마이그레이션이 멈춘다 |
| 사업계획 등록 금액 단위 `df092ce7` | 원 단위 입력 | **원 단위로 전환.** 로컬의 BigInt 정확 계산과 엑셀 임포트(원 단위)는 유지 |
| 예상 계약일자·계약일자 `58e608c0`, `f65fc084` | 저장 시 필수, 날짜 없으면 인력 행 추가 막음 | **팀원 원안 그대로.** 기존 빈 값은 채우지 않으며, 기존 건을 고칠 때 날짜를 입력해야 한다 |

## 6. 커밋별 처리

| 팀원 커밋 | 내용 | 처리 |
|---|---|---|
| `4eb525af`, `8a9e3adb`, `6700340e`, `3eee2a61`, `f32b8183`, `8a112940` | 원가 그리드를 매출 위로, 탭 전환, 뒤로가기 링크 제거, 취소→목록, 다른 탭 새로고침 | `2c46a216` |
| `cab78303`, `34f79726` | 상단 툴바 고정·폼 폭 1380px | 이식 안 함. 공용 `SsooWorkspacePage` 틀(1325px, 상단 동작 영역)이 이미 처리 |
| `fbcb87d8` | 큰 금액 오류 안내 | `a1a4b821`(셀 이름이 들어간 오류). 원 단위 전환으로 억원 문구는 원 단위로 바뀜 |
| `41ae6c42` | 월별 실적 고정 열 병합 | `220cd703` |
| `61727c03`, `e2cbcbe5` | 인력등급 `labor_grade` 코드·순서 | `20a3281f`, `b0446c45`(Admin 목록), `014d3245`(선택 UI) |
| `2d42bd6d`, `f65fc084` | 내부인력 단가, 등급 선택 시 단가 채움 | `7a5d1c27`(서버·DB), `014d3245`(화면), `c860e5fa`(메뉴) |
| `58e608c0` | 예상 계약일자·계약일자 필수 | `fbbb0307`(서버), `4a8a6e96`(화면) |
| `e4c2f4cf` | 사업계획 고객사 열 | `75e9ae8d`(서버), `8a105360`(화면) |
| `f82c8238`, `2e5ec111` | 코드 고정 목록, 데모 시드 변환, 거래 초기화 스크립트 | `20a3281f`. 화면 코드명 표시는 `d569c990`, `561ae00d` |
| `7886e2b0` | 상세 화면 코드명 표시 | `d569c990` |
| `df092ce7` | 원 단위 입력·엑셀 행 붙여넣기 | `151b9fa8`. 페이지 틀 부분은 공용 틀이 처리 |
| `8130d618` | 회사 견적서 양식·직인 업로드 | `3eb792e8`(서버), `433d2222`(화면) |
| `87dd0dd6` | 조직 통합 SQL + 로그인 시 조직 자동 생성 중단 | 조직 통합 SQL은 반영 안 함(5절). 로그인 조직 처리 변경은 사용자 결정(2026-12-17)으로 반영했다(8절) |
| `b5894b23` | 사업계획 기본 조직 = 사용자 주 소속 | 이식 안 함. BMS 사업부 기본값(`useBmsDivisionQueryDefault`)이 대신 |

통합 중 추가로 고친 것: 새로 만든 DB에서 BMS 사업부 매핑이 없어 등록이 막히던 문제(시드 `62_bms_demo_org_units.sql`), 코드 변환 뒤 원시 코드가 보이던 화면 6개(`561ae00d`), 작업 폴더(worktree) 훅이 저장소 git 설정을 덮어쓰던 문제(`343976a8`).

## 7. 사내 스테이징 서버 상태

- 스테이징(lsiddms01)은 GitLab `development` push 때마다 CI가 자동 배포한다. 지금은 **팀원 CRM 버전(파이프라인 #231)으로 정상 동작 중**이다.
- 통합 커밋 `f48888f3`의 파이프라인 #232는 verify 단계에서 멈췄다(`[release] Manifest must contain all seven services`). 스테이징의 마지막 배포 기록에 `crm` 서비스가 있고, 통합 코드는 `bms`를 기대하기 때문이다. 이후 단계는 실행되지 않았고 스테이징은 바뀌지 않았다.
- 읽기 전용 조사(파이프라인 #233 진단): 스테이징 DB는 launch baseline 이전(compat) DB이고, 팀원 CRM 마이그레이션 5개가 compat 이력에 기록돼 있다. 저장 값은 변환되지 않았고(`업무 시스템`, `클라우드 전환`, `monthly` 등), `업무 시스템`은 변환표에 없다.
- **사용자 결정(2026-12-17): 스테이징 DB를 전체 새로 구성한다.** 기존 계정·업무 데이터는 백업에만 남고, 통합 버전 기준(마이그레이션 이력 + 데모 시드)으로 다시 만든다. 절차는 [배포 가이드](../../dms/guides/deployment.md)의 "1회 DB 초기화"를 따른다. 마커 `scripts/ci/staging-db-reset-from`이 교체 대상 release(`231-b5894b23…`)를 적고, `db_check`가 빈 DB 구성을 먼저 리허설한 뒤 수동 `deploy_dev`에서 백업 → 앱 정지 → DB 재생성 → 마이그레이션·데모 시드 → 앱 교체 순으로 실행한다. 첫 성공 배포 뒤 마커는 자동으로 무효가 된다.
- 마지막 성공 기록의 `crm` 서비스는 CI가 `bms`로 읽고, 배포 시 이전 `crm` 컨테이너(포트 3001)를 지운다. 같은 상황의 다른 서버에도 이 처리가 적용된다. CRM 마이그레이션 이력을 그대로 둔 채 업그레이드하는 경로는 만들지 않았다(DB를 새로 구성하므로).
- **결과(2026-12-17):** 파이프라인 #234 `deploy_dev` 성공. 준운영은 통합 BMS 버전(`acd9ee0a`)이고 DB는 새로 구성됐다. 로그인은 데모 계정(`admin` 등)이며, 기존 준운영 계정·데이터는 서버의 release 234 `staging-backup`에만 있다. 마커 파일은 사용 후 지웠다.
- 진행 상황은 `HANDOFF.md`의 최신 항목을 따른다.

## 8. 보류·확인할 것

- `87dd0dd6`의 로그인 조직 처리 변경: 사용자 동기화(`apps/server/src/modules/common/user/user.service.ts`)가 레거시 부서·고객사 코드로 조직을 새로 만들거나 이름을 바꾸지 않고, 같은 코드의 활성 조직이 있을 때만 소속을 잇게 한 변경이다. 사용자 결정(2026-12-17)으로 반영했다. 로컬 코드는 이미 이름 덮어쓰기를 하지 않았으므로, 남은 조직 생성만 없앴다. 조회 기준은 영구 코드가 아니라 연계 키(`source_code`)다(조직코드는 `ORG-######` 발급).
- 사업계획 입력 중에는 금액에 천 단위 구분이 없고 저장·새로고침 뒤에 표시된다(팀원 원안과 같음).
- 사업명이 비어 있는 계획 행은 실적 화면 사업명 칸에 계열 코드가 보인다(서버 대체 표시, 실제 DB에는 계획 행이 없음).
- 검증하지 못한 범위: 견적 parity 스크립트(전용 데이터 필요), 계정별 권한 범위, 모바일 화면. 검증 내역은 [CHANGELOG](../../CHANGELOG.md) 2026-12-17 항목을 따른다.

## Changelog

| 날짜 | 변경 |
|---|---|
| 2026-12-17 | 최초 작성: GitLab CRM 커밋 23개 BMS 통합 인수인계 |
| 2026-12-17 | 7절: 스테이징 읽기 전용 조사 결과와 DB 전체 새로 구성 결정·절차 반영 |
| 2026-12-17 | 7절: 준운영 DB 초기화·배포 결과 기록 |
| 2026-12-17 | 2절: 빨리 감기 받기와 보관 후 맞추기를 나누고, 개발 DB 새로 구성·준운영 로그인·조율 대상 추가 |
| 2026-12-17 | 6·8절: `87dd0dd6` 로그인 조직 처리 변경 반영 |
