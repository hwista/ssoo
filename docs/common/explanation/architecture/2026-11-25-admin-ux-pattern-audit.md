# Admin 화면별 UX 조사와 공통 상호작용 설계안

> 작성·검수: 2026-11-25
> 상태: 2026-11-25 수정 전 조사 기록. 후속 구현·검수 현황은 [적용·검수 대장](2026-11-25-admin-ux-implementation.md)을 따른다. 아래 재현 기록 자체는 변경 전 증거로 보존한다.
> 범위: Admin 기본 보기 34개, 연결된 편집·조회·공용 사용자 화면. 다른 앱 전체 UX 검수로 확대하지 않는다.

## 1. 결론

문제는 공용 컴포넌트의 유무보다 **공용화한 책임의 범위**에 있다. 현재 `SsooWorkspacePage`, 본문·그리드·필터·대화상자는 폭, 높이, 스크롤과 배치 틀을 공유한다. 그러나 내부 보기 전환, 문서 내 위치 이동, 다른 프로그램 열기, 데이터 변경, 위험 작업을 구별하는 상호작용 계약이 약하다. 페이지는 같은 `Button`이나 index 슬롯에 서로 다른 의미를 넣을 수 있다. 공용부의 과도한 도움말·도구 노출과 페이지별 조립 문제가 동시에 있다.

따라서 페이지마다 여백과 버튼 색만 고쳐서는 재발한다. 공통 상호작용의 의미·상태 보존·접근성·배치 책임을 먼저 정의하고, 기존 작업 영역 안에 적용해야 한다. 업무 데이터와 변경 API는 각 소유 모듈에 남긴다. 메뉴·권한 공용화를 되돌리거나 모든 업무를 한 화면으로 합치는 방향은 아니다.

실제 동작 결함도 확인했다. 메일·임베딩 설정의 다시 불러오기가 미저장 사유를 확인 없이 지우며, 메일 상세 창은 PC에서 모바일 폭으로 바꾸면 닫히면서 입력을 잃는다. 이를 외형 개선보다 먼저 해결해야 한다.

## 2. 조사 범위와 증거의 한계

### 조사 방법

- Admin `components/pages`의 TSX 33개, 라우트 wrapper, shell 연결 및 아래 공용 구현을 읽었다. 파일 수와 화면 수는 다르다.
- 실제 `http://localhost:3000`에서 정상 로그인한 브라우저로 34개 기본 보기를 1440×1000 / 390×844에서 열고 캡처를 직접 확인했다.
- 47개 추가 시나리오와 15개 심화 시나리오에서 상세, 추가·수정·회수·삭제 확인, 앱별 메뉴·역할, 개인 화면과 하단 영역을 확인했다. 이 수치는 독립 프로그램 수나 기능 성공 건수가 아니다.
- 별도 동작 검사로 입력 후 다시 조회, 반응형 전환, 내부 보기 새로고침, 긴 대화상자 하단 도달을 확인했다. 로그인·비밀번호 재설정·초기 설정·복구·없는 경로의 공개 화면도 확인했다.
- API 응답을 가로채거나 fixture로 대체하지 않았다. 저장·삭제·권한 변경·메일 발송·재색인은 실행하지 않았다. 정상 인증 과정의 `/api/auth/session`, `/api/auth/me` POST는 업무 저장과 구별했다.
- 첫 자동 탐색의 잘못된 selector 11건과 계정 상세의 잘못된 대상 선택은 원본 실패를 보존하고 `retry-*`에서 다시 검사했다. 설정·검색의 초기 로딩 캡처는 settled 캡처로 보완했다. 이를 제품 오류나 성공으로 잘못 집계하지 않았다.

### 실행본과 자료

| 항목 | 기준 |
|---|---|
| Admin 이미지 | `sha256:8c4fb48229c9d88aedefc3470ef5b4e33c785e24ef4d4e2e0422d08d924d27ec` |
| 서버 이미지 | `sha256:de7aab23e517bbddc1b6dab2eb5cc48c496e724ef3c0cad668c945f85d03a5e0` |
| 기본 보기 목록 | [inventory.json](../../../../output/playwright/admin-ux-audit-20261125/inventory.json) |
| 화면별 증거 색인 | [coverage.json](../../../../output/playwright/admin-ux-audit-20261125/coverage.json) |
| 재현 동작 | [behavior.json](../../../../output/playwright/admin-ux-audit-20261125/behavior.json), [final-probes.json](../../../../output/playwright/admin-ux-audit-20261125/final-probes.json) |
| 소스 기준 | [source-manifest.json](../../../../output/playwright/admin-ux-audit-20261125/source-manifest.json), [audit-summary.json](../../../../output/playwright/admin-ux-audit-20261125/audit-summary.json) |

캡처 디렉터리는 [admin-ux-audit-20261125](../../../../output/playwright/admin-ux-audit-20261125/)이다. 아래 표의 증거 ID는 `<ID>-desktop.png`, `<ID>-mobile.png`를 뜻하며 실제 파일은 색인에서 연결한다. `behavior-*`, 공개 화면, 하단 도달 검사는 색인의 개별 파일명을 따른다.

### 완료로 간주하지 않은 범위

