# PMS 기능별 최종 검증 대조표

2026-11-23. **정의한 범위의 보완·실화면 재검증 및 필수 검사 완료.**

[전체 보완 대장](2026-11-20-full-remediation-register.md) → [실행 기록](2026-11-20-ralph-execution.md) → 이 대조표 순으로 기준·실패/수정 이력·최종 근거를 확인한다. 아래 46개는 36개 업무와 10개 횡단/기반 단위이며 화면 수나 자동 검사 횟수가 아니다. 각 행은 기재된 흐름의 기능 결과와 사용성 관찰을 따로 기록한다. 전혀 없는 기능·데이터·외부 발송은 아래 적용 범위에서 구분한다.

증거 파일은 저장소 `output/playwright/pms-full-ralph-20261120/`에 있다. 실패 실행을 삭제하지 않았으며 최종 열의 재검증 기록을 판정 근거로 사용한다.

| ID / 담당 기능 | 기능 결과: 확인한 실제 처리 | 사용성 결과: 화면 관찰 | 실행 증거 |
|---|---|---|---|
| O01 홈 | 미처리 승인→담당 보고→승인→발행→홈 해소 | 완료 프로젝트에도 남은 내 승인/발행을 별도 조치로 노출 | `home-closed-approval-confirmed41.log`<br>`publication-confirmed42.log` |
| O02 내 프로젝트 | 101건·세 보기·6페이지·검색·새로고침·대상 왕복 | 현재 대상 기본, 완료 기록 조건 명시, 마지막 페이지·보기 복원 | `project-paging31.log`<br>`project-return31.log`<br>`project-picker-mobile32.log` |
| O03 조치 필요 | 현재/종료/전체 범위의 서버 건수·상태와 화면 대조, 소유 항목 이동 | 대상·조치 이유를 함께 표시, 종료 조건/출발 조건 복원 | `queues40.log`<br>`queue-timing40.log`<br>`completed-approval-hidden40.log` |
| O04 종료/전환 | 현재/종료/전체 범위의 서버 건수·상태와 화면 대조, 소유 항목 이동 | 대상·조치 이유를 함께 표시, 종료 조건/출발 조건 복원 | `queues40.log`<br>`queue-timing40.log`<br>`completed-approval-hidden40.log` |
| O05 전체 운영 | 현재/종료/전체 범위의 서버 건수·상태와 화면 대조, 소유 항목 이동 | 대상·조치 이유를 함께 표시, 종료 조건/출발 조건 복원 | `queues40.log`<br>`queue-timing40.log`<br>`completed-approval-hidden40.log` |
| O06 요청 목록 | 각 단계 대기/진행/완료 fixture로 현재2·대기1·진행1·완료1·전체3, 재조회 | 현재 운영 기본, 기록 조건 명시, 다섯 화면 크기 목록 높이·하단 작업 확인 | `stage-filters-confirmed37.log`<br>`stage-list-body31.log`<br>`request-summary34.log` |
| O07 제안 참조 목록 | 각 단계 대기/진행/완료 fixture로 현재2·대기1·진행1·완료1·전체3, 재조회 | 현재 운영 기본, 기록 조건 명시, 다섯 화면 크기 목록 높이·하단 작업 확인 | `stage-filters-confirmed37.log`<br>`stage-list-body31.log`<br>`request-summary34.log` |
| O08 수행 목록 | 각 단계 대기/진행/완료 fixture로 현재2·대기1·진행1·완료1·전체3, 재조회 | 현재 운영 기본, 기록 조건 명시, 다섯 화면 크기 목록 높이·하단 작업 확인 | `stage-filters-confirmed37.log`<br>`stage-list-body31.log`<br>`request-summary34.log` |
| O09 전환 목록 | 각 단계 대기/진행/완료 fixture로 현재2·대기1·진행1·완료1·전체3, 재조회 | 현재 운영 기본, 기록 조건 명시, 다섯 화면 크기 목록 높이·하단 작업 확인 | `stage-filters-confirmed37.log`<br>`stage-list-body31.log`<br>`request-summary34.log` |
| O10 프로젝트 등록 | 실제 등록201→동일 생성 대상·요청 상세; 실패 후 복구 | 필수 필드·취소·등록 및 부분 실패의 재처리 대상 명확 | `project-create.log`<br>`discovery-matrix.log` |
| F01 기본정보·연결 | 기본정보 저장, 자산/조직/프로젝트 연결·왕복·해제; 삭제 취소·503→200 | 판단용 요약과 원장 소유 이동 구분, 삭제 대상 복구 안내 | `basic-edit-save.log`<br>`project-asset-reload-snapshot.log`<br>`project-org-remove-confirmed.log`<br>`project-relation-return.log`<br>`project-delete45.log` |
| F02 단계 진행·이력 | 네 단계 상세 저장/해제·전환, 미충족400→정확한 조건→해소→완료 | 현재 단계·차단 근거·주 조치, 실제 날짜와 null 표시 | `stage-calendar-reload-confirmed28.log`<br>`request-advance-confirmed.log`<br>`proposal-stage-flow.log`<br>`transition-blocked-confirmed31.log`<br>`transition-completed-confirmed31.log`<br>`stage-date34.log` |
| F03 멤버 | 참여 등록·기간 오류400·수정·종료·재배정, 읽기 역할 검수 | 이름/역할/기간·투입 상태와 편집 가능 여부 확인 | `members-add.log`<br>`member-period-after.log`<br>`member-reassign.log`<br>`reviewer-role-restored-confirmed31.log` |
| F04 작업 | 등록·편집·담당·진척·보류·완료/재개, 삭제503→200→연결 공수0 | 담당/기한/상태와 글자 작업, 삭제 영향 및 행 옆 복구 | `task-progress.log`<br>`task-status-flow.log`<br>`task-effort-final45.log` |
| F05 WBS | 목표·부모·자식 연결/해제, 순환 제외; 생성503초안→201·삭제503→200 | 계층·연결 작업·해제 영향, 입력 레이블과 복구 노출 | `wbs-cycle-choice.log`<br>`wbs-unlink.log`<br>`wbs-final45.log` |
| F06 공수 | 3.5→5h편집·삭제→0; 기존7+2.5 보존, 동시1+2→12.5h/4건 | 실제 누계와 이전 직접 입력 구분, 실패 행·합계 갱신 | `effort-flow.log`<br>`delete-recovery-confirmed43.log`<br>`manual-effort45.log`<br>`effort-concurrent47.log` |
| F07 목표 | 추가·수정·상태·연결 일정 이동·삭제 및 연결 해제 | 목표와 연결 일정의 판단 정보, 삭제 영향·재시도 | `objective-create-recovery-after.log`<br>`objective-state-after.log`<br>`planning-link-delete.log` |
| F08 마일스톤 | 추가·목표/기한/달성 수정·재조회·삭제 | 달력 날짜 정합, 목표 연결; 기존 개별 담당 필드 없음 | `planning-date-after.log`<br>`planning-link-delete.log` |
| F09 이슈 | 각 종류 등록·내용/상태 편집·실패 초안/재시도, 삭제503→200 | 종류별 판단 필드·담당 작업, 일반 이슈/피드백·일반 이벤트/보고 구분 | `controls-confirmed49.log`<br>`controls-edit-clean.log` |
| F10 요구사항 | 각 종류 등록·내용/상태 편집·실패 초안/재시도, 삭제503→200 | 종류별 판단 필드·담당 작업, 일반 이슈/피드백·일반 이벤트/보고 구분 | `controls-confirmed49.log`<br>`controls-edit-clean.log` |
| F11 리스크 | 각 종류 등록·내용/상태 편집·실패 초안/재시도, 삭제503→200 | 종류별 판단 필드·담당 작업, 일반 이슈/피드백·일반 이벤트/보고 구분 | `controls-confirmed49.log`<br>`controls-edit-clean.log` |
| F12 변경요청 | 각 종류 등록·내용/상태 편집·실패 초안/재시도, 삭제503→200 | 종류별 판단 필드·담당 작업, 일반 이슈/피드백·일반 이벤트/보고 구분 | `controls-confirmed49.log`<br>`controls-edit-clean.log` |
| F13 이벤트 | 각 종류 등록·내용/상태 편집·실패 초안/재시도, 삭제503→200 | 종류별 판단 필드·담당 작업, 일반 이슈/피드백·일반 이벤트/보고 구분 | `controls-confirmed49.log`<br>`controls-edit-clean.log` |
| F14 산출물 | 등록/수정·연결 null해제·템플릿 적용, 반려→보완→제출→지정 승인, 삭제 | 제출/승인 상태·담당·다음 작업; 템플릿 편집은 소유 프로그램에서 수행 | `deliverable-recovery-after.log`<br>`deliverable-rejection.log`<br>`deliverable-rework.log`<br>`deliverable-approved.log`<br>`template-owner-save.log`<br>`closeout-delete45.log` |
| F15 종료조건 | 조건 편집·의존 산출물·승인·충족/해제, 템플릿 소유 저장·복귀·삭제 | 미충족 이유와 처리 목적지, 단계 완료와 조건 확인 책임 구분 | `condition-edit-current.log`<br>`condition-check.log`<br>`condition-owner-template-confirmed.log`<br>`closeout-delete45.log` |
| F16 인수인계 | 등록/편집·실패/재시도·수락, BMS 실제 조회/preview·409재조회·스냅샷 반영 | 9번째/마지막 후보 탐색, 원본과 PMS 상태·편집 책임 구분 | `after-candidates.log`<br>`candidates-focus-settled.log`<br>`handoff-recovery-states-confirmed.log`<br>`handoff-accept-confirmed.log`<br>`bms-stale-recovery-after.log` |
| F17 피드백 | 21건 페이지·추가 후 신규 노출·수정·해결·완료 범위·삭제 | 소유 화면에서 처리, 해결 항목 검색 도착·기록 조건 자동 선택 | `feedback-create-recheck.log`<br>`feedback-edit.log`<br>`feedback-delete43.log`<br>`feedback-search-confirmed33.log` |
| F18 보고 발행·승인 | 초안 다운로드·예약 반복/월말/원자성·자동 요청·순차 승인/반려/재요청·발행 | 보고 내용/현재 승인자/다음 조치·예정일/실제 발행일 구별 | `report-download.log`<br>`report-repeat-after-confirmed.log`<br>`report-month-after.log`<br>`report-rollover-confirmed28.log`<br>`report-reviewer-reject-confirmed.log`<br>`report-rerequest-after.log`<br>`publication-confirmed42.log` |
| F19 리뷰 | 등록·일정/내용 수정·결과 완료·과거 조회·삭제 | 한국 시간 입력·저장·재조회 일치, 기존 초 보존 | `review-timezone-after.log`<br>`review-complete-confirmed.log`<br>`review-delete-member-entry.log` |
| F20 이전 이슈 | 단건/일괄 정규화·중복 방지·보관·복구·새 원장 이동 | 원문·처리 결과 보존 및 정규 소유 화면 도착 | `legacy-flow.log` |
| A01 기준정보 | 네 자산 등록/편집·비활성/재활성, JSON/CSV/TSV 반입·매핑·이력 복구 | 현재/전체 구분, 구문/참조 오류 옆 복구·원본 보존 | `master-lifecycle-after.log`<br>`master-json-import.log`<br>`master-csv-profile.log`<br>`master-profile-restore.log` |
| A02 템플릿 | 두 종류 필드·순서·제거·저장·승인/보관·이력503재시도/복구 | 목록/편집/이력 역할 구분, 초안 전환 확인·새로고침 유지 | `template-condition-fields.log`<br>`template-fields-create.log`<br>`template-remove-after.log`<br>`template-archive-restore.log`<br>`template-history-recovery30.log`<br>`template-draft-and-body30.log` |
| A03 코드 | PMS 코드 등록/편집/null해제·비활성/복구, 공통 코드 읽기·담당 앱 이동 | 그룹·코드·소유자 구분, 공통 코드 중복 편집 없음 | `code-create-confirmed.log`<br>`code-recovery-after.log`<br>`code-common-readonly.log` |
| A04 메뉴 | 3뎁스 부모·이름·표시/주소/순서 저장, 이동·즐겨찾기·비활성 | 그룹/실행 메뉴와 편집 대상 구분, 숨김 영향·권한 재조회 | `menu-dialog-confirmed29.log`<br>`menu-move-show30.log`<br>`viewer-favorite-entry30.log`<br>`menu-deactivated31.log` |
| A05 메뉴 권한 | 역할/메뉴 읽기·저장·409재비교/재시도·전환 초안·실제viewer403 | 현재/변경 권한과 영향 표시, 공통 역할 편집은 Admin 소유 | `role-conflict-retained.log`<br>`role-conflict-retry.log`<br>`role-draft-guard-confirmed.log`<br>`viewer-owner-and-unfavorite30.log` |
| A06 프로젝트 사용 설정 | 네 옵션 실제 저장/재조회/원복·다른 계정 격리 | 작업 화면 조건과 계정 기본값 분리, 모바일 색인/상태 | `settings-separation-after.log`<br>`settings-roundtrip43.log`<br>`settings-isolation-restored45.log`<br>`manual-effort45.log` |
| X01 메뉴·셸 | 34메뉴/19정식 업무·역할·즐겨찾기·열린 탭·직접 진입 | 4영역·10묶음·3뎁스, 일반/관리 기능 이름으로 발견 | `discovery-matrix.log`<br>`viewer-menu-group30.log`<br>`aliases-final36.log` |
| X02 문맥 | 두 대상·탭 한도·조회 조건·초안·페이지·항목·복귀·새로고침 | 같은 소유 처리와 정확한 대상, 삭제/없는 항목 안내 | `project-return31.log`<br>`tab-context32.log`<br>`template-draft-and-body30.log`<br>`task-search-owner-return33.log` |
| X03 목록·폼·팝업 | 0/1/다건·조건·페이지/정렬, 등록/편집/취소·실패 초안·재시도 | 각 업무 호출 분기와 필드/저장·하단 접근; 선언 개수로 통과 추정 안 함 | `discovery-matrix.log`<br>`project-paging31.log`<br>`body-admin-after29.log`<br>`controls-confirmed49.log`<br>`wbs-final45.log` |
| X04 검색·알림·공통 계정 | 작업/이슈/피드백 검색·실패 복구, 알림 읽음/미읽음/더보기·대상, 계정/SNS 분리 저장 | 모바일 검색·정확한 소유 항목·검색어 복귀·명시 닫기/초점, 부분 실패 보존 | `search-final34.log`<br>`search-recovery38.log`<br>`notification-state35.log`<br>`notification-report-confirmed35.log`<br>`account-roundtrip38.log`<br>`profile-partial-after38.log` |
| X05 앱 경계 | BMS 계약 원본·Admin 서비스 접근 창, 공유 계정 네 앱 회귀 | 앱 이름/대상 유지, BMS 미가입 상태에서 PMS 참조 조회 유지 | `bms-access-popup32.log`<br>`cross-apps-confirmed49.log`<br>`cross-reset-final45.log` |
| X06 오류·권한 | 읽기 역할·403·400·409·503·미존재/정상빈결과, 재시도 정상 응답 | 실패를 0/완료로 축소하지 않고 해당 작업에서 복구 | `viewer-owner-and-unfavorite30.log`<br>`delete-recovery-confirmed43.log`<br>`role-conflict-retry.log`<br>`queues40.log` |
| X07 인증·복구 | 로그인/아이디저장/표시·401·로그아웃, 비밀번호 변경/원복·세션회수, 복구 요청/잘못된 코드 | 업무 returnTo 복원, 오류 이유와 코드 다시 요청·이메일 유지 | `auth-login40.json`<br>`password-flow40.json`<br>`password-reset-confirmed45.log`<br>`cross-reset-final45.log` |
| X08 반응형·접근성 | 1920/1280/390·낮은 창·실제 스크롤·레이블/초점·닫기 복귀 | 대상·판단 상태·주 작업·저장·취소 접근, 넘침 이외 실제 조작 관찰 | `body-part-0-after29.log`<br>`body-part-1-after29.log`<br>`body-part-2-after29.log`<br>`body-part-3-after29.log`<br>`body-part-4-after29.log`<br>`body-admin-after29.log`<br>`notification-state35.log`<br>`password-visible40.log` |
| B01 공용 조립 | Workspace/목록/폼/설정·목적별 팝업 및 영향 네 앱 검수 | 업무 소유 본문과 공용 배치 재사용, 거대 공통 편집 화면 없음 | `admin-frame-after-confirmed.log`<br>`cross-apps-confirmed49.log`<br>`dms-indices45.log` |
| B02 API·서버·갱신 | 160API/167경로 분류, 보고/공수/권한·캐시·이력·예약·집계 검수 | 서버 존재를 UI 존재로 확대하지 않음; 호환·운영·다른 앱 소유 구분 | `effort-concurrent45.json`<br>`task-effort-final45.log`<br>`report-rollover-confirmed28.log` |

