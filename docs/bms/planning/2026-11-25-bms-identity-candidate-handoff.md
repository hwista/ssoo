# BMS 제품 명칭 이관 후보 인수 기록

> 최신 상태(2026-11-26): 공유 소스·DB28·로컬 서버/5웹 반영과 명칭·연결 인수 완료. [최종 인수 결과](2026-11-26-final-integration.md)를 따르며 아래는 이전 후보·동결 대기 시점의 기록이다.
> 2026-11-25 당시 격리 후보 검증 기록. 당시에는 공유 소스 동결·최종 병합·실제 로컬 반영이 미완료였다.
> 범위: 제품 정체성 및 기존 참조 호환. [실행 계획](2026-11-25-bms-identity-migration-plan.md), [이관 계약](../reference/product-identity-migration.md)을 따른다.

## 변경 결과와 보존 기준

정식명 `사업관리 시스템`, 약칭 `BMS`, 브랜드 `SSOOT Business`를 격리 후보의 웹·서버·패키지·Prisma/DB·빌드·실행 설정·현재 문서에 적용했다. 영업기회·영업 담당자·영업부 `SALES`·견적·계약·매출의 업무 모델과 처리는 유지한다. 기존 계약/고객/계정 ID, 사용자 작성 이름, 실행한 migration, 감사 이력, DMS 파일 경로는 제품 표시와 분리해 보존한다.

공유 작업본에는 계획·증거와 bms 문서 도메인 허용, 통합 담당이 승인한 공통 navigation/code DTO의 Swagger 설명 보완만 반영했다. `/tmp/ssoo-bms-rename-candidate`의 대규모 경로 이관을 공유 작업본에 덮어쓰지 않았으며 실제 DB·4000·3000~3004는 교체하지 않았다.

## 검증 결과

| 대상 | 확인한 결과 | 증거 |
|---|---|---|
| 플랫폼 | 서버+5웹 빌드 11 tasks, 서버 136 suites·1033 tests 통과 | `/tmp/bms-platform-guard2.log` |
| 최종 서버 | scope 업무 ID 보존 수정 이후 재빌드 통과 | `/tmp/bms-server-build-final.log` |
| 복제 DB v6 | 27 migrations·92 triggers·drift 0; 234표·182238행의 업무 값/기대 identity 변환 차이 0; 이전 26 checksum 보존 | `populated-preservation-final.json` |
| 새 DB/복원 | 빈 DB migration·seed·rollback·populated 백업/복원 통과 | `/tmp/bms-empty-baseline-v6.log` |
| DB 잔여 | schema·relation·column·constraint·trigger·function·type·default·description의 CRM 제품 참조 0; public 함수 포함 | `schema-residuals-v6.json` |
| 구조화 저장값 | 현재 카탈로그·DMS 설정/템플릿·ACL 의미 검사. 남은 과거 provenance/업무 ID/경로는 분류 | `database-residual-classification-v6.json` |
| 문서 | OpenAPI 554 operation과 런타임 목록 일치, TypeDoc 4종·ERD 5도메인 재생성, docs:verify 통과 | `/tmp/bms-docs-verify-final.log` |
| 원본 보존 | 기존 바이너리/이력 등 2939파일 보존, lockfile은 importer 경로만 변경, frozen offline install 통과 | `source-preservation-final.json` |
| 실제 화면 | 69개 경로·보기·상태 × PC/모바일 = 138캡처. 명칭·대상 표시·overflow·오류 기록 확인 | `browser-run2/accepted-inputs.json` |
| 실제 연결 | Admin→BMS 앱/이용권, Admin·PMS→BMS 업무 코드 각각 PC/모바일 8건. `bms` 서비스 필터와 `payment_term` 문맥 유지 | `browser-run2/actual-*-links.json` |
| 기존 참조 | 인증된 API 별칭 6쌍 동일 응답, 실제 재로딩으로 탭·고정·최근 기록·사용자 scope·그리드 복원 | `browser-run2/api-compatibility.json`, `storage-compatibility.json` |
| 시스템 문서 | 기존 표준 DOCX 4개 XML의 CRM/Sales 문자열 0. 기존 경로/파일 내용 보존 | `system-template-xml-final.json` |
| 사전 검사 | 후보 ordinary preflight 및 root DTO 보완 후 preflight 통과 | `/tmp/bms-preflight-final-clean.log`, `/tmp/bms-root-preflight-swagger.log` |