플랫폼 관리자 계정의 현행 데이터로 확인했다. 일반 사용자·위임 관리자·앱별 모든 역할 조합, 비어 있는 승인·위임·공통 권한 목록의 실제 처리 완료, SMTP/Microsoft/SSO 외부 연결, 서버 오류 주입과 저장 충돌, 화면 읽기 프로그램, 모바일 가상 키보드까지 검증한 것은 아니다. 소스에서만 확인한 문제는 아래에서 별도 표시한다. 권한 변경과 삭제를 실행하지 않았으므로 해당 업무 성공을 주장하지 않는다.

기존 [11월 19일 사용성 조사](2026-11-19-admin-full-usability-review.md)의 보기 복원·모바일 정보량·대상 검색·이력 문제 일부가 여전히 남아 있다. 모두 이번에 생긴 회귀라고 볼 수 없다. [11월 23일 본문 경계 조사](2026-11-23-admin-body-boundary-audit.md)는 높이·경계·스크롤 검증이었다. 그 통과를 오늘의 의미 전달·판단·입력 보존 성공으로 확대할 수 없다.

## 3. 공통 문제 대장

우선순위는 P0 입력·대상·작업 결과의 신뢰성, P1 주 작업 인지와 공통 동선, P2 표현·밀도 정리 순서다. `재현`은 직접 동작 확인, `육안`은 실제 화면 판단, `소스`는 코드상 확인이나 현재 데이터로 실행하지 않은 조건이다.