## 마지막 배포 재검증

- `routes-final-confirmed49.log`: 삭제 프로젝트의 한국어 안내→내 프로젝트 복귀, `/profile/me`·`/profile/29`가 정확한 공용 프로필로 연결되고 새로고침 유지. 정상 프로필 구간 오류0. 초기47의 경로 해석 누락 및49의 만료 세션은 실패 기록으로 보존한다.
- `download-confirmed49.log`: 피드백·보고·리뷰 각각 스냅샷 다운로드가 접힌 영역 밖에서 보이며 실제 파일 저장. PC 버튼 접근·실제 다운로드·정상 오류0. 당시390px 캡처는 resize 직후 중간 프레임이라 모바일 사용성 근거에서 제외하고 후속51로 대체한다. `feedback-snapshot49.md`, `reports-snapshot49.md`, `reviews-snapshot49.md`에 동일 프로젝트900137의 데이터가 담겼다. 처음49의 삭제 QA 탭404는 정상 통과에서 제외하고 QA 탭 정리 후 다시 확인했다.
- `controls-confirmed49.log`: 통제5종 각각 실제 등록201→새 행 확인→삭제503 원본 보존/인라인 오류→재시도200/행 제거. 등록·재시도 정상 구간 오류0. 초기 등록/삭제 스크립트의 후속 locator 실패 기록을 최종 근거로 사용하지 않는다.
- `cross-apps-confirmed49.log`: 최신 빌드의 Admin/BMS/DMS/SNS 네 앱에서 설정4색인, 모바일 비밀번호 입력 오류와 실행 버튼의 동시 노출, 알림 닫기/초점 복귀, 각 정상 구간 오류0. 초기 `cross-apps41.log`는 마지막 SSE timeout으로 종료됐으므로 완료 증거를 이 실행으로 대체한다.