위 상대 증거는 `output/audits/bms-migration-20261125/`에 있다. 이 디렉터리는 로컬 증거이며 Git 추적 문서와 구별한다. 소스 묶음과 파일 해시는 `candidate-source-bundle.tar.gz`, `candidate-source-bundle.json`에 보관한다. 비공개 환경 파일, 의존성, 빌드 캐시와 브라우저 인증 정보는 묶지 않는다.

## 실제 화면 검수의 범위

BMS 업무 36개, 공개 인증 3개, 실제 데이터가 있는 계약/청구 상세 2개, Admin 9개, DMS 5개, PMS 5개, SNS 1개, BMS 공통 진입/팝오버 5개 및 로딩 완료한 DMS 표준 템플릿 3개 상태를 포함한다. 별칭과 추가 상태가 있으므로 69개 독립 프로그램이라는 의미가 아니다. 명칭 검수를 전체 CRUD·권한 조합·모든 사용성 검증 완료로 확대하지 않는다.

실제 계약/청구 상세는 복제 DB의 기존 검수 계약 1건만 일시 활성화하고 검수 후 원래 비활성 상태로 복원했다. 이력 트리거는 유지했으므로 QA의 감사 행은 추가됐다. 182238행 보존 비교는 이 브라우저 검수 전 시점이며 이후 QA 변경까지 원본과 동일하다고 주장하지 않는다. 실제 원본 DB에는 쓰지 않았다.

모바일에서 접힌 검색 조건, DMS 독립 셸, 숨겨진 MDI heading, 알림 닫기 버튼, 업무 코드 선택기의 locator를 잘못 가정한 초기 probe는 최종 집계에서 제외했다. 실제 DOM을 확인해 locator를 고친 재검수만 채택했다. 모바일 설정 헤더의 중복·말줄임은 변경 전 감사에도 있던 배치 문제이며 이번 제품명 이관으로 해소됐다고 주장하지 않는다.

남은 화면의 CRM/Sales 문자열은 `preserved-visible-legacy-values.json`에 분리했다. 영업부 SALES, 기존 사용자·고객명/ID, 과거 `CrmConfig.updateMany` 감사 문구, 기존 계약명, DMS 원본 경로다. 이를 새 브랜드 누락으로 처리해 사용자 기록을 덮어쓰지 않는다.

## 통합 전 필수 후속 작업

1. 통합 담당과 공용 소스 동결 시점을 확정한다. `pending-concurrent-source-changes.json`은 마지막 병합 이후 공유 변경의 파일별 해시 원장이다. 후보 검수 통과를 이 변경들의 통과로 대체하지 않는다.
2. 최신 Admin 입력/복구·공용 auth/shell/profile·탭 변경과 새 객체 진단 계약을 3way로 병합한다. 특히 `access-object-registry.ts`, `access-operations.service.ts`, `inspect-access.query.dto.ts`, 기존 CRM `access-object.provider.ts`, `access-inspection-object-context.spec.ts`의 `objectIdKind=registry`·업무 code/숫자 ID/소유 조직 구분을 BMS에서도 유지한다. 검사 계약이 런타임 권한을 변경하지 않는지 재검증한다.
3. 통합 후 새 소스 지문으로 preflight·서버 테스트·5웹 빌드·문서 생성·이름 잔여 검색 및 실제 화면/호환 회귀를 실행한다. TypeDoc의 격리 저장소 remote/source-link 경고는 최종 실제 revision 기준 재생성으로 해결한다. 공용 `/tmp/ssoo-app-runtime.lock`과 실제 메모리를 확인해 순차 실행한다.
4. DB·문서 자산·환경·서버/5웹 이미지의 일치하는 복구 묶음을 확보하고 기존 쓰기 서버/작업자를 정지한 상태에서 migration과 실행본을 함께 전환한다. `ssoo-crm`과 `ssoo-bms`가 동시에 3001을 점유하지 않게 한다. 새 seed로 원본 업무 데이터를 교체하지 않는다.
5. 실제 4000·3000~3004에서 다시 읽기/이동 검수하고 격리 QA와 별도 증거로 기록한 뒤 완료를 판단한다.