| ID | 우선 | 확인 | 문제와 영향 | 대표 증거·수정 소유 |
|---|---|---|---|---|
| U01 | P1 | 육안·소스 | 내부 보기 전환이 회색 버튼 묶음으로 보인다. 같은 index 컴포넌트가 설정에서는 위치 이동에 쓰인다. 사용자는 본문 교체인지 스크롤인지 예측하기 어렵다. | `admin-email-recent`, `admin-ai-jobs`, `settings-settled`; web-shell + 각 페이지 |
| U02 | P1 | 육안·소스 | 페이지 설명이 일률적인 `사용 안내` 버튼과 확장 본문으로 나타난다. 일반 설명과 업무에 중요한 조건이 구분되지 않는다. | `help-expanded`, `admin-auth-policy`; page-header + 업무 작성자 |
| U03 | P1 | 육안·소스 | 다른 프로그램 이동을 일반 버튼, `↗`, 단순 링크로 제각각 표시한다. 필요 시점·대상 문맥·도착 프로그램보다 이동 버튼 자체가 먼저 나온다. | `admin-auth-policy`, `user-detail`, `org-relations`; web-shell 이동 표현 + 도메인 연결 |
| U04 | P1 | 육안 | 체크박스와 텍스트 입력, 도움말을 가진 필드의 기준선이 다르다. 필수 조건을 알아내려면 비활성 버튼이나 장문 안내를 해석해야 한다. | `admin-auth-policy`, `user-create`, `org-create`; settings-fields/form 조립 |
| U05 | P1 | 육안 | 조회·수정·회수·영구 삭제가 비슷한 크기의 행 버튼으로 반복된다. 모바일에서는 상태보다 버튼이 더 큰 비중을 차지한다. | `admin-users-mobile`, `admin-codes-mobile`, `admin-memberships-mobile`; 공용 행 작업 + 페이지 |
| U06 | P0 | 재현·소스 | 영구 삭제 확인 제목이 `코드 상태 변경`, 실행이 `변경 적용`이다. 비활성화와 동일한 실행 언어여서 실제 결과가 흐려진다. 삭제는 실행하지 않았다. | `code-delete-dialog`, `code-deactivate-dialog`; CodeManagementPage |
| U07 | P0 | 재현·소스 | 메일 설정 사유 입력 → `메일 설정 다시 불러오기` → 확인 없이 빈 입력. 조회 완료 시 form key가 바뀌어 상태가 재생성된다. | `behavior.json` mail-draft-reload; MailSettingsPanel |
| U08 | P0 | 재현·소스 | 임베딩 설정 사유도 다시 불러오기에서 동일하게 유실된다. | `behavior.json` embedding-draft-reload; EmbeddingSettingsPanel |
| U09 | P0 | 재현·소스 | 실패 메일 상세에 사유 입력 → 390px로 전환 → 대화상자 닫힘 → 재개 시 사유 없음. 그리드 행 렌더러가 상세 상태를 소유한다. | `behavior.json` mail-dialog-resize, `behavior-mail-failed-mobile.png`; EmailMessagesPanel + 그리드 연결 |
| U10 | P1 | 재현·소스 | 전체 전송 기록으로 전환해도 URL은 그대로이고 새로고침하면 발송 현황으로 돌아간다. 전환 상태 계약이 없다. | `behavior.json` mail-view-reload; 페이지 + MDI 경로 연결 |
| U11 | P1 | 육안·소스 | 필터의 즉시 반영과 검색 버튼 적용이 혼재한다. 이력의 기간 적용과 다른 조건의 적용 시점도 다르다. | `admin-history`, `admin-exceptions`; workspace-filters + 조회 상태 |
| U12 | P1 | 육안 | 요약 수치·조건·도구·설명·관련 이동이 쌓여 모바일 첫 화면에서 대상 목록을 보기 어렵다. 넘침이 없더라도 주 작업 접근성은 낮다. | `admin-email-recent-mobile`, `admin-ai-jobs-mobile`, `admin-users-source-mobile`; 페이지 정보 우선순위 |
| U13 | P2 | 육안 | 0~5건 단순 목록에도 여러 그리드 조절 버튼과 중복 건수가 노출된다. 빈 상태의 다음 조치보다 조절 도구가 강조된다. | `admin-applications`, `admin-my-org`, `admin-org-permissions`; 공용 목록 정책 |
| U14 | P1 | 육안 | 사용자 상세는 핵심 정보보다 여러 관리 화면 이동이 큰 비중이다. 조직 변경 영향은 별도 연결 정보 화면에 있어 실행 전 판단과 떨어져 있다. | `user-detail`, `org-relations`; 대상 요약 + 소유 프로그램 연결 |
| U15 | P1 | 육안 | 대시보드가 긴 메뉴 설명 목록을 반복한다. 실제 준비 상태·차단 정보는 그 아래에 있다. | `admin-home`, `dashboard-bottom`; DashboardPage |
| U16 | P1 | 육안·소스 | 공용 앱 관리의 보기 선택은 일반 작업 버튼과 섞인다. 메뉴 구성은 계층을 평면 행/상위명으로 읽어야 하며 기능 역할과 메뉴 역할의 차이를 화면만으로 이해하기 어렵다. | `app-pms-menus`, `selected-pms-menu-role`, `selected-bms-role`; web-auth 공용 관리 |
| U17 | P1 | 육안 | 기술 코드·경로·내부 이벤트가 업무 판단 정보보다 먼저 보인다. 이력의 보정 기록과 알림의 raw URL도 반복된다. | `admin-audit`, `account-detail`, `notifications`, `diagnosis-advanced`; 표현 계약 + 데이터 분류 소유 |
| U18 | P1 | 육안 | 검색의 좁은 모바일 결과 영역, 추가 내부 여백, 접힌 보조 영역 표시가 탐색을 어렵게 한다. 모바일에는 전역 검색 입력이 숨겨져 현재 질의 변경 동선이 약하다. | `search-settled`; web-shell 검색 + 공용 사용자 shell |
| U19 | P1 | 육안·소스 | 프로필/설정의 편집·개별 즉시 저장·전체 저장의 범위가 다르나 표현이 이를 충분히 구분하지 않는다. 프로필 편집 일부는 placeholder 중심이다. | `profile-edit`, `profile-skill-form`, `settings-password`; web-auth |
| U20 | P1 | 육안 | 긴 대화상자에서 대상 선택 목록이 주 작업을 아래로 밀고, 이력을 열면 대화상자 위에 또 대화상자가 쌓인다. 하단 버튼은 도달 가능하나 첫 화면의 작업 이해는 어렵다. | `pms-assignment-form`, `menu-history`, `membership-create-bottom.png`; picker/dialog 조립 |
| U21 | P1 | 소스 정정 | 최초 100명 제한이라는 최초 분석은 잘못됐다. `useUserList(..., true)`가 total까지 전체 페이지를 조회한다. 누락 결함 주장을 철회한다. 실제 개선 대상은 전체 preload와 긴 선택 목록의 검색 사용성이다. | CommonPermissionsPanel + useUsers; 공통 대상 picker |
| U22 | P1 | 재현·소스 | 계정 가입 보기에서도 헤더 `승인함 새로고침`은 조직·서비스 신청 query를 갱신한다. 본문에는 별도 가입 신청 새로고침이 있다. 실제 요청은 각각 `/onboarding/reviews`, `/auth/admin/registration-requests`로 달랐다. | ApprovalsPage/RegistrationRequestsPanel, `final-probes.json`; 활성 보기의 명령 연결 |
| U23 | P2 | 육안·소스 | 호환 경로에서 제목·설명·요약이 달라진다. 앱 소유 읽기 전용 코드에도 즉시 적용 안내가 남는다. | `admin-users-source`, `admin-codes-source`; route adapter + 해당 페이지 |
| U24 | P1 | 육안 | 권한 진단은 같은 차단 상태·빈 권한 카드를 여러 번 읽어야 한다. 세부 자료 조회는 업무 대상보다 원시 유형/식별자 입력에 의존한다. | `diagnosis-selected`, `diagnosis-fields`, `diagnosis-advanced`; 진단의 단계적 상세 |

### 입력 유실과 상태 연결의 직접 원인

