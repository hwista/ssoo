# BMS 최종 병합·통합 인수 결과

> 2026-11-26. 사용자 승인 명칭 변경 작업을 계속한다. Admin 통합 완료 인수 후 최신 소스를 격리 후보에 병합·검수하고 공유 작업본 경로 이관까지 반영했다. 실제 로컬 DB·서버/5웹 전환, healthy와 실포트 명칭·연결 검수까지 완료했다. 클라우드 배포 및 전체 업무 CRUD 재검수 완료를 뜻하지 않는다.
> [기존 후보 인수 기록](2026-11-25-bms-identity-candidate-handoff.md), [제품 이관 계약](../reference/product-identity-migration.md)을 따른다.

## 고정 기준선

- Admin 최종 정본 `output/playwright/admin-ux-integration-20261126/source-menu-labels.json`의 2213개 소스 해시와 실제 공유 소스가 일치했다. 전체 작업본 7645파일을 `/tmp/ssoo-bms-final-root-20261126`에 별도 보존했다. 비공개 환경 파일과 output은 포함하지 않았다.
- 인계 DB27 백업의 SHA-256을 확인하고 `bms_final_before_20261126`, `bms_final_qa_20261126`에 실제 복원을 완료했다. archive 목록 확인만으로 복원 성공을 주장하지 않았다.
- 새 비교 기준은 PMS 권한 retirement가 이미 적용된 DB27이다. 따라서 이번 BMS 이관에서 추가할 migration은 `20261125090000_bms_product_identity` 1개이며 최종 합계는 28개다. 이전 DB26→BMS27 결과와 구분한다.

## 병합과 현재 결과

| 대상 | 현재 결과 |
|---|---|
| 최신 공통 소스 | 격리 후보 132파일 반영: clean 3way 90개, 이전 후보와 최신 소스를 비교해 해결한 42개. 생성 문서 210개는 재생성 대상으로 분리 |
| 제품명·호환 검사 | BMS identity 검사 통과. 영업 업무, 기존 업무 ID·DMS 경로·환경변수/API 호환 보존 |
| 원본 보존 | 바이너리/역사 파일·lockfile 불투명 checksum 보존 검사 통과 |
| 실제 백업 복원 | 비교용·이관용 DB 두 개 모두 migration27 확인 |
| BMS 신규 migration | 이관용에 1개만 적용, 총28개 |
| 업무 데이터 | 234표·191720행의 업무 값 및 예상 identity 변환 차이0, 이전27 checksum 보존 |
| DB 구조 | 28 migration·92 trigger·drift0, CRM 구조/설명 잔여0 |
| 빈 DB·복원 | migration/seed/rollback/populated 백업 복원 통과 |
| 전체 guard | 구 링크 보완 후 두 번째 전체 guard 통과: 서버140 suites·1051 tests, 서버와5웹 빌드 |
| 생성 문서·최종 preflight | OpenAPI 실행목록554개 일치, TypeDoc/DB 문서 재생성, docs:verify·preflight 통과 |
| 격리 QA 브라우저 검수 | 75상태·PC/모바일150캡처, 실제 연결14흐름, API6쌍·브라우저 저장 복원 통과. 계약 fixture 원복. 이전138캡처와 분리 |
| 공유 root rename·운영 반영 | root3086파일 반영, 후보와8660파일 일치, product2625파일 해시 고정. 실제 DB28·서버/5웹 반영 및 이미지7개 일치·healthy. 실포트73상태·146캡처·14연결·API6쌍·저장 복원 통과 |

최초 병합 preflight는 정확한 migration 목록 검사에서 BMS 신규 항목 누락을 검출했다. 목록에 BMS와 PMS retirement를 모두 명시하고 해당 DB 계약 10개 테스트를 재실행해 통과했다. 실패 로그는 `/tmp/bms-final-merged-preflight.log`에 보존하며 최종 preflight와 구분한다.

## 실제 화면에서 발견한 기존 역할 링크 회귀

새 Admin 빌드에서 `accessApp=crm&roleId=663`을 열면 플랫폼 앱으로 fallback돼 기존 BMS 역할을 찾지 못하는 회귀를 재현했다. `browser-run3-db27/legacy-role-link-before.json`과 원본 캡처를 보존했다. 공용 역할 보기에서 구 앱 코드만 BMS로 해석하고 역할 ID·보기는 유지하도록 보완했다. 자동 URL 교체로 역할 조건을 지우지 않는다. 수정 이전/도중의 1차 guard를 최종 소스 통과로 사용하지 않고 두 번째 전체 guard 및 새 브라우저 증거를 요구한다.

## 배포 이력 호환 보완

기존 Docker 보관 이력은 `crm` 태그로 남아 있어 BMS 서비스 목록만 허용하면 오래된 세대 정리가 실패한다. 기존 태그 이름을 유지하면서 역사 서비스 `crm`을 허용했고, CRM 세대에서 BMS 세대로 전환하는6회 반복 배포 fixture를 추가했다. storage60개 검사 통과. 이 후속은 실행 UI·서버 소스를 바꾸지 않는다.

## 공유 작업본 적용 검증

폴더 이동 후 내부 파일명도 변경하는114개 구 파일이 남아 최초 root preflight에서 검출됐다. 원본 해시와 대응 BMS 파일을 대조한 후 중복만 제거했다. 시작한 서버 빌드는 중단하고 재시작했다. 이후 후보와 root8660파일이 일치했고 root preflight2·diff 검사가 통과했다. 원본 스냅샷과 기존 dirty 변경을 보존하며 커밋·push는 하지 않았다.

