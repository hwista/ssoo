# 플랫폼 메뉴·권한 공통화 이행

> 2026-11-24 · 상태: 공통 구조 이행·로컬 실행 DB 반영·아래 범위의 최종 실화면 검증 완료. 커밋·원격 푸시는 수행하지 않음.

## 확정 기준

Admin/PMS/BMS의 메뉴·역할·기능·범위 할당은 플랫폼 공통 데이터 모델,
변경 처리, 판정 계약, 관리 컴포넌트를 사용한다. 앱별 테이블/API/화면 복제로
구분하지 않는다. 앱은 업무 대상과 소유·참여 사실, 실행 조건을 제공한다.
DMS의 문서 관계와 SNS의 고정 메뉴는 별도 업무 특성을 유지하며 공통 권한
기반 변경의 회귀 검증에 포함한다. 메뉴 분류 변경은 권한 부여가 아니다.

## 현행 구조 대응표

| 현행 정본/소비 | 현재 책임 | 이행 대상/보존 조건 |
|---|---|---|
| `common.cm_permission_m` | 기능 정의 | 앱·기능 정본 유지, 메뉴 접근과 업무 변경 구분 |
| `common.cm_role_m`, `cm_role_permission_r` | 전역 역할·기능 묶음 | 역할 정의와 범위 할당 분리 |
| `common.cm_service_grant_m` | 앱 이용권, 조직·역할·기간 | 앱 입장과 역할 부여의 의미 명시, 기존 기간·회수 보존 |
| `common.cm_org_permission_r` | 조직 권한 | 조직의 사용자 집합과 권한 대상 범위 혼동 방지 |
| `common.cm_user_permission_exception_r` | 사용자 기능/대상 예외 | 범위·기간·효과·우선순위와 사유 보존 |
| `pms.pr_project_role_permission_r` | 프로젝트 역할–기능 연결 | 공통 역할 계약으로 이행; 프로젝트 참여 사실은 PMS 소유 |
| `pms.cm_menu_m`, `cm_role_menu_r`, `cm_user_menu_r` | 메뉴·역할/사용자별 표시 접근 | ID·계층·이력·즐겨찾기와 기존 제한 보존; 표시 권한으로 업무 권한을 신규 부여하지 않음 |
| PMS `MenuService`, `RolePermissionService` | 별도 full/read/none 판정·수정 | 공통 처리로 대체, 기존 endpoint는 필요한 동안 동일 처리의 호환 진입점 |
| Admin `navigation.ts`, BMS `AppLayout.tsx` | 정적 메뉴·그룹·검색 | 공통 메뉴 정의/판정/트리 소비로 이행, URL·query·기능 보존 |
| `AccessFoundationService` | 기능·대상 판정 합성 | 공통 범위/기간/예외 계약 소비, 앱명 분기로 정책 구현하지 않음 |
| `ProjectAccessService`, `BmsAccessService` | 대상 관계와 기능 판정 | 업무 사실 제공과 공통 판정 연결; 서버 실행 검사 유지 |
| Admin/PMS의 역할·메뉴 편집 화면 | 서로 다른 편집 처리와 표현 | 공통 컴포넌트·변경 API 소비, 기존 진입점·복구·충돌 처리 보존 |

## 공통 계약

- 메뉴: 앱, 안정적 ID, 부모 ID, 분류/프로그램 구분, 순서, 목적지, 기능 연결.
- 기능: 안정적 코드, 소유 앱, 작업 의미. 프로그램과 기능은 일대일이 아니다.
- 역할: 안정적 ID, 소유 영역, 이름, 기능 집합. 역할명으로 권한을 추론하지 않는다.
- 할당: 주체(사용자/조직), 역할, 범위(플랫폼/앱/조직/대상), 유효기간,
  활성 여부와 변경 이력. 조직 주체와 대상 조직 범위는 다른 축이다.
- 예외: 주체, 기능, 동일한 범위, 허용/제한, 기간과 사유.
- 판정: 요청 주체·앱·작업·대상 문맥, 허용 여부, 적용한 할당/예외와 거부 근거.
- 업무 관계: 도메인이 권위 있는 관계를 제공한다. 클라이언트가 보낸 역할이나
  대상 조직을 신뢰해 권한을 부여하지 않는다.