- [MailSettingsPanel](../../../../apps/web/admin/src/components/pages/auth/MailSettingsPanel.tsx), [EmbeddingSettingsPanel](../../../../apps/web/admin/src/components/pages/ai/EmbeddingSettingsPanel.tsx): query의 `dataUpdatedAt`을 form key에 포함한다. 재조회할 때 로컬 편집 상태를 다시 만든다. 명시적인 취소와 데이터 새로 조회가 같은 결과가 된다.
- [EmailMessagesPanel](../../../../apps/web/admin/src/components/pages/auth/EmailMessagesPanel.tsx): 행 action 컴포넌트가 열린 상세와 사유를 소유한다. PC/모바일 목록 렌더러 교체에 편집 생명주기가 묶여 있다. 선택 항목·초안은 안정된 페이지/편집 세션에서 소유해야 한다.
- [ApprovalsPage](../../../../apps/web/admin/src/components/pages/access/ApprovalsPage.tsx): 헤더 명령이 활성 보기와 무관한 query에 고정된다. 공용 template이 버튼을 배치하는 것만으로 올바른 작업 대상이 보장되지 않는다.
- [CodeManagementPage](../../../../apps/web/admin/src/components/pages/codes/CodeManagementPage.tsx): 삭제와 활성 상태 변경이 같은 확인 UI·실행 문구를 쓴다. 처리 함수는 달라도 사용자에게 전달되는 의미가 동일하다.

## 4. 34개 기본 보기별 조사 대장

각 행은 실제 PC·모바일 보기와 관련 소스를 대조한 결과다. 등록·수정 창을 열었다는 것은 저장 성공을 뜻하지 않는다. 근거 파일명은 증거 ID이며 공통 문제 ID는 위 대장을 참조한다.

