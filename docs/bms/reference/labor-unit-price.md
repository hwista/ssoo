# BMS 내부인력 단가

> 변경일: 2026-12-17 (GitLab CRM 작업 `2d42bd6d`의 서버·DB 이식, `61727c03`·`2d42bd6d`·`df092ce7`·`f65fc084`의 웹 이식)

사업연도별로 인력등급의 표준원가와 SI판가를 관리한다. 금액 단위는 원/M·M(월 단가)이다.

## 위치와 권한

| 구분 | 내용 |
|---|---|
| 웹 화면 | BMS `/labor-unit-prices` (`components/pages/labor-unit-prices/LaborUnitPriceManagementPage.tsx`, 공용 `SsooWorkspacePage`·`SsooDataGrid` `bms-labor-unit-prices`, 추가·수정 대화상자는 `SsooFormGrid`). 웹 프록시 `app/api/bms/labor-unit-prices`, 클라이언트 `lib/laborUnitPrices.ts`. 탭 경로·제목은 `lib/bmsWorkspaceRoutes.ts`, 화면 연결은 `components/layout/ContentArea.tsx`에 등록했다. |
| 사이드바 메뉴 | BMS 사이드바는 `common.cm_menu_m`을 읽는다. '내부인력 단가'(`/labor-unit-prices`, GitLab CRM에서는 '내부원가 등록' 위) 메뉴 행은 아직 없어 별도 등록이 필요하다. 그 전에는 탭 경로로만 열 수 있다. |
| 서버 | `modules/bms/labor-unit-price`, `/api/bms/labor-unit-prices` (GET `?year=`, POST, PUT `:id`, DELETE `:id`) |
| 데이터 | `bms.bms_labor_unit_price_m` |
| 변경 이력 | `bms.bms_labor_unit_price_h` (함수 `bms.fn_bms_labor_unit_price_h_record`, 트리거 `trg_bms_labor_unit_price_m_h_record`, C/U/D, 트리거 파일 `93_bms_labor_unit_price_h_trigger.sql`) |
| 공용 타입 | `@ssoo/types/bms`의 `BmsLaborUnitPrice`, `BmsLaborUnitPriceCreateInput`, `BmsLaborUnitPriceUpdateInput`. 도메인 권한 feature `canReadLaborUnitPrice`, `canManageLaborUnitPrice` |

`bms.labor-unit-price.read`(정렬 276)는 기본 admin/manager/user/viewer 역할에, `bms.labor-unit-price.manage`(277)는 admin 역할에 부여한다. 같은 권한·역할 연결이 launch migration과 `seeds/18_bms_access_policy_foundation.sql`에 있다. 서버는 요청마다 권한을 검사한다. 사업연도·인력등급 기준 정보라 BMS 사업부 범위(조직 범위)는 적용하지 않는다.

## 규칙

- 사업연도는 2000~2100 정수다. 화면의 연도 목록은 BMS 사업연도 관리의 활성 연도를 사용한다.
- 인력등급은 BMS 업무 코드 `labor_grade`의 코드값을 저장한다. 등록할 때 활성 인력등급만 허용한다. 이후 코드를 비활성화해도 기존 단가는 유지되며 화면에 코드명으로 표시된다. 업무 코드 관리(BMS 시스템 설정 > 업무 코드)에 '인력등급' 유형이 있다.
- 같은 사업연도에 같은 인력등급은 하나만 등록할 수 있다. DB 유일 인덱스 `ux_bms_labor_unit_price_m_year_grade`로 보장하고, 서버는 중복을 409와 "{연도}년 {등급} 단가가 이미 등록되어 있습니다." 안내로 돌려준다. 화면의 추가 대화상자는 이미 등록된 등급을 선택 목록에서 제외한다.
- 표준원가와 SI판가는 0 이상 1,000억 원 이하의 정수다. 수정에서는 금액과 메모만 바꿀 수 있다. 연도나 등급을 바꾸려면 삭제 후 다시 등록한다.
- 삭제는 행을 실제로 지우고, 삭제 직전 값은 이력에 `D`로 남는다.
- `pnpm db:bms-transaction-reset`은 이 표를 기준정보로 남긴다.

## 영업기회·계약 적용

영업기회 등록과 계약 등록의 원가·매출 라인 '등급'은 `labor_grade` 코드 선택(`components/common/LaborGradeSelect.tsx`, 표 셀 컨트롤)이다. 목록에 없는 기존 등급 값은 그대로 보여 준다. 단가 적용은 `lib/useBmsLaborUnitPriceLookup.ts`가 담당하며 서버 저장 로직은 바꾸지 않았다(화면 입력 보조).

| 행 | 단가 | 매출단가 |
|---|---|---|
| 내부용역원가 | 표준원가 | SI판가(매출 연동 시 연결 매출 단가로 반영) |
| 용역매출 중 '내부' | SI판가 | - |
| 외부용역원가, 외부 용역매출, 상품 | 적용하지 않음 | - |

- 기준 연도: 영업기회는 '예상 계약일자', 계약은 '계약일자'의 연도다.
- 기준일이 비어 있으면 원가·매출 행 추가 시 "예상 계약일자(계약일자)를 먼저 작성해야 합니다." 오류 안내(`showSsooErrorAlert`)를 띄우고 행을 추가하지 않는다.
- 등급을 고르는 순간 단가를 채운다. 채운 뒤 직접 고친 단가는 유지하고, 등급을 다시 바꾸면 직접 고친 값이 있어도 새 단가로 덮어쓴다. 등급을 비우면 단가는 그대로 둔다.
- 해당 연도·등급의 단가가 없으면 단가는 그대로 두고 "2027년 고급 단가가 등록되어 있지 않습니다." 같은 안내를 원가·매출 라인 위에 보여 준다. 단가를 아직 못 읽었거나 조회에 실패하면 그 사유를 같은 자리에 보여 준다.
- 기준일을 바꾸거나 이미 등급이 있는 행의 구분을 바꿔도 단가를 다시 계산하지 않는다. 등급을 다시 선택해야 적용된다.
- 단가는 창 포커스와 단가 화면의 등록·수정·삭제(`bms-labor-unit-prices-changed` 이벤트) 때 다시 읽는다.

## 배포

Launch migration `20261217110000_bms_labor_unit_prices`가 테이블, 이력 테이블과 트리거, 권한 코드와 역할 연결을 만든다.

## 검증 (2026-12-17)

- `pnpm -C apps/server test -- src/modules/bms/labor-unit-price src/modules/bms/access/access.service.spec.ts`: 연도·금액·ID 검증, 비활성/미등록 등급 거부, 중복 409, 수정·삭제 404, BigInt 직렬화, 권한 feature 포함 38개 통과.
- `pnpm --filter @ssoo/database db:contract:test`: launch migration 목록과 트리거 96개 계약.
- 실제 DB 복원본(격리 컨테이너)에 migration을 적용해 등록·수정·삭제 이력 C/U/D와 역할 연결 5건을 확인했다.
- 웹 이식(2026-12-17): `pnpm --filter web-bms exec tsc --noEmit`, `pnpm run verify:ssoo-frame:raw -- --skip-runtime`(양식·그리드 목록에 새 화면 등록) 통과. 브라우저 검수는 통합 확인에서 수행한다.

## 메뉴

BMS 사이드바 '내부인력 단가'(`bms.labor-unit-price`, `/labor-unit-prices`)는 `bms.labor-unit-price.read` 권한이 있는 사용자에게 보인다. Launch migration `20261217150000_bms_labor_unit_price_menu`와 시드 `41_platform_navigation.sql`이 등록한다.