- 기본 거부. 비활성/미래/만료 할당은 제외. 다른 앱/조직/대상으로 할당을
  확장하지 않는다. 조직 하위 전파는 명시적으로 정의된 경우에만 적용한다.
- 새 공통 판정에서 명시적 제한은 허용보다 우선한다. 기존 전역 관리자 우회와
  기존 action/object 예외 우선순위 차이는 비교 결과로 식별하고 조용히 바꾸지 않는다.

## 단계 및 완료 체크

- [x] 1. 전체 읽기/쓰기/판정/표시 소비 목록과 데이터 대응 확정
- [x] 2. 공통 계약·범위/조합 판정과 경계 테스트
- [x] 3. 공통 저장·변경 API·관리 컴포넌트, 충돌·회수·이력
- [x] 4. populated 이전 리허설, 이전/신규 판정 차이와 rollback 검증
- [x] 5. Admin/PMS/BMS 전 소비 전환, 기존 구현 중복 제거
- [x] 6. 문서·소스 재독해, 등록 프로그램 탐색 및 공통 관리 API/브라우저 검증, DMS/SNS 진입·조회 영향 검증

부분 단계 통과를 전체 적용 완료로 표기하지 않는다. 배포 이전의 소스 검증과
실제 배포 이미지에서 수행한 검증을 구분한다. 동시에 변경 중인 다른 작업을
이번 작업 성과에 포함하지 않는다.

## 이행 및 복구

기존 사용자/역할/메뉴/즐겨찾기 ID, 기간, 예외와 이력을 먼저 확보한다.
새 판정은 초기에는 비교용으로 실행하고 기존 결과와 차이를 기록한다.
차이는 보존 대상/명시된 정책 변경/구현 오류로 분류한다. 전환 범위마다
변경 정본은 하나로 유지한다. 호환 API는 동일 공통 변경 처리만 호출한다.
새 권한을 메뉴의 full 값에서 자동 확대하지 않는다. 기존 제한을 삭제해
이행 성공으로 처리하지 않는다. 실행 DB를 초기화하거나 bootstrap seed를
재적용하지 않는다. migration은 기존 데이터가 있는 폐기 가능 DB에서 먼저
검증하고 실제 환경 반영 전 복구 가능한 백업과 이행 증거를 남긴다.

## 검증 목록

| ID | 검증 | 요구 증거 |
|---|---|---|
| PA-01 | 동일 사용자의 앱/조직/대상별 다른 역할 | 서비스·API 허용/거부 행렬 |
| PA-02 | 플랫폼/앱 관리자 관리 범위 | 다른 앱 변경 거부, 개인 업무 접근 보존 |
| PA-03 | 부여·회수·만료·미래·제한 예외 | 판정 근거와 저장 이력 |
| PA-04 | 메뉴/URL/API/목록/대상 일치 | 모든 등록 프로그램별 검사, 신규 접근 확대 없음 |
| PA-05 | 트리 검색/상위 펼침/탭/탐색 경로 | desktop/mobile 실화면 |
| PA-06 | 공통 편집·충돌·실패 복구 | 세 앱 진입점에서 동일 API/컴포넌트 확인 |
| PA-07 | 기존 데이터 이전·재실행·복구 | populated DB와 기존 이력/ID/관계 비교 |
| PA-08 | DMS/SNS 기존 대상/공개 범위 | 영향받는 API와 실제 화면 회귀 |
| PA-09 | 전수 소비와 문서 일치 | 파일별 검사표, 미검증 0 또는 미완료 유지 |

브라우저는 정상 로그인 후 기본 로컬 Admin 3000/BMS 3001/PMS 3002 및
영향 앱에서 수행한다. desktop 1440×1000/mobile 390×844, 새로고침과 열린
탭의 권한 변경 반영, 관련 console/pageerror/requestfailed/HTTP 실패를
확인한다. mutation 검증은 원본 확보→작업→복원→동등성 검사 순서다.
증거는 `output/playwright/platform-navigation-access-20261123/`에 보관한다.

## 작업 기록