| 보기·경로 | 추가로 확인한 기능/상태 | 발견 사항과 우선 설계 | 증거 ID |
|---|---|---|---|
| 사용자 관리 `/users` | 추가·수정·상세 | U04/05/14. 정보 수정과 관련 관리 이동을 구별하고 현재 소속·계정 판단을 먼저 표시 | admin-users, user-create, user-edit, user-detail |
| 계정 상태·복구 `/accounts` | 계정 상세·세션/이벤트 | U17. 전체 상태 목록의 사용 목적을 정하고 현재 세션과 과거 사건을 구별. 기술 이벤트명을 업무 언어로 표시 | admin-accounts, account-detail |
| 사용자 호환 보기 `/users?mode=source-compatible` | 요약·확장 조건 | U12/23. 같은 업무의 요약·설명 차이와 모바일 목록 도달 비용 제거 | admin-users-source |
| 회사·조직 관리 `/organizations` | 생성·수정·연결 정보 | U04/05/14. 계층·경로 반복, 평면 행 작업 과다. 영향 요약은 변경 직전에 연결 | admin-organizations, org-create, org-edit, org-relations |
| 사용자 소속 관리 `/memberships` | 배치·변경·이동·종료 | U04/05/20. 기간과 유효성 구분은 보존. 사용자/조직 picker와 선택 요약을 정리 | admin-memberships, membership-create, membership-edit, membership-transfer, membership-end |
| 서비스 이용권 관리 `/service-grants` | 부여·변경·회수 | U03/04/12. 관련 이동보다 이용권 변경 우선. 회수 영향과 현재 유효성은 숨기지 않음 | admin-grants, grant-create, grant-edit, grant-revoke |
| 애플리케이션 기준 `/applications` | 앱별 이용권 연결 | U03/13. 고정 5행에 과도한 목록 도구, 반복 정책·주소. 앱 기준 조회와 이용권 담당 화면 이동을 구별 | admin-applications, application-handoff.png |
| 조직 공통 권한 `/organization-permissions` | 권한 추가 창, 빈 목록 | U04/13/21. 필수 조건·상속 영향·빈 상태 다음 작업 정리 | admin-org-permissions, org-permission-create |
| 사용자 공통 예외 `/user-permissions` | 추가 창, 빈 목록 | U01/04/13. 허용/차단의 효과와 우선순위를 작업 옆에 유지 | admin-user-permissions, user-permission-create |
| 사용자 예외 내역 `?tab=exceptions` | 조회 조건·검색 | U11/17/21. 로그인 ID 중심 대상 검색과 기술적 범위 표현을 공통 대상 선택으로 연결 | admin-exceptions |
| 역할·기능 권한 `/roles` | 역할 선택·권한 목록 | U04/12. 선택 대상·현재 권한·변경 결과·저장 범위를 하나의 편집 흐름으로 정리 | admin-roles |
| 기능 목록 `/roles?tab=catalog` | 카탈로그 조회 | U13/17. 기술 메타데이터와 잘리는 기능명, 도구 밀도 정리 | admin-catalog |
| 유효 권한 진단 `/access-diagnosis` | 사용자 선택·진단 결과·고급 조회 | U17/24. 사용자 선택 → 접근 판정/근거 → 필요한 세부 조회 순서 | admin-diagnosis, diagnosis-selected, diagnosis-fields, diagnosis-advanced |
| 공통 변경 이력 `/operation-history` | 필터·행 상세 | U11/17/20. 업무 변경과 보정 기록 분류, 모바일의 작은 상세 영역 개선 | admin-history, history-detail |
| 내부 이벤트 `?view=events` | 이벤트 목록 | U01/17. 업무 이력과 기술 감사 기록의 조회 목적·표현 구별 | admin-audit |
| 가입 신청 `/approvals?view=registration` | 빈 상태·새로고침 | U12/22. 중첩 제목·설명과 갱신 대상 불일치. 실제 승인/반려는 데이터 없어 미실행 | admin-registration |
| 메일 발송 현황 `/email-operations` | 요약·현재 목록·도움말 | U01/02/03/12. 현재 실패·대기 대상과 수동 작업을 요약/설정보다 쉽게 찾게 구성 | admin-email-recent, help-expanded |
| 메일 전체 전송 기록 | 성공·실패 상세·재시도 입력 | U09/10/17. 성공 행도 상세·재시도로 표현. 상세 상태를 renderer 밖으로 이동 | admin-email-records, mail-detail, mail-failed-detail, behavior-mail-failed-mobile.png |
| AI 작업·실행 `/ai-operations` | 작업 상세 | U01/12/17. 수치와 조건 중복, 원시 대상 ID. 원본 조회 연결의 필요 문맥 정의 | admin-ai-jobs, ai-job-detail |
| AI 색인 대상 | 대상 5행·상태 | U13/17. `확인 필요`의 근거와 다음 조치가 해당 대상 가까이 필요 | admin-ai-sources |
| 공통코드 `/codes` | 생성·수정·참조·비활성·삭제 확인 | U04/05/06. 영구 삭제의 실행 언어 및 영향 확인 계약 우선 | admin-codes, code-create, code-edit, code-reference, code-delete-dialog |
| 코드 호환 보기 `?mode=source-compatible` | 앱 소유 읽기 전용 | U23. 편집 권한과 설명 불일치, 소유 화면 연결 계약 | admin-codes-source |
| 대시보드 `/` | 전체 스크롤·런칭 준비 상태 | U15/17. 메뉴 설명 반복보다 현재 상태·필요한 조치 우선 | admin-home, dashboard-bottom |
| 내 소속 `/my-organizations` | 신청 창·신청 이력 빈 상태 | U03/13. 현재 소속 한 건에 중복 건수/설명, 주 작업 신청의 낮은 강조 | admin-my-org, my-org-request |
| 내 서비스 이용 `/my-services` | 신청 창·서비스 연결 | U03/13. 서비스 상태/관련 이동/신청을 대상별로 이해 가능하게 구성 | admin-my-services, my-service-request |
| 공통 신청 처리 `/approvals` | 대기 빈 상태·완료 내역 동선 | U01/12. 내부 보기 구별. 빈 상태의 완료 내역 확인 동선은 보존할 좋은 패턴 | admin-approvals |
| 승인 담당자·위임 `/approval-authorities` | 추가 inline form·하단 | U04/12/20. 목록 아래 긴 입력, 선택 전 설명 중복. 조직→담당자→범위→저장 단계 인지 | admin-authorities, authority-create, authority-form-bottom |
| 인증 정책 `/auth` | SSO·Microsoft·메일 정책·하단 이력 | U02/03/04. 체크/입력 정렬, 고정 상단 이동, 좁은 열과 여백. 저장/복원 보호 기존 동작 보존 | admin-auth-policy, auth-bottom |
| 메일 연결·시험 발송·수신함 | 설정·로컬 수신함·재조회 | U02/04/07. 설명 분류, 비활성 이유, 조회와 편집 상태 분리 | admin-mail-connection, mail-local-inbox, mail-settings-bottom |
| AI 연결 준비 상태 | 설정·하단·재조회 | U02/04/08/12. 연결 상태·설정·시험·재색인 단계와 비용/영향 구분 | admin-ai-readiness, embedding-bottom |
| 통합 검색 `/ssoo/search?q=관리` | 결과 로딩 완료 | U18. 결과 폭·질의 변경·보조 패널 동선. 검색 자체 소유는 공용 유지 | search-settled |
| 내 프로필 `/__user/profile/me` | 게시물/소개·편집·기술·경력 추가 | U01/04/19. 프로필의 부분 저장 범위 명시, 입력 레이블 정리. SNS 프로필 소유 유지 | admin-profile, profile-edit, profile-about, profile-skill-form, profile-career-form |
| 내 설정 `/__user/settings` | 로딩 완료·비밀번호 위치 이동 | U01/19. 위치 인덱스와 보기 탭 구별. 전체 저장과 비밀번호 변경 구별 | settings-settled, settings-password |
| 앱 메뉴·역할 `/roles?tab=application-access` | Admin/PMS/BMS 역할·범위 할당·메뉴·메뉴 접근, 메뉴 생성/편집/이력 | U01/04/16/20. 공용 화면 내부의 작업 분류와 역할 모델 표시 정리. 아래 상세 참고 | admin-application-access, app-*, selected-*, menu-history |

### 앱 메뉴·역할 관리의 추가 관찰

Admin/PMS/BMS의 대상·범위 할당, 메뉴 구성, 역할별 메뉴 접근을 각각 열었다. PMS·BMS은 실제 역할을 선택한 기능 체크 목록과 메뉴 접근 행도 확인했다. PMS 범위 할당 창과 메뉴 생성·편집·이력 창을 열었다.

