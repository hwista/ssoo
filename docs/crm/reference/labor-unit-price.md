# CRM 내부인력 단가

> 변경일: 2026-11-30

사업연도별로 인력등급의 표준원가와 SI판가를 관리하는 CRM 메뉴다. 금액 단위는 원/M·M(월 단가)이다.

## 위치와 권한

| 구분 | 내용 |
|---|---|
| 메뉴 | CRM 사이드바 '내부인력 단가'('내부원가 등록' 위) |
| 웹 경로 | CRM `/labor-unit-prices` |
| 서버 | `modules/crm/labor-unit-price`, `/api/crm/labor-unit-prices` (GET `?year=`, POST, PUT `:id`, DELETE `:id`) |
| 데이터 | `crm.crm_labor_unit_price_m` |
| 변경 이력 | `crm.crm_labor_unit_price_h` (트리거 `trg_crm_labor_unit_price_m_h_record`, C/U/D) |
| 공용 타입 | `@ssoo/types/crm`의 `CrmLaborUnitPrice`, `CrmLaborUnitPriceCreateInput`, `CrmLaborUnitPriceUpdateInput` |

`crm.labor-unit-price.read`는 기본 admin/manager/user/viewer 역할에, `crm.labor-unit-price.manage`는 admin 역할에 부여한다. 화면은 관리 권한이 없으면 조회 전용으로 표시하고, 서버도 요청마다 권한을 검사한다.

## 규칙

- 사업연도는 2000~2100 정수다. 화면의 연도 목록은 CRM 사업연도 관리의 활성 연도를 사용한다.
- 인력등급은 CRM 업무 코드 `labor_grade`의 코드값을 저장한다. 등록할 때 활성 인력등급만 허용한다. 이후 코드를 비활성화해도 기존 단가는 유지되며 화면에 그대로 표시된다.
- 같은 사업연도에 같은 인력등급은 하나만 등록할 수 있다. DB 유일 인덱스 `ux_crm_labor_unit_price_m_year_grade`로 보장하고, 서버는 중복을 409와 "{연도}년 {등급} 단가가 이미 등록되어 있습니다." 안내로 돌려준다. 화면의 추가 대화상자는 이미 등록된 등급을 선택 목록에서 제외한다.
- 표준원가와 SI판가는 0 이상 1,000억 원 이하의 정수다. 수정에서는 금액과 메모만 바꿀 수 있다. 연도나 등급을 바꾸려면 삭제 후 다시 등록한다.
- 삭제는 행을 실제로 지우고, 삭제 직전 값은 이력에 `D`로 남는다.

## 배포

Launch migration `20261130090000_crm_labor_unit_prices`가 테이블, 이력 테이블과 트리거, 권한 코드와 역할 연결을 만든다. `db:push`로 구성한 로컬 DB에는 이 migration SQL을 직접 실행해 반영한다.

## 검증

- `pnpm -C apps/server test -- src/modules/crm/labor-unit-price src/modules/crm/access/access.service.spec.ts`: 연도·금액·ID 검증, 비활성/미등록 등급 거부, 중복 409, 수정·삭제 404, BigInt 직렬화, 권한 feature 포함 36개 테스트.
- `pnpm db:contract:test`: launch migration 21개와 트리거 92개 계약.
- 2026-11-30 로컬 확인: 브라우저에서 메뉴·연도 선택·추가 대화상자·등록 후 목록 반영을 확인했다. API로 중복 409, 미등록 등급 400, 음수 금액 400(한국어 안내), 수정 200, 삭제 200/재삭제 404, 이력 C/U/D를 확인했다. 시험 데이터는 삭제했다.