## 동결 전 추가 통보: 운영 상태와 공통 조회

통합 담당의 후속 통보를 최종 병합 대상으로 추가한다. 아래 변경은 현재 BMS 후보의 138캡처·1033테스트 통과 범위에 포함하지 않는다.

- 기존 CRM `operations/launch-readiness.service.ts`: 이미 계산한 checks의 차단·주의 원인을 `reason`에 요약하는 읽기 전용 보완. BMS 경로로 병합하고 Admin 운영 상태에서 원인이 보이는지, 기술 ID가 설명을 대신하지 않는지 PC·모바일로 재검수한다. 업무 편집 책임은 소유 앱에 둔다.
- 공통 membership `inactiveReason`: 기록의 활성 여부와 실제 이용 효력을 구별하는 사유를 보존한다. 만료·회수·조건 불충족의 표시와 기존 접근 판정이 일치하는지 확인한다.
- 공통 AI 작업 `targetTitle`: projection에서 업무 대상 제목을 조회하는 보완을 보존한다. BMS source/entity 식별자 이관 후 제목 매칭, 제목이 없는 경우의 복구 가능한 표시, 기존 조회 권한을 확인한다.

소스 동결 전 작업이므로 담당자의 구현·검증 완료 통보 뒤 최종 파일 해시와 범위를 확정한다. 공유 소스나 검수 완료 후보의 제품 코드를 이 통보만으로 덮어쓰지 않는다.

## 동결 전 추가 통보: 이력의 원본 대상 이동

통합 담당이 재현한 앱 역할의 플랫폼 역할 화면 오연결과 완료 신청의 대기목록 이동 시 대상 유실 보완을 최종 병합 대상으로 추가한다. 기존 BMS 후보 검증 범위에는 포함하지 않는다.

- `common/access/operation-history.service.ts`: 역할의 소유 `application_code`로 목적지를 결정하는 변경을 보존한다. BMS 앱 역할은 해당 앱 역할 화면으로 연결하고 플랫폼 역할과 혼동하지 않아야 한다. 과거 이력의 CRM 앱 식별자 호환도 재확인한다.
- `packages/web-auth/src/application-access.tsx`: URL의 `roleId`로 역할 선택을 복원하는 변경을 보존한다. BMS 경로·앱 식별자 이관 후 원래 역할 ID, 새로고침, 다른 앱 전환, 없거나 접근할 수 없는 대상의 안내를 확인한다.
- `ApprovalReviewsQueryDto`, `ListRegistrationRequestsQueryDto`: `requestId` 필터를 BMS 후보의 공통 API·문서에 함께 병합한다. 이력에서 완료 신청을 열어 상태와 대상이 유지되는지, 대기목록으로 되돌아가 대상을 잃지 않는지 PC·모바일로 검수한다. 식별자 필터를 추가해도 기존 조회/승인 권한 범위를 확대하지 않아야 한다.
- 최종 OpenAPI를 재생성해 두 query DTO의 `requestId` 명세·검증과 실제 처리의 일치를 확인한다. 현재 554 operation 일치 결과는 신규 필터 설명의 검증 증거가 아니다.

## 동결 전 추가 통보: PMS 미사용 메뉴 권한 종료