- 현재 화면은 **이미 공용 `web-auth` 구현**이다. 앱별 별도 화면을 다시 만드는 처방은 맞지 않는다.
- 역할·기능 연결, 대상·범위 할당, 메뉴 구성, 역할별 메뉴 접근을 모두 일반 버튼으로 나열하고 그 옆에 새로고침·등록을 섞는다. 전환과 실행을 먼저 분리해야 한다.
- 신규 역할 등록이 기존 역할 편집보다 먼저 강조된다. 선택 역할의 범위, 수정 내용, 저장 위치를 연속된 편집 단위로 보여야 한다.
- Admin 역할 목록의 빈 상태와 메뉴 접근의 기존 역할 선택은 서로 다른 계약을 사용한다. UI의 역할 수 차이만으로 데이터 손상이라고 단정하지 않는다. 공통 앱 역할과 기존 플랫폼/메뉴 역할의 관계를 후속 데이터 계약 설계에서 명시해야 한다.
- PMS의 유사한 메뉴 권한 기능명들은 차이를 알아보기 어렵다. 이름이 비슷하다고 권한을 임의 병합하지 않고 실제 기능 계약을 대조해야 한다.
- 메뉴 계층을 평면 그리드와 상위명으로만 제공하면 3단계 구조와 변경 영향을 빠르게 읽기 어렵다. 계층 탐색과 선택 메뉴 편집을 조합하되 변경 API는 현행 소유자를 유지한다.
- 메뉴 이력은 편집 대화상자 위의 두 번째 대화상자다. 편집 초안을 보존한 동일 작업 영역의 이력 패널 또는 명시적 drill-in을 설계한다.

### 공용 shell·공개 화면

알림 목록과 모바일 메뉴를 열어 확인했다. 알림은 앱 코드·raw URL·반복 카드가 많고 `열기`만으로 도착 업무를 충분히 알기 어렵다. 알림 읽음 변경은 실행하지 않았다. 사이드바 메뉴 검색과 본문 통합 검색은 별도 기능이므로 같은 검색인 것처럼 합치지 않는다.

관련 이동이 전부 잘못된 것은 아니다. 애플리케이션 기준의 `BMS 이용권 보기`는 실제로 `/service-grants?serviceCode=bms`을 열고 BMS 조건과 대상 표시를 유지했다. 이 연결은 보존하고 표현을 일관되게 해야 한다. 이번에는 이 진입을 확인했으며 모든 관련 이동의 복귀/새로고침까지 통과했다고 확대하지 않는다.

로그인, 비밀번호 재설정, 초기 설정, 복구, 없는 경로는 직접 진입해 PC·모바일 화면을 확인했다. 인증/권한 실패의 전체 분기를 재현한 검수는 아니다. 해당 복구·안내 동선을 설명량 축소라는 이유로 제거하지 않는다.

## 5. 공용부와 페이지의 책임 구분

| 현재 구현 | 실제 책임·문제 | 정리 방향 |
|---|---|---|
| [workspace-page](../../../../packages/web-shell/src/workspace-page.tsx), workspace-section/dialog | 경계·높이·본문 슬롯 제공. 업무 의미까지 판단하지 않음 | 기존 틀 유지, 아래 상호작용 계약을 조립하도록 확장 |
| [page-index-rail](../../../../packages/web-shell/src/page-index-rail.tsx) | generic nav와 `aria-current`. 보기 교체와 위치 이동이 같은 표현 | 두 패턴을 명시적으로 분리. 무조건 모든 버튼을 tab role로 바꾸지 않음 |
| [page-header](../../../../packages/web-shell/src/page-header.tsx) | 설명을 버튼/확장 영역으로 처리 | 선택적 제목 옆 정보 팝오버. 업무 조건·경고는 해당 위치에 유지 |
| [settings-fields](../../../../packages/web-shell/src/settings-fields.tsx) | 폭/열 배치 중심 | 레이블·컨트롤·도움말·오류·필수·토글 기준선 계약 보완 |
| [workspace-filters](../../../../packages/web-shell/src/workspace-filters.tsx) | 필터 배치, 적용 시점은 caller 소유 | 적용 방식과 적용 상태를 명시하는 공통 조립 계약 |
| [application-access](../../../../packages/web-auth/src/application-access.tsx), [navigation-management](../../../../packages/web-auth/src/application-navigation-management.tsx), [menu-roles](../../../../packages/web-auth/src/application-menu-roles.tsx) | 앱 공용 업무 화면이지만 내부 전환/편집/이력 동선 혼재 | 공용 모델 유지, 공용 상호작용을 이곳에 적용 |
| [user-surface](../../../../packages/web-auth/src/user-surface.tsx), [profile-expertise](../../../../packages/web-auth/src/profile-expertise.tsx) | 계정·프로필·부분 저장, 공용 개인 화면 | 기능별 저장 범위와 초안 보호를 명시. Admin에 별도 복제하지 않음 |
| Admin 업무 페이지 | 대상·필터·명령·설명·관련 연결 조립 | 주 작업과 조회/이동/변경/위험 작업을 선언하고 각 소유 API 연결 |
| [템플릿 검사](../../../../scripts/verify-admin-template-boundary.mjs) | 직접 폭/높이 재정의와 조립 규칙 검사 | 형태 검사와 실제 사용성 검증을 분리. 자동 통과로 의미/작업 성공을 대체하지 않음 |

## 6. 공통 패턴 설계안

아래 명칭은 **설계 개념**이며 새 컴포넌트를 구현했다는 뜻이 아니다. 기존 공용 원자를 확장할지 새 조립 패턴이 필요한지는 다음 상세 설계에서 결정한다.