소스 잔여289파일을 역사·호환·업무·원본 경로·불투명 데이터로 분류했다. TypeDoc 검색/탐색/계층 압축 색인12개를 실제 해제한 결과 구 제품명은0건이다. `final-root-residual-classification.json`, `final-generated-search-index-audit.json` 참조.

## 실제 로컬 전환

- 최종 서버·db-init·Admin/BMS/PMS/DMS/SNS 이미지를 공용 잠금 아래 순차 빌드했다. 원본6서비스를 정지한 상태에서 신규 DB27 백업을 만들고 별도 before DB에 실제 복원했다. 비공개 복구 묶음은 `output/private/bms-identity-20261126/`에 보관하며 원본소스7645파일 해시도 검증했다.
- 호스트에서 읽을 수 없는 root 소유 ingest 파일은 권한을 바꾸지 않고 정지 원본 컨테이너의 Docker copy로 백업했다. 이 단계에서는 migration을 실행하지 않았다. 모든 자산 백업을 확보하고 체크섬을 재검증한 뒤 이어갔다.
- BMS migration1개만 추가: DB28/92trigger/drift0. 새 before DB와 실제 DB를 비교해234표·192725행의 기대 identity 변환/업무 값 차이0, 기존27migration checksum 보존. 이후 서버를 시작했으므로 인증·조회 감사 기록의 후속 증가와 구분한다.
- 새 실행 이미지7개 일치, 플랫폼+5웹 readiness6개 통과. 구 `ssoo-crm` 컨테이너는 정지 보존, 새 `ssoo-bms`가3001 사용. 기존 bind파일118개 바이트 보존(변경 가능한 Git 내부 메타데이터는 제외), 실제 DB 구조·설명 CRM잔여0.
- 기존 CRM 로그인 세션을 재로그인 없이 새로고침해 SSOOT Business와 BMS탭으로 이어짐을 확인했다. `payment_term` 조건과 원본 CRM탭 저장 키도 유지한다. 로컬 런타임 복구 감시 기준선을 새 이미지/구성으로 재등록했다.
- 격리 TypeDoc에서 Git 소스 링크가 빠진 부분은 root에서 재생성했다. 대표 기존 소스링크9개 복원, 압축색인12개 재검사 구명칭0. 오류0, 경고는 common26/PMS server44/PMS web48/types1로 별도 기록한다.

## 실제 포트 검수와 완료 범위

- 실제 3000~3004/API4000에서 73개 화면 상태를 1280px/390px로 확인하고146개 원본 캡처와13개 검토 시트를 검토했다. BMS 전체 메뉴·공개 인증·프로필·알림·구 URL, Admin 앱/역할/이용권/승인, PMS 소유 코드 이동, DMS 정책/표준 템플릿, SNS 공용 표시를 포함한다.
- 실제 연결14흐름에서 BMS 역할663/664, 승인된 신청28 및 가입 신청의 대상과 `roleId`/`requestId`, 공통 코드 `payment_term` 문맥을 확인했다. API6쌍의 응답 일치와 기존 탭·고정·최근 기록·사용자 scope·그리드 저장 설정의 호환 복원도 통과했다.
- API 배치가 Admin 화면에 머문 채 BMS 웹의 상대 API를 조회한 검수 스크립트 오류는 BMS로 명시 이동한 후 재실행했다. 중단된 배치와 JSON 파싱 실패를 통과로 집계하지 않았다.
- 코드 표는 렌더 안정화 후 실제3행의82px 높이와 작업 버튼3개가 행 안에 들어감을 확인하고 화면 크기 변경 후 반복 검수했다. 최초 빈 DOM 선택 결과는 증거에서 제외했다. 통합 검색의 초기 로딩 캡처는 결과 없음 상태까지 별도로 기다려 확인했다.
- 화면의 CRM/Sales 잔여83건은 영업부, 기존 계정/고객 이름·업무 ID, 원본 문서 파일/경로, 과거 감사 기록·신청 사유로 분류했다. 변경해야 할 현재 제품명으로 미분류된 잔여는0건이다. 공통 인증 화면의 SSOT 표시는 플랫폼 브랜드로 유지한다.
- 격리 QA는75상태·150캡처·14흐름으로 별도 기록한다. 계약/청구 상세2상태는 복제 DB fixture로 확인하고 원복했으며 실제 데이터 상태를 바꾸어 재현하지 않았다. 실제 검수는 명칭·읽기·연결 중심으로, 모든 업무 저장/승인 시나리오나 전반적 사용성 완료를 주장하지 않는다. 기존 Preview 설명·내부 기술 정보 노출 등 명칭 외 후속 화면 검토는 별도 과제다.
- 제품 소스2625파일 해시를 유지했고 병행 Admin/PMS/DMS/SNS 변경을 보존했다. 커밋·push와 외부 클라우드 배포는 수행하지 않았다. 이전 이미지·정지 CRM 컨테이너·비공개 DB/자산/소스 백업을 복구용으로 보존한다.

증거 루트: `output/audits/bms-migration-20261125/`. `final-integration-progress.json`, `final-root-residual-classification.json`, `populated-preservation-live-cutover.json`, `schema-residuals-live-final.json`과 `local-integration-20261126/runtime-verification.json`에서 소스·데이터·실행본을 확인한다. 격리 화면은 `browser-run3-db27/`, 실제 화면은 `browser-actual-20261126/verification.json`과 원본 캡처로 구분한다. 비공개 백업에 있는 환경·자격증명은 공개 검수 증거에 복사하지 않는다.

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-26 | 최신 공통 병합, DB27→BMS28 보존, 실제 로컬 서버/5웹 전환 및 PC/모바일 명칭·연결 인수 완료. 격리/실제 검수와 한계 구분 |