통합 담당이 `pms.menu.manage`의 실행 소비처 부재와 seed의 활성 재생성을 확인해 `20261125173000_retire_pms_legacy_menu_permission` launch migration 및 `13_permission_foundation.sql`을 보완했다. 2026-11-26 후속 통보에서 Admin QA 복제 DB 적용과 27 migration·92 trigger·drift 0, 빈 DB seed/rollback/복원, 독립 코드 검토 및 12개 rollback 검사 통과를 전달받았다. 이는 담당자 보고이며 BMS 병합본의 재검증 결과가 아니다. 실제 운영 DB 적용·BMS 후보 병합은 미완료다.

- 기존 권한 행과 역할 연결·이력을 보존하면서 해당 권한을 비활성화한다. `pms.access.manage`로 연결을 바꾸거나 신규 관리 권한을 자동 부여하지 않는다. PMS 권한 정리의 소유 변경으로 유지하고 BMS 개명에 흡수하지 않는다.
- 사용자 정의 메뉴 조건·일반 역할·조직·예외·프로젝트 참조가 있으면 migration이 중단되는 조건을 각각 복제 DB에서 검증한다. 정상 적용·재실행·seed 이후에도 비활성이 유지되는지, 기존 행/연결이 보존되는지 확인한다.
- seed13의 `ON CONFLICT ... DO UPDATE ... WHERE excluded.permission_code <> 'pms.menu.manage'`를 소스에서 확인했다. 기존 충돌 행은 활성 상태와 설명·감사 필드를 포함해 전체 보존하며, 없는 행만 비활성으로 삽입한다. 따라서 기존 활성 행을 seed로 먼저 비활성화해 migration의 사용자 정의 참조 검사를 우회하지 않는다. 최종 BMS 검증은 기존 활성/비활성 행의 seed 보존, 새 DB 비활성 삽입, migration 후 재seed 비활성 유지를 구별한다.
- 현재 BMS v6의 27 migration·이전 checksum 26개 보존 결과는 이 후속 migration을 포함하지 않는다. 두 신규 migration을 포함한 최종 후보는 새 복제 DB와 빈 DB/복원 검사로 검증한다. 다른 추가 migration이 없다면 총 28개가 되며 실제 동결 목록으로 확정한다.
- `verify-bms-identity-preservation.mjs`는 현재 신규 migration 1개를 정확히 요구한다. 병합 시 허용 목록을 두 명시적 migration으로 갱신하고, PMS 권한의 승인된 상태/설명/이력 변화만 별도 검증한다. 전체 권한 표나 역할 연결을 비교에서 제외해 통과시키지 않는다.
- Admin/PMS 메뉴 조건·역할 선택에서 사용 종료 권한을 새로 선택할 수 없는지, 기존 이력은 조회되는지, 실제 API가 검사하는 `pms.access.manage`와 기존 승인 범위가 유지되는지 재검수한다.

## 2026-11-26 통합 반영 조율: Admin 후보16

통합 담당은 Admin 후보16 QA·독립 검토 통과와 `output/playwright/admin-ux-integration-20261126/source.json`의 소스 2213개 고정을 통보했다. 해당 manifest의 존재·항목 수·SHA-256을 직접 확인했다. 후보16 QA 결과 자체는 담당자 보고로 구분하며, 최종 guard16 및 서버/5웹 운영 이미지 준비는 진행 중이다. 이를 완료로 기록하지 않는다.