| 패턴 | 맡을 책임 | 페이지가 제공할 정보 | 필수 동작/검수 |
|---|---|---|---|
| P01 내부 보기 탭 | 같은 프로그램 내 본문 교체, 선택/초점/키보드, 좁은 화면 전환 | view ID·이름·본문·경로 연결 | 선택과 패널 연결, 방향키/Home/End, 새로고침·MDI 복원. 숨겨진 입력 처리 명시 |
| P02 본문 위치 인덱스 | 같은 본문의 섹션 이동·현재 위치 | section ID·이름 | 보기 탭과 다른 표현, 스크롤 후 제목 초점/위치, 모바일 가림 없음 |
| P03 관련 프로그램 연결 | 조회/이동 의미와 도착 프로그램 표시 | 목적·프로그램·대상 ID·필터·복귀 문맥·권한 | 같은 MDI/다른 앱/외부 새 창 구분. 대상 유지·복귀·권한 실패 동선 |
| P04 맥락 도움말 | 제목 옆 클릭 가능한 정보 아이콘, 필드 도움말 | 선택적 설명, 별도 중요한 조건 | hover 전용 금지. 키보드·터치·닫기/초점 복귀. 필수 경고를 도움말에 숨기지 않음 |
| P05 공통 필드/토글 | 레이블·필수·입력·단위·힌트·오류 정렬 | 값·검증·업무 조건·적절한 폭 | 안내 길이가 달라도 컨트롤 기준선 유지. 비활성 원인을 가까이 표시 |
| P06 작업/행 명령 | 주 작업·조회·변경·위험 명령 계층 | 명확한 동사·대상·상태별 가능 여부 | 핵심 작업은 글자 버튼 유지. 모든 기능을 더보기/아이콘에 숨기지 않음 |
| P07 편집 세션 | 서버 기준값·초안·명시 취소·저장·오류 복구 | 데이터 ID·버전·초안·저장 함수 | 재조회/응답 실패/보기 전환/resize/탭 닫기에서 입력 보존. 행 renderer와 독립 |
| P08 대상 선택·편집 | 검색→선택 요약→작업, 긴 후보 목록 제어 | 서버 검색·대상 표시·선택 가능 근거 | 선택 후 대상 혼동 없음. 전체 후보 검색·선택 보장. 모바일 작업까지 도달 |
| P09 영향 확인 | 위험 동작의 대상·결과·범위·사유·실행 | 실제 변경 동사·영향·제약·버전 | 삭제는 `영구 삭제`, 회수는 `회수` 등 실제 동사. 오래된 대상·권한 변경 실패 복구 |
| P10 조회/빈 상태 | 필터 적용 상태·결과·요약·빈 상태·도구 밀도 | 즉시/명시 적용, 현재 운영 기본값, 결과수, 다음 작업 | 미선택/조회 0/미설정/오류 구별. 모바일에서 대상과 주 작업 우선 |
| P11 운영 상태·단계 | 현재 장애/대기→원인→조치, 연결 설정 단계 | 현재 상태·업무 원인·허용 조치·담당 연결 | 시험/저장/발송/재색인 구분. 비용·기존 데이터 영향은 실행 옆에 표시 |
| P12 변경 이력·상세 | 현재 대상의 업무 이력과 기술 상세 분리 | 대상 문맥·분류·변경 전후·처리자·사유 | 편집 초안 보존, 중첩 대화상자 최소화, 이력 분류를 UI 임의 누락으로 해결하지 않음 |

이 패턴을 하나의 만능 컴포넌트에 앱별 조건문으로 넣지 않는다. web-ui는 원자, web-shell은 상호작용과 배치, web-auth는 기존 공통 계정/접근 업무, Admin 페이지는 운영 업무 조립을 맡는다. 도메인 데이터의 범위·변경·감사 기록은 담당 서비스가 소유한다.

### 사용자가 제시한 여섯 사례에 적용하면

1. 메일 세 보기: P01로 명확한 내부 보기 탭. 현재 선택은 URL/MDI 복원 상태와 연결한다.
2. `사용 안내`: P04의 제목 옆 정보 아이콘으로 선택적 설명을 제공한다. 사용자 요청에 맞춘 방향이며 아직 제품 변경은 하지 않았다.
3. 메일 설정 장문: 제공자 제한은 제공자 필드 옆, 자동 발송의 적용 범위는 활성화 옆, 저장/시험 단계는 해당 작업 상태로 표현한다. 단순 소개 문장은 도움말로 이동하거나 중복을 제거한다.
4. 대시보드 설명 목록: P11로 현재 운영 상태와 필요한 조치를 먼저 구성한다. 메뉴 안내는 보조 탐색으로 배치하며 업무 편집을 대시보드로 흡수하지 않는다.
5. 인증 정책의 다른 화면 버튼: P03으로 목적·목적지·문맥을 표시하고 실제 필요한 상태/구간에 배치한다. 연결 동선 자체를 임의 삭제하지 않는다.
6. SSO 체크박스/URL: P05로 동일 레이블/컨트롤 기준선을 사용한다. 단순 픽셀 보정 대신 다른 혼합 필드에도 같은 규칙을 적용한다.

## 7. 단계별 적용 순서와 완료 조건