- `mobile-settled51.log`: 추가 전용 프로젝트900256에서 모바일 메뉴가 렌더된 뒤 배치 안정화를 기다렸다. 피드백/보고/리뷰 세 화면의 첫 대상·상태·주 작업과 스크롤 후 스냅샷 버튼을 육안 확인하고 각각 다운로드했다. 버튼은390×640 안 x16/y589/358×32, 넘침 없음·전체 구간 오류0. 첫 화면과 다운로드 위치 캡처를 분리해 기록했다. 새 fixture도 삭제하여 총118개 프로젝트 정리 감사를 다시 통과했다.

## 완료 판정에 적용한 범위

- **기능과 사용성은 별도 판정이다.** 위 표의 실제 등록/저장/처리 결과와 함께 대상·상태·명시 작업·결과 확인·실패 복구를 관찰했다. 3뎁스 메뉴, 화면 열림, 넘침 0, 빌드 통과 또는 Ralph 반복 횟수만으로 판정하지 않았다. 낮은 창은 외곽 스크롤이 허용되는 기존 최소 작업 높이 계약에서 하단 접근을 확인했다.
- 기존 PMS에 없는 산출물 파일 업로드/다운로드 및 마일스톤 개별 담당 편집은 적용 제외다. 피드백 스냅샷·보고 초안·반입 양식 다운로드는 실제 파일로 검증했다. 최초 대장의 추정 기능은 정정했으며 구현한 기능으로 세지 않았다.
- BMS 후보 9번째/마지막 탐색의 12건 자료는 브라우저 읽기 응답 주입이다. 실제 BMS 원본 조회·충돌·스냅샷 반영은 별도 실데이터 fixture로 확인했다. 주입 결과를 BMS에 12건 등록한 증거로 쓰지 않는다.
- 검수 프로필의 게시물·스킬·경력은 실제 0건이다. 존재하지 않는 게시물의 반응/북마크, 다른 사람 팔로우·외부 메시지·메일 발송은 수행하지 않았다. 공유 프로필 조회/소개/편집·저장·부분 실패·다른 사용자 주소는 확인했다. 비밀번호 복구는 존재하지 않는 검수 이메일 요청200·유효하지 않은 코드400·재요청·문맥 복원까지이며 유효한 메일 코드 수신/사용 성공으로 확대하지 않는다. 실제 비밀번호 변경·원복·다른 QA 세션 회수는 별도 성공했다.
- 공용 변경 영향은 Admin/BMS/DMS/SNS의 설정·인증 복구·알림 및 DMS 설정 색인18개를 검수했다. 다른 앱 도메인 CRUD 전체 인수를 뜻하지 않는다. 네 앱은 최신 빌드 임시 미리보기 UI와 기존 실제 API로 확인했으며 기존 다른 앱 컨테이너는 이번 PMS 배포로 교체하지 않았다.
- 정상 실행 중 API/런타임 오류가 있으면 해당 실행을 통과 근거에서 제외했다. 의도한400/401/403/409/503와 삭제한 대상404는 실패 상태 검증에만 기록했다. 이동에 따른 GET/SSE 취소는 별도 분류했다. 삭제된 QA 프로젝트의 남은 탭404, 만료 세션, 잘못된 locator·탭 이름, 이전 미리보기 SSE timeout도 실패 기록으로 보존하고 정상 경로를 새로 실행했다.