- Admin 통합 반영 완료 통보 전까지 공유 작업본의 BMS rename과 제품 코드 수정을 보류한다. 현재 기록 갱신만 수행하며 실행 환경·DB·공용 잠금은 변경하지 않는다.
- 운영 DB는 통보 시점에 migration 26개다. PMS 구권한 사용자 정의 참조 5종이 0건으로 재확인됐고, 27번째 guarded retirement만 다음 Admin 통합에 적용 예정이라는 보고를 기록한다. BMS identity migration은 이 반영에 포함되지 않는다.
- 공통 OpenAPI 정본 554 operation과 실행 목록 일치, docs:verify 통과 및 TypeDoc 경고 26개 분리는 담당자 보고다. 실제 BMS 병합 후에는 BMS 경로·이름과 새 DTO 필터를 포함한 명세를 다시 생성·검증한다.
- 통합 완료 후 실행 이미지·DB 이력과 고정 소스 지문을 확인해 최종 BMS 병합의 기준선을 잡는다. 운영 DB가 PMS retirement를 포함한 27개가 된 새 백업을 기준으로 삼으면 BMS 추가 migration은 1개이고, 기존 26개 백업에서 비교하면 추가는 PMS retirement와 BMS identity 2개다. 보존 검사에서는 선택한 기준선과 정확한 migration 목록을 명시한다. 두 기준선의 수치를 섞지 않는다.

## 2026-11-26 후속 통합 상태: DB27 반영·최종 검수 진행

통합 담당은 비공개 운영 백업 후 PMS 권한 retirement를 적용해 DB27·92 trigger·drift 0을 확인하고 서버/5웹 반영·healthy·후보 이미지 ID 일치를 완료했다고 통보했다. 실제 Admin 34보기의 PC/390px 구조 검사와 원본 70개 독립 검토도 보고했다. 이 결과는 담당자 보고이며 BMS 이관 완료의 증거로 사용하지 않는다.

5앱 탭 회귀는 아직 진행 중이고, catalog에 남은 옛 목적지명을 보완하는 `common/access/access-operations.service.ts` 안내 4줄 수정 후 서버 후보를 빌드 중이다. 따라서 앞선 후보16 고정 manifest만으로 최종 공유 소스가 확정됐다고 판단하지 않는다. 이 후속 문구를 최종 BMS 병합에서도 보존하고 업무 소유 앱·목적지 이름이 일치하는지 확인한다.

공유 작업본의 BMS rename·제품 변경은 최종 완료 통보까지 계속 보류한다. 통합 담당이 인계할 DB27 기준 백업과 후속 source manifest를 받은 뒤 정확한 소스·실행 이미지·DB 이력을 확인한다. 이후 BMS identity migration 1개 추가를 기준으로 새 복제 DB에서 데이터 보존·최종 후보 검증을 진행하며, 과거 DB26→BMS27 결과를 새 기준선의 통과로 재사용하지 않는다. 비공개 백업 내용과 접속 정보는 문서·소스 묶음에 포함하지 않는다.

## 검수 자원

검수에는 복제 `bms_rename_qa_v6_20261125`, API 4500, 웹 3500~3504와 별도 DMS 자산 `/tmp/ssoo-bms-identity-qa`를 사용했다. 실행 중 여부는 후속 담당이 확인한다. 다른 세션의 DB·서버·공용 잠금을 종료하거나 삭제하지 않는다. 원본 백업과 격리 후보는 최종 병합/반영 검증까지 보존한다.

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-26 | DB27·실행본 반영 보고, 서버 안내 후속 수정·탭 회귀 진행 및 최종 통보 전 BMS 변경 보류 기록 |
| 2026-11-26 | Admin 후보16 고정 소스 확인·통합 완료 전 root 변경 보류·DB 비교 기준선 구분 |
| 2026-11-26 | Admin QA 권한 이관 검증 통보와 seed 기존 충돌 행 전체 보존 확인; BMS 병합 검증과 구분 |
| 2026-11-25 | PMS 미사용 메뉴 권한 종료 migration·seed, 사용자 정의 참조 중단 및 최종 DB 보존 재검증 추가 |
| 2026-11-25 | 역할 소유 앱·roleId 및 완료 신청 requestId 이동 보완과 OpenAPI 후속 검수 추가 |
| 2026-11-25 | 동결 전 운영 상태 reason·membership inactiveReason·AI targetTitle 후속 병합과 회귀 범위 추가 |
| 2026-11-25 | 격리 후보 검증 수치·증거·한계, 원본 보존과 최신 공통 변경 병합·실포트 재검수 게이트 기록 |