| 단계 | 대상/산출물 | 완료 판정 |
|---|---|---|
| 0. 현황 확정 | 본 문서, 34개 보기·추가 상태·재현 증거, 문제 ID | 현재 단계. 구현/검증 여부를 혼합하지 않음 |
| 1. 상호작용 상세 설계 | P01~P12의 책임·기존 원자 매핑·상태도·키보드·문구·예외. 각 화면의 주 작업/관련 연결/삭제 가능 설명 목록 | 코드 작성 전에 모든 보기의 적용 패턴과 데이터 소유자가 대응됨. 기존 기능의 목적지·실패 복구 보존 |
| 2. 신뢰성 결함 수정 | U07~09 편집 상태, U22 갱신 대상, U06 위험 실행 확인 | 입력→재조회/실패/resize/재개, 활성 보기 갱신, 위험 동작 대상/동사 브라우저 재현 통과 |
| 3. 공용 패턴 구현 | P01~07 우선, P08~12 조립. 메일 운영·인증 정책·앱 메뉴 관리로 서로 다른 구조 검증 | 공용 계약으로 표현 가능하며 페이지별 폭/동작 우회 없음. 대표 화면 통과를 전수 완료로 확대하지 않음 |
| 4. Admin 전수 적용 | 표 34개 + 모든 연결된 상세/편집/개인 화면. 호환 경로 포함 | 보기별 미적용/예외가 0이거나 근거가 명시됨. 역할/변경 책임 유지 |
| 5. 실제 흐름 검수 | PC/모바일/낮은 높이, 선택/검색/편집/오류/복귀/새로고침/권한별 흐름 | 대상 찾기→상태 이해→주 작업 선택→결과 확인을 직접 수행. 기능 성공과 사용성 판정 별도 기록 |
| 6. 공용 영향 회귀 | web-shell/web-auth 변경의 소비 앱과 개인 화면, 메뉴/권한 동선 | 영향 있는 Admin/BMS/PMS/DMS/SNS 실제 화면 확인. 최신 소스/이미지 일치 및 필수 guard 완료 |

3단계의 대표 화면은 패턴 검증용이며 4~6단계를 생략할 근거가 아니다. 필요한 데이터가 없는 승인·권한·충돌 흐름은 격리 데이터로 준비해 검증하고 운영 데이터로 무리하게 처리하지 않는다. 자동 검사와 Ralph 반복 횟수는 사용성 완료의 근거가 아니다.

### 검수에서 반드시 질문할 내용

- 제목과 첫 화면만 보고 무엇을 관리하며 현재 어떤 대상을 처리해야 하는지 알 수 있는가?
- 이 요소가 보기 전환, 위치 이동, 다른 프로그램 연결, 저장 중 무엇인지 클릭 전에 구분되는가?
- 주 작업이 설명·관련 이동·그리드 조절 도구보다 쉽게 발견되는가?
- 대상과 적용 범위가 명확하며 비활성 이유·오류 복구가 작업 가까이에 있는가?
- 입력 중 resize, 다시 조회, 탭 이동, 실패가 발생해도 초안과 대상이 유지되는가?
- 삭제·회수·승인 시 실행할 동사와 결과가 같고, 결과/이력까지 확인할 수 있는가?
- 모바일에서도 같은 판단·작업이 가능하며 설명과 도구만 읽다 끝나지 않는가?

## 8. 이번 작업의 변경 범위

제품 코드·런타임·데이터는 수정하지 않았다. 조사 문서·증거만 작성했다. 기존 다른 세션 변경을 보존했으며 빌드·재배포·커밋·푸시는 하지 않았다. 본 문서로 문제와 설계 순서를 검토할 수 있지만 위 결함은 여전히 남아 있다.

작업 전 preflight와 최종 규칙 동기화 검사는 통과했다. 이번 문서와 Common 색인의 strict 문서 검사, 증거 링크 확인도 통과했다. 전체 문서 검사는 병행 작성된 `2026-11-25-shared-tab-refinement-plan.md`, `2026-11-25-shared-tab-refinement-test-spec.md`의 Changelog 누락 2건으로 실패했다. 해당 문서는 수정하지 않았으며 전체 검사를 통과로 기록하지 않는다. 로그는 `/tmp/admin-ux-audit-{preflight-20261125,sync,owned-docs,docs}.log`에 남겼다.

조사 시작 시 기록한 제품/UI 소스 89개는 종료 시에도 해시가 같았다. Admin과 서버는 동일 이미지의 healthy 상태였다. 자동 탐색의 API/console/runtime 관측 오류는 없었으나, 이는 본 문서의 UX 문제나 실제 재현 결함이 없다는 뜻이 아니다.

## Changelog

| 날짜 | 변경 |
|---|---|
| 2026-11-26 | 수정 전 조사와 후속 구현 현황을 구분하고 적용·검수 대장 연결 |
| 2026-11-25 | U21의 100명 이후 누락 추정 철회: useUsers의 전체 페이지 순회 확인, 대상 검색 개선으로 정정 |
| 2026-11-25 | Admin 기본 34개 보기와 연결 상태의 코드·실행 화면 조사, 재현 결함, 화면별 대장, 공통 패턴 12개 및 단계별 적용·검수안 작성 |