- 2026-11-23: 사용자 공통화 기준과 단계별 승인 범위를 기록. 현행 스키마,
  공통 resolver, PMS 메뉴/역할 서비스 및 Admin/BMS 정적 메뉴를 직접 확인.
  초기 `codex:preflight` 통과. 아직 이행·배포·브라우저 완료 아님.

### 구현 중인 공통 소유 경계

- `common/access/scoped-access*`: 주체·앱·조직·업무 대상·기간에 따른 공통 판정.
  `ApplicationAccessService`: 앱 역할 정의, 기능 연결, 직접 할당의 단일 변경 소유자.
  도메인 관계 역할은 해당 대상 유형에만 직접 할당할 수 있다.
- `common/navigation/NavigationService`: 동일 메뉴 데이터로 세 앱의 트리·개인
  예외·즐겨찾기를 계산한다. 메뉴 접근은 업무 실행 권한을 새로 부여하지 않는다.
  `NavigationAdminService`, `NavigationRoleService`: 계층과 메뉴별 역할 연결의
  변경 소유자. 기존 PMS API는 이 서비스의 호환 진입점이다.
- `web-auth/SharedApplicationAccess`, `SharedApplicationNavigationManagement`,
  `SharedApplicationMenuRoles`, `SharedApplicationMenuTree`: 세 앱의 공통 관리·표시
  컴포넌트. 앱은 열 탭의 식별자와 이동 콜백을 연결한다.
- PMS 프로젝트 역할·기능 연결은 `common.cm_role_m/cm_role_permission_r`로
  이전한다. 프로젝트 소유·참여·단계 담당 사실은 PMS에 남는다. 이전 테이블은
  원본 이력 보존을 위한 아카이브이며 새 변경 정본으로 사용하지 않는다.
- 메뉴 7개 테이블은 `ALTER TABLE ... SET SCHEMA common`으로 이전한다.
  기존 메뉴 ID, 사용자 예외, 즐겨찾기 ID·순서, 이력 키를 유지한다.
  PMS 코드 기준선은 `baseline_access_type` 데이터로 옮긴다. 활성/비활성
  역할 예외를 덮어쓰지 않는다. Admin/BMS 메뉴의 기존 경로와 쿼리를 유지한다.

### 구현 및 검증 근거

- 최신 전체 서버 135 suite / 1,025 test 통과. 순수 범위 판정 외에도 실제 서비스의
  입장·예외 합성, BMS 업무 코드와 대상 ID 구분, 전역 역할/앱 역할 경계를 검증했다.
- 실행 DB 백업을 폐기 가능한 DB에 복원해 기존 4,371행의 원본 컬럼·키·이력과
  기존 역할 4종 × 관리자 우회 2종 × PMS 메뉴 53개 = 424개 판정 동등성을 확인했다.
- 26개 migration, schema drift 0, trigger 92개, populated 이전·복원 검증 통과.
  실행 DB에도 적용했으며 bootstrap seed는 재적용하지 않았다. 검색어는
  `20261124020000_navigation_search_keywords`에서 이전했다.
- 실제 PostgreSQL 공통 서비스 통합 검증: 세 앱 역할 등록/수정/충돌,
  할당/회수/다른 앱 거부, 메뉴 계층/순환/3단계 제한/복구, 역할별 메뉴 충돌,
  즐겨찾기와 이력 확인 통과. 실행 업무 데이터를 수정하지 않는 복제 DB에서 수행했다.
- 실제 브라우저: 세 앱 역할 등록, 기능 연결, 할당, 회수·재부여, 메뉴
  등록/편집/비활성화/복구/이력, 역할별 메뉴 저장 확인. 메뉴 편집이 읽기 전용
  필드까지 전송해 400이 나던 오류를 수정한 후 세 앱에서 재확인했다.
- 실제 브라우저: 세 앱 메뉴·역할·할당의 409 충돌, 입력 보존,
  최신 상태 확인과 재저장 확인. 409는 이 검수에서 의도적으로 유발한 응답이다.
- 등록된 표시 프로그램 80개(Admin 20/PMS 34/BMS 26)의 목적지·화면 본문을
  순회했다. 조회 중인 본문을 완료로 간주하지 않도록 대기하며, 별도 검수 브라우저의
  탭 저장소를 초기화해 탭 개수 제한으로 다른 화면을 검사하는 오류를 제거했다.
  각 프로그램의 전체 업무 변경 흐름을 80개 모두 수행했다는 의미는 아니다.