## 책임·구조 검토와 마무리 정리

사용자의12개 기준으로 구현과 화면 증거를 다시 대조했다. 프로젝트별 처리·BMS 원본·공통 계정·앱 설정의 변경 소유자를 유지했다(1–3,8). 각 담당 화면의 제목·현재 상태·글자 작업, 완료 뒤 남은 보고 승인/발행, 현재/과거 기록 조건을 확인했다(4,6,7). 검색/알림/템플릿/BMS/프로필의 목적지와 대상, 원래 조건·초안을 검수했다(5,10). 공용 Workspace/목록/폼/설정/팝업을 사용하면서 도메인 필드·서비스는 담당 모듈에 유지했다(9). 프로그램별 실제 처리와 모바일 판단·주 작업, 공용 영향 범위를 별도로 대조했다(11,12).

마지막 정리에서 반복적인 오류 복구 문구를 줄이고 WBS·공수 입력 레이블을 연결했다. 기능 은닉 재점검에서 피드백/보고/리뷰 스냅샷 다운로드를 접힌 관련 현황 밖으로 옮겼다. 오래된 프로필 주소의 루트 `entry`를 공용 프로필 소유 처리로 전달했다. 이 정리 이후 등록/삭제 실패·복구, 세 화면 다운로드, 내/다른 사용자 프로필·새로고침을 실화면에서 재검증했다. 기준 미달로 발견한 결함을 기록한 채 보완하며, 과거 실패를 최종 성공 기록으로 바꾸거나 지우지 않는다.