- **최종 검수 통과:** 일반 사용자의 세 앱 관리 위임·회수 반영, 공통 편집기의
  미저장 탭 닫기/재조회 실패 복구, 모바일 탐색·편집 창 스크롤,
  DMS/SNS 진입·조회 회귀, 검수 데이터 정리와 최신 전체 guard.
  구체적인 검증 범위와 제외 사항은 아래 최종 증거표를 따른다.

### 코드·문서 직접 대조 기록

| 소유 경계 | 확인한 정본과 소비 | 판정 |
|---|---|---|
| 범위·기간·주체 판정 | `packages/types/src/common/scoped-access.ts`, `common/access/scoped-access.ts`, `scoped-access.service.ts` | 앱명/역할명별 허용 분기 없이 동일 판정 사용 |
| 앱 역할·직접 할당 변경 | `common/access/application-access.service.ts`, controller/DTO, history service | 앱 관리 권한, 범위 불변성, revision 잠금, 감사 이력 적용 |
| 전역 역할과 앱 역할 | `access-operations.service.ts`, `auth-registration.service.ts`, `user.service.ts`, `platform-admission.service.ts` | 앱 역할을 전역 역할로 부여하거나 관리자 우회로 해석하지 않음 |
| 업무 관계 | PMS `project-access.service.ts`, BMS `access.service.ts` | 도메인 관계 사실 유지, 기능 연결은 공통 역할 정의 소비 |
| 메뉴 변경 | `common/navigation/navigation-admin.service.ts`, `navigation-role.service.ts` | 단일 변경 소유자, 앱별 잠금, 3단계/순환/플랫폼 전용 보호 |
| PMS 호환 진입 | `pms/menu/menu.service.ts`, `role-permission.service.ts` | 공통 서비스 호출, 자체 메뉴 쓰기/코드 기준선 없음 |
| 탐색 표시 | Admin Sidebar, PMS MenuTree/AdminMenu, BMS AppLayout | `SharedApplicationMenuTree` 소비, 앱별 트리 재구현 없음 |
| 공통 편집 | `SharedApplicationAccess`, `SharedApplicationNavigationManagement`, `SharedApplicationMenuRoles` | Admin/PMS/BMS 동일 컴포넌트·API, 앱 데이터만 다름 |
| 목적지 등록 | BMS `routes.ts`, `bmsWorkspaceRoutes.ts`; 세 앱 ContentArea | BMS 공통 권한 경로의 middleware 누락 수정, 기존 경로/query 보존 |
| 문서·규칙 | `auth-system.md`, PMS menu-structure, BMS domain-access-policy, Codex/GitHub PMS·DB 지침 | 공통 계약 정본으로 갱신; 과거 계획에는 이행 문서 링크 명시 |

`verify-platform-navigation-contract.mjs`는 공통 소비/쓰기 소유/BMS 목적지 등록을
기존 frame guard에서 계속 확인한다. 정적 검사가 실화면 성공을 대신하지 않는다.

## Changelog

- 2026-11-26: 이전 PMS 메뉴 권한의 참조 보호 이관과 재시드 보존, 복제 DB 검증 및 미반영 범위를 기록했다.
- 2026-11-23: 플랫폼 탐색·접근 계약 분석을 기록했다.

### 2026-11-24 중간 진행 이력 — 최종 판정은 아래 증거표 기준

- 실행 DB 백업을 별도 폐기 가능 DB에 복원해 기존 4,371행의 원본 컬럼·키·이력과
  기존 역할 4종 × 관리자 우회 2종 × PMS 메뉴 53개 = 424개 판정 동등성을 확인했다.
  `packages/database/scripts/verify-restored-platform-access.mjs`는 검증 DB에만 적용한다.
- CRM 담당자 관계의 기능 묶음도 `crm.customer-owner`, `crm.opportunity-owner` 공통
  역할로 이전했다. CRM은 관계 사실을 제공한다. 기존 사용자 예외는 업무 코드 키를
  보존하고 새 범위 할당은 DB ID를 사용하도록 `scopedObjectId`로 명시했다.
- 중간 기준 preflight, 전체 lint, platform-guard(서버·5개 앱) 통과. 당시 실행 DB 25 migration,
  trigger 92개, schema drift 0. 기존 bootstrap seed를 실행 DB에 재적용하지 않았다.
- 브라우저 확인 중 이전 웹 이미지가 실행되는 것을 발견해 빌드/교체를 연속으로
  다시 수행했다. 서버 API와 실제 화면의 공통 컴포넌트 진입을 확인한 후 검수한다.
- Admin 실화면 역할 등록, 기능 연결 저장, 사용자 할당, 회수, 재부여, 변경 이력 확인 통과.
  PMS/CRM 동일 흐름, 탐색 전수/모바일/거부·충돌 검증은 진행 중이다.

- 후속 전체 platform-guard에서 동시 작업으로 추가된 CRM QueryClient 의존성 누락을
  발견했다. CRM은 해당 provider/캐시를 사용하지 않으므로 공통 탭 재마운트와
  Next 경로 새로고침으로 연결했다. 최종 guard는 수정 이후 다시 실행한다.
- 공통 편집기의 dirty 상태를 공통 MDI draft scope에 연결하고 세 앱 ContentArea에서
  등록했다. CRM 모바일 탐색 후 메뉴 닫기, 재조회 실패 시 마지막 판정·입력 유지도
  보완했다. 최종 이미지의 실제 화면 검증 결과는 후속 기록으로 확정한다.

### 2026-11-24 복구 후 최종 증거

증거 루트: `output/playwright/platform-navigation-access-20261123/`.
구조화된 최종 결과는 `final-verification.json`을 따른다. 비밀값이 포함될 수 있는
로그인 스크립트·로그는 증거 목록에 포함하지 않는다.

| 대상 | 결과 및 증거 |
|---|---|
| 최신 로컬 실행 이미지 | Admin `cb8f26df1f7b`, PMS `6b2d53038100`, CRM `6ce38ab5fcba`. 순차 빌드의 manifest list와 실행 컨테이너 Image 일치, 모두 healthy |
| 전체 플랫폼 검증 | `platform-guard-final.log`: 서버·5개 앱 빌드 및 서버 135 suite / 1,025 test 통과. 중단된 이전 빌드는 제외 |
| 규칙·타입·정적 검사 | `preflight-final.log`, `lint-final.log`: preflight, 전체 lint 11개 작업 통과. 공통 탐색 계약 및 Codex/GitHub 지침 동기화 통과 |
| 세 앱 공통 편집 | `*-draft-scope-confirmed.log`: 미저장 탭 닫기 취소 시 입력 유지, 조직 주체/조직 적용 범위 분리, 대상 역할의 앱 전체 범위 확대 금지, 네 관리 뷰 desktop/mobile 검사 |
| 조회 실패 복구 | `*-navigation-recovery.log`: 의도적인 메뉴 조회 실패에서 편집 입력 보존, 명시적 재시도 후 복구. 실제 권한 회수와 일시적 조회 실패를 구별 |
| 위임·회수 | `*-delegation-final.log`, `*-revocation-final.log`: 각 앱의 `access.manage` 하나만 부여한 사용자로 검사. 자기 앱 API 200/다른 앱 403, Admin 공통 편집기의 앱 선택도 위임 앱만 표시. 회수 후 열린 화면에서 관리 버튼 제거와 재확인 안내, 세 앱 API 모두 403 |
| 탐색·즐겨찾기 | `sidebar-confirmed.log`: 세 앱 검색/이동/모바일 메뉴 닫기, PMS/CRM 신규 즐겨찾기 추가·해제. 기존 즐겨찾기는 수정하지 않음 |
| 등록 프로그램 | Admin 20개 `admin-routes-confirmed.log`, PMS 34개 `pms-navigation-final.json`, CRM 26개 `crm-routes-confirmed.log`. URL/본문/관련 API 검사. PMS 완료 판정에서 실제 로딩 표시와 AG Grid의 숨겨진 접근성 알림을 구별 |
| 모바일 긴 편집 창 | `mobile-dialog-final.log`, `*-mobile-menu-dialog*.png`: 390×844에서 세 앱 창 경계 y=42.2~801.8, 내부 스크롤 및 하단 저장·취소 접근 확인, 저장 없이 취소 |
| DMS/SNS 영향 | `adjacent-app-final.log`: 정상 로그인 후 실제 데이터가 있는 진입·조회 화면을 desktop/mobile에서 확인. 관련 API/runtime 오류 없음 |
| 검수 데이터 정리 | `fixture-cleanup-final.log`: 이번 검수 역할 5개/메뉴 6개/할당 9개/계정 1개 정리, 잔여 0. `post-cleanup-final.log`: 세 앱 정상 편집 진입과 실제 메뉴 재조회 통과 |
| 복구 검증 DB | `clone-cleanup-final.log`: 연결 없는 임시 `ssoo_test_platform_access_restore`만 삭제. 원본 백업 `/tmp/ssoo-platform-access-before-20261124.dump`와 실행 업무 DB 보존 |