## 필수 검사·실행 상태·검수 자료 정리

- 최종 `codex:preflight`·`codex:verify-sync` 통과. 새 문서의 Changelog 누락 경고는 추가 후 전체 preflight 재실행으로 해소했다. 검색 입력44개·로그인 옵션 승인 계약·공용 오류·프레임·입력 및 DMS 계약 검사를 포함한다.
- 공용 변경 후 플랫폼45: 서버 및 Admin/BMS/PMS/DMS/SNS 빌드, 서버 **131 suites / 961 tests** 통과. 이후 PMS 국소 변경은 이미지49 빌드, 변경 ESLint, navigation 회귀와 실제 화면 검수를 통과했다. 공용 인증·markdown 보안·세션59검사도 통과했다. 마지막 주석/공백 정리는 동작 변경이 없다.
- `runtime-health49.json`: 실제 서버와5앱 HTTP200, 전체 플랫폼 readiness200. PMS49가 localhost:3002에 반영됐다. Docker 디스크 복구는 Ubuntu를 유지하며 기존 컨테이너를 보존했고 약133GiB를 회수했다. 이번 미리보기 서버는 종료했다.
- `final-cleanup-audit49.json`: **118개 검수 프로젝트**, 종속 업무 원장, 전용 사용자28/29 비활성·소속/이용권/세션 회수와 기존 조직7 보존 등34개 확인 통과. 원문 보존용 legacy 아카이브3건 및 감사 이력은 의도적으로 유지했다.
- 검수 자산15건·템플릿8개·신규 산출물 카탈로그2건·코드2건을 비활성화하고 임시 BMS 계약을 삭제했다. 관련 증거는 `asset-cleanup45.json`, `group-cleanup45.json`, `catalog-cleanup47.json`, `code-bms-cleanup45.json`, `final-cleanup48.json`에 있다. 기존 공통 산출물의 업무 필드는 이력97/98/99 대조에서 동일하다. 비밀번호/계정 설정 원복 뒤 QA 계정 접근을 회수했다.
- 정리 뒤 `final-home51.log`: 실제 PMS 홈 PC1280/모바일390, 정상 구간 오류0·가로 넘침 없음. 실제 대상이0건인 상태를 그대로 표시한다.

## Changelog

- 2026-11-23: 전체 대장의46개 단위에 실제 처리·사용성 관찰·증거를 연결. 초기 대장의 추정 항목과 외부 발송/타 앱 도메인 검수 제외 범위를 명시. 마지막 기능 노출·프로필 경로 보완과 후속 검수를 기록.