Admin 탭 가용성에 남아 있던 플랫폼 관리자 전용 판정이 위임 사용자의 공통 관리
탭을 숨기는 문제를 수정했다. 공통 메뉴 snapshot의 관리 가능 앱 목록을 사용하며,
기존 개인 화면·승인 담당자 진입 조건은 보존했다. 역할 부여/메뉴 변경과 실제 업무
수행 권한을 혼동하지 않도록 서버 판정은 그대로 독립적으로 검사한다.

구조 검토에서는 공통 변경 소유자, 앱별 역할 범위, 기존 PMS 호환 진입점,
도메인 관계 사실의 소유권, revision 충돌과 감사 이력을 다시 읽었다. UI 정리 검토에서는
앱별 편집기 복제·역할명 기반 판정·불필요한 추가 프레임을 도입하지 않았음을 확인했다.
공통 draft scope와 실패 복구 수정 후 세 앱 브라우저를 다시 검증했으며,
검수 데이터 정리 이후에도 세 앱을 재조회했다.

**검증 한계:** 80개 프로그램은 탐색과 본문/API 회귀 검증이며 모든 업무 변경 흐름의
전수 검증이 아니다. DMS 파일 ACL·SNS 전체 업무의 종합 인수 검증을 의미하지 않는다.
기존 메뉴 데이터의 modal/external 옵션은 보존했지만 이번 작업에서 새로운 실행
동작을 구현하거나 검증했다고 주장하지 않는다. 기존 템플릿 전수 검수와 동시 진행 중인
다른 앱의 업무 변경도 이번 완료 범위에 합산하지 않는다.


## 2026-11-26 후속 권한 카탈로그 정합성

Admin UX 실화면 검수에서 `pms.menu.manage`와 `pms.access.manage`가 동시에 활성 선택지로 표시되는 누락을 확인했다. 기존 PMS 관리 URL도 공용 소유 서비스의 `pms.access.manage`를 검사하므로 구코드는 관리 실행 권한의 별칭이 아니다. 역할 연결이나 메뉴 표시 조건으로 새롭게 선택하게 두면 화면 노출과 실제 실행 권한이 어긋날 수 있다.

`20261125173000_retire_pms_legacy_menu_permission`은 구 권한 행과 기존 연결·이력을 보존한 채 구권한만 비활성화한다. 신규 권한을 자동 부여하지 않는다. 사용자정의 메뉴·비admin 역할·조직·개인예외·프로젝트 역할 참조가 있으면 이관을 중단하여 기존 동선을 조용히 바꾸지 않는다. seed13은 신규 행만 비활성으로 만들고 기존 충돌 행은 보존하며, 종료 변경은 검사된 이관만 소유한다.

운영/QA 읽기 대조에서 구권한은 기본 admin 연결1건 외 참조0, 새권한은 메뉴2건이었다. 복제DB에 이관 적용 및 full runtime 계약27 migrations/92 triggers/drift0, 폐기용 빈DB 생성·seed·실패롤백·populated restore 검증이 통과했다(`/tmp/admin-ux-retired-permission-db-verify.log`). 사용자정의 참조5종 차단·시드 우회 방지·반복 실행과 연결 보존12건은 모두 롤백 트랜잭션에서 확인했다(`output/audits/admin-permission-retirement-20261125/verification.json`). 운영 DB 적용과 최신5앱 실제 실행본 검수는 별도 진행 중이며 과거 완료 증거로 확대하지 않는다.
