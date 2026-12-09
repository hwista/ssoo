# DMS 변경 이력

## 2026-12-09 — 후속 실행본의 패널·템플릿 한정 검수 완료

동결 입력 8,787개의 후속 5웹 배포에서 DMS 패널 수정과 공용 카드 높이 수정을 함께 확인했다. 1920×1000, 1440×1000, 390×844·641·640·568·480, 1440×568의 패널 16상태에서 본문과 추천·입력의 경계, 확대 후 입력·전송 도달, 좁은 화면 보조 패널 자동 접기와 넓은 화면 배치를 검수했다. 390×480의 떠 있는 패널은 내부 스크롤이나 Tab으로 전체 입력에 도달하며, 사용자가 좁은 화면에서 보조 패널을 명시적으로 열면 기존 overlay 동작으로 입력을 가릴 수 있어 닫기 동선을 유지한다.

떠 있는 대화·전체 화면 참조, 인라인 템플릿, 뷰어 템플릿의 4문맥을 확인했다. 뷰어는 실제 빈 조회에 한정한 표시용 자료이며 실제 저장·권한·AI 전송은 검증하지 않았다. 정상 로그아웃·익명 상태·남은 요청 0·검수 세션 종료와 주입 자료 제거를 확인했다. 재부팅 후 실행 컨테이너와 이미지가 동일함을 대조했다. 근거는 `output/checkpoints/ui-layer-rounding-scroll-20261209/dms-completion-review.json`이며, 아래 이전 중단 기록과 구분한다. 추천 질문 문구와 긴 시각 표시는 기존 과제로 남고 전체 DMS 사용성 완료를 뜻하지 않는다.

## 2026-12-09 — 낮은 화면 AI 패널 겹침 보완과 중단 검수 재개

390×568 실제 실행본에서 대화 본문의 안내가 추천 질문 위로 겹치는 현상을 재현했다. 짧은 화면에서는 패널 상단을 가용 높이에 맞춰 올리고, 본문 최소 높이·패널 스크롤·이력 버튼의 내부 배치를 같은 640px 높이 조건으로 적용한다. 본문 스크롤 영역이 추천·입력 영역으로 침범하지 않도록 경계를 유지한다. 추천 질문, 입력·전송, 이력, 확대·축소와 닫기 기능은 유지한다. 수정 실행본의 시각·초점 회귀 확인은 별도로 기록한다. 확대된 AI 화면의 보조 패널은 두 영역이 나란히 들어가지 않는 폭에서 기존 자동 접기 계약을 사용해 질문 입력·전송을 가리지 않게 한다. 이력·추천 패널은 기존 펼침 버튼으로 다시 열 수 있으며 넓은 화면의 나란히 배치는 유지한다.

중단됐던 새 문서 유형 선택을 정상 UI 절차에 연결해 인라인 참조 목록의 모바일 행·키보드·마지막 작업 접근을 확인했다. 뷰어 템플릿은 실제 빈 조회에 한정한 표시용 자료로 행 높이와 미리보기 종료 후 동일 항목·검색·스크롤 복귀를 확인했으며, 업무 저장이나 실제 템플릿 권한 검증을 뜻하지 않는다. 실행별 원본과 검수 절차 교정은 `output/checkpoints/ui-layer-followup-20261209-afternoon/dms/`에 보존한다.

## 2026-12-09 — 정리 후 실행본 복원과 한정 회귀 확인

동결 입력 8,786개로 만든 5웹 실행본을 적용하고 기존 서버·DB 및 직전 웹 복원본을 보존했다. DMS 떠 있는 대화/전체 화면의 실제 참조 목록에서 모바일 카드·DOM 행·RowNode 높이 일치와 PC 복귀를 확인했다. 설정 AI 패널의 명시적 닫기 후 실제 진입 버튼 초점 복귀, 첫 확대 시 AI 탭/본문 활성, 축소 후 초안 보존은 PC와 390×568에서 통과했다. 입력 초안은 원값으로 복원하고 정상 로그아웃·익명 응답·요청 종료·정확한 세션 닫기를 확인했다.

전체 사용성 완료 기록은 아니다. 새 문서는 실제 유형 선택 단계가 있어 준비된 자동 진입 절차에서 중단됐으며, 인라인/뷰어 템플릿 후속 검수는 남아 있다. 낮은 높이의 추천 영역과 본문·주 작업 노출도 별도 시각 검수 잔여이며 기존 문제/새 회귀 구분은 아직 판정하지 않았다. 근거는 `output/checkpoints/ui-layer-resume-20261209/`에 보존한다.

## 2026-12-08 — 설정 AI 닫기 초점과 탭 이동 문맥 보존

설정에서 연 AI 패널의 내부 닫기 버튼은 같은 사용자·활성 탭의 실제 진입 버튼이 여전히 사용 가능한 경우에만 초점을 돌려준다. 바깥 클릭·크게보기·사용자 변경에 따른 닫기는 새 화면의 초점을 가져오지 않으며 초안은 기존 계약대로 유지한다. 설정에서 일반 업무 탭으로 이동할 때는 공용 탭 수명주기가 승인한 대상을 일회성으로 연결하여 주소가 `/`로 바뀌는 과정에서 홈이 대상을 덮지 않게 한다. 초기 홈 진입·명시적 홈 이동·다른 사용자와 유효하지 않은 대상은 기존 홈 처리를 유지하고, AI 최소화는 기존 공용 인접 탭 선택 정책을 따른다. 실제 실행본의 발견 근거와 소유 함수 회귀를 구분하며 새 실행본의 첫 활성 화면·닫기 초점 검수는 별도로 연결한다.

## 2026-12-08 — 닫힌 AI 대화 패널의 키보드 초점 차단

닫힌 패널의 크게보기 버튼에 초점이 들어간 관측과, 닫힘 애니메이션 종료 후에도 숨은 입력란에 역방향 Tab 초점이 정착한 재현을 근거로 해당 경로를 보완한다. 패널 section은 닫힌 동안 `inert`로 비활성화하고 재열기 때 해제한다. 대화·입력 초안, 마운트 수명, 애니메이션과 기존 열기·닫기·확대 처리는 유지한다. 별도 포털에 열리는 이력·참조 팝업은 이 속성의 범위 밖이며 기존 닫힘 계약을 따른다. 발견 실행본과 수정 소스 검증을 구분하며, 후속 실행본에서 닫힘 정착 후 정·역방향 Tab, 재열기 초안·입력 및 이력 메뉴의 정상 닫힘을 확인한다.

## 2026-12-07 — 권한 부여 대상 문서 조회·선택 공용화

문서 권한 관리의 직접 부여 대상 문서는 읽기 전용 선택값과 찾기 팝업으로 표시한다. 기존 관리 가능 문서 조회 결과 안에서 문서명·경로 검색과 페이지를 제공하고 공용 Grid로 후보를 표시한다. 새 API나 권한 처리는 추가하지 않는다. 조회 중·실패·목록에서 사라진 기존 선택을 구분하고, 최신 후보 확인 전 선택 확정과 권한 부여를 막으며 기존 ID·다른 입력·취소·해제는 유지한다. 공개 대상 조직 선택에는 문서별 문맥 키를 전달한다. 소스 검사와 후속 실행본의 실제 선택·키보드·오류 복구 검수는 구분한다.

## 2026-12-07 — 템플릿 미리보기 후 목록 문맥 복귀

읽기 전용 템플릿 미리보기를 여는 동안 연결 템플릿 선택창을 유지한다. 미리보기를 닫으면 기존 검색어·가상 행·스크롤과 선택 버튼 초점으로 돌아가며, 낮은 모바일 화면에서 목록을 다시 만들어 검색 입력으로 돌아가던 문제를 보완한다. 공용 팝업의 최상위 초점·배경 비활성화 계약을 사용하고 편집기 적용, 후보 조회, AI 생성, 권한·저장 처리는 유지한다. 실제 실행본의 발견 근거와 수정 컴포넌트의 격리 회귀를 구분한다.

## 2026-12-07 — 템플릿 후보 작업명과 실제 처리 일치

편집기의 연결 템플릿 후보는 기존 처리대로 현재 편집 본문에 적용하므로 행 작업을 `템플릿 적용`으로 명시한다. 뷰어의 읽기 전용 후보는 `미리보기`를 유지한다. 후보 조회, 선택 콜백, AI 생성, 저장·권한 처리는 변경하지 않는다. 실제 편집 진입이 협업 쓰기 차단으로 미도달한 범위는 격리 컴포넌트 검증과 구분한다.

## 2026-12-07 — 전역 AI 버튼과 본문 작업 공간 분리

전역 AI 대화 버튼이 실제로 표시되는 경우에만 공용 앱 프레임의 하단 예약 공간을 사용한다. 인증·서비스 권한·활성 탭 조건은 하나의 DMS 판정으로 버튼 표시와 프레임에 함께 적용하며, 기존 전체 대화·업무 설정의 제외 조건과 드래그·원위치 복귀·패널 처리는 유지한다. 비밀번호·경력·문서 패널의 작업을 가리지 않도록 본문 스크롤 영역과 기본 버튼 위치를 분리한다. 공용 프레임과 실제 앱의 검증은 구분하며, 업무 변경은 검수 중 전송하지 않는다. 순수 가시성 회귀는 `apps/web/dms/scripts/validate-floating-assistant-visibility.test.mjs`, 원컴포넌트 격리·드래그·크기 변경 재현은 `scripts/qa/dms-floating-reserve/README.md`의 실행별 기록 절차를 따른다.

## 2026-12-07 — 댓글·답글 등록 작업의 가림 해소

문서 패널의 댓글 전송 아이콘이 전역 AI 대화 버튼과 겹치는 실제 PC·모바일·낮은 높이 관측에 따라, 동일 제출 처리를 입력 아래 왼쪽의 `댓글 등록`·`답글 등록` 글자 버튼으로 표시한다. Enter 제출, Shift+Enter 줄바꿈, 답글 취소, 비동기 대기와 실패 시 초안 보존은 유지한다. 소스와 격리 컴포넌트 검증을 새 실행본의 실제 문서 패널 검수와 구분하며, 업무 댓글은 전송하지 않는다.

## 2026-12-07 — 설정 숫자 입력 원복 시 변경 표시 해제

숫자 설정을 수정한 뒤 최초 표시 문자열로 정확히 되돌렸는데도 변경 표시가 남는 기존 동작을 보완한다. 일반 입력과 선택값이 유한한 원래 숫자의 표시 문자열과 정확히 같아졌을 때만 원래 숫자 타입을 복원한다. 빈값·미완성 입력·앞자리 0과 다른 숫자 초안은 문자열로 유지하며, 체크박스와 기존 저장 시 변환·검증은 바꾸지 않는다. 소스 회귀와 새 실행본의 PC·모바일 원복 검수를 구분하며, 현재 실행본 검수는 수정 전 후보를 대상으로 진행 중이다.

## 2026-12-02 — 검색 결과의 문서 주소 진입 복구

최종 QA에서 PMS 검색의 실제 `common/build.md` 링크가 DMS의 SSR 404로 끝나는 문제를 확인했다. 유효한 문서 주소를 기존 셸에 rewrite하고, 한 번 해석한 경로와 검색 강조어를 기존 문서 탭 처리에 연결했다. 생성 예약값 네 종류와 잘못된 경로의 기존 복귀 정책, 문서 권한·초안 보호는 유지한다. 실제 소스의 경로 해석·middleware 회귀 20개를 DMS guard에 연결했다. 새5웹 후보에서 실제 PMS 링크의 PC/390 도착·reload·검색 복귀8확인, 예약/없는 문서10확인 및 정상 로그인 후 공백 문서/강조어 보존을 확인했다. 세부 범위·실패 원본·운영 미반영 경계는 [최종 통합 대장](../../common/explanation/architecture/2026-11-26-pms-bms-sns-ux-rollout.md)에서 별도로 기록한다.

## 2026-11-24 — 공용 프로필 초안 보호 연결

DMS의 공용 MDI 본문에도 폼별 변경 상태 등록을 연결했다. 기존 문서 편집 상태 등록과 함께 동작하며, 개인 프로필에서 기술·경력을 입력한 채 탭을 닫으면 공용 확인창으로 보호한다. DMS 문서 처리 소유는 유지한다. 격리 QA에서 프로필 기술 입력→탭 닫기→현재 화면 유지 및 초안 보존을 확인했다. [SNS 정비 검증 대장](../../sns/planning/2026-11-24-maintenance.md)에 공용 프로필의 다른 앱 영향과 배포 범위를 기록한다.

## 2026-11-24 — 공통 탭 작업 도구

공용 도구로 검색·정리·고정·최근 닫은 화면·키보드·새로고침을 제공한다. 실편집 검수에서 발견한 새 초안의 공통 임시 경로 잠금 충돌은 DMS에서 실제 문서 식별자가 생긴 후 협업에 연결하도록 보완했다. 문서 편집 상태와 새 문서 복원 정보는 DMS가 연결하며, 폐기한 입력을 복원하지 않는다. 설정 deep link 이동이 최근 닫은 기록을 지우던 공용 회귀도 실제 사용자 scope 정리로 분리해 보완했다. 최신 통합 실행본에서 탭 도구·한도·모바일·설정 이동/로그아웃과 새 초안/기존 문서 입력 보호를 통과했고 문서 저장 요청은 0건이다. 실제 입력 보존 및 다른 문서 보호 결과는 [공통 인수 기록](../../common/explanation/architecture/2026-11-24-shared-tab-tools.md)을 따른다.

2026-11-23 공통 탭 수명주기: 한도·교체·닫기 확인을 web-shell로 통합하고 DMS 문서의 미저장 상태를 공통 확인창에 연결했다. 헤더 검색/새 문서와 사이드바 닫기도 같은 저장소 동작을 사용한다. 문서 편집 데이터와 AI 패널 전환은 DMS가 유지한다. 5앱 검증 결과는 [공통 탭 검수](../../common/explanation/architecture/2026-11-23-shared-mdi-lifecycle.md)에 기록한다.

2026-11-20 Admin 통합 검색 Ralph 검수에서 문서 AI 요약 대기로 인한 시간 초과를 재현했다. 검색 결과 보강 worker 전체가 공유하는 5초 deadline과 호출 취소를 적용하고, 완료한 AI 요약 및 미완료 항목의 기존 문서 요약·snippet·권한 상태를 보존한다. 부분 완료/첫 요청 지연 회귀 테스트와 실제 화면 결과는 [Admin Ralph 검수](../../common/explanation/architecture/2026-11-20-admin-ralph-review.md)에 기록한다. DMS 웹 화면은 변경·배포하지 않는다.

2026-11-18 그리드 재검수: 설정 목차 폭과 권한 요약 열 수를 본문에 맞추고, 수집 큐의 오류·만료 경고는 유지하며 정상 연결 상세와 경로 정보보다 작업 이력을 먼저 접근하도록 조정한다. 승인·재시도·취소·권한 처리 소유자는 유지한다. 최종 실제 브라우저 검수는 [공용 수정 대장](../../common/explanation/architecture/2026-11-18-platform-grid-usability-rework.md)에 기록한다.

2026-11-13 직접 부여 출처와 준비도 표시 보완: DB의 `direct` 권한 출처가 공유 타입·서버 메타데이터 변환에서 누락되던 문제를 고쳐 목록·캐시·콘텐츠 정본 경로에서 보존하고 ‘직접 부여’로 표시·필터링한다. 날짜 어미가 한 글자만 줄바꿈되지 않도록 해당 셀의 단어 단위 줄바꿈을 적용한다. 정기 재동기화 중에는 직전 완료 상태와 실패 이유를 유지하며 최초 미완료·실제 실패·parity 경고는 기존대로 노출한다. 서비스 상태 전환과 기존5초 준비도 캐시는 구분하며 동기화 대기·30초 주기·인가 규칙은 변경하지 않는다. 출처8개와 준비도4개 회귀를 추가했고 최종 배포·브라우저 결과는 공용 그리드 검증 기록에 연결한다.

2026-11-13 권한 회수 후 목록 반영 지연 보완: 기존 회수 API가 성공한 문서·권한 식별자에 한해 진행 중 목록 조회를 취소하고 해당 권한 행과 역할·만료 집계를 즉시 갱신한다. 다른 문서·권한·신청 집계와 기존 재조회는 유지하며 실패 응답에서는 캐시를 변경하지 않는다. 실제 QueryClient/MutationObserver로 성공 전 미변경, 대상 격리, 실패 보존, 늦은 조회의 회수 행 복원 방지 등 7개 의미 검증을 통과했다. 최종 실제 배포에서 모바일109ms·PC90ms 반영, 마지막 권한 회수 후 양 화면 재조회0건과 QA 문서 삭제·86건 복원을 확인했다.

2026-11-12 공용 그리드 사용성 보완: 문서 권한과 수집 작업의 이름·결과 열에 가변 너비를 주고 상태·횟수·제어 열 폭을 정리했다. 전체 조회 배열의 텍스트·숫자·날짜·상태 필터를 연결하고 권한 표는 내용 높이, 수집 목록은 상한이 있는 내용 높이를 사용한다. 취소·게시 완료와 처리 중 행은 가능한 제어가 없음을 표시하며 기존 승인·재시도·취소 조건과 API는 유지한다. 문서 본문·표 편집·인쇄 표현은 운영 목록으로 전환하지 않는다. 실제 배포의 PC·모바일에서 상태별 필터, 정확한 대상의 권한 취소·수집 승인 확인 취소와 QA 원상 정리를 확인했다. 수집 제어 두 버튼의 PC 줄바꿈을 발견해 제어 열 최소 폭을 192px로 보완했다. 2026-11-13 최종 배포에서 PC 1440×1000·모바일 390×844 네 조합과 실제 이미지 네 장을 재검수했다. 제어 버튼 한 줄·세로 중앙 정렬, 첫 카드의 대상·상태·작업, 역할·유효기간·직접 부여 출처·수집 상태 필터 최종24개 검사와 숫자·날짜 필터 5개 검사를 확인했다. 임시 문서·권한은 정상 API로 정리했고 수집 QA 작업은 취소 이력으로 보존했다. 실제 게시·실패 작업 재시도·소유권 이전 및 전문 문서 편집·인쇄 동일성은 이번 검증에 포함하지 않았다.

2026-11-10 플랫폼 공용 그리드 적용: 문서 권한 상세와 수집 작업 이력을 `SsooDataGrid`로 연결했다. 사용자별 열 보기, 안정적인 행 식별, 모바일 대상·상태·작업 요약을 적용하며 문서 소유자 권한의 회수 제한, 수집 상태별 승인·재시도·취소와 기존 갱신 동작은 담당 화면이 유지한다. 문서 본문 표와 편집기는 원본 표현을 유지한다. 적용 범위와 실제 브라우저 검증 상태는 [공용 그리드 검증](../../common/explanation/architecture/2026-11-10-platform-grid-verification.md)에 기록한다.

실제 권한 행 검수에서 API가 제공한 이름·로그인 ID가 화면에 반영되지 않는 문제와 행별 만료 판단 정보 누락을 보완했다. 역할 옆에 무기한·기간 내·만료와 기한을 표시하며, 기간 상태를 실제 접근 허용 여부로 표현하지 않는다. 직접 부여 출처의 기존 서버 매핑 누락과 재동기화 중 준비도 표시 경합은 이번 앱 표시 변경과 구분해 검증 문서에 남긴다.

2026-10-07 verify 용량 기준 분리: #203 verify가 8 GiB 기준을 넘긴 상태로 정리 없이 빌드하다 이미지 unpack 중 디스크 부족으로 실패했다. verify 이미지 빌드 전 기준을 `CI_VERIFY_MIN_FREE_KB`(기본 10 GiB)로 분리하고 plan·build 기준은 유지했다. 측정값을 trace에 남긴다. 상세는 [배포 가이드](../guides/deployment.md)에 기록한다.

2026-10-07 GitLab `ai_review` 제거: push 이후 결과와 무관하게 성공하던 참고용 AI 리포트 job·스크립트·계약 시나리오와 CI verify 이미지의 jq를 제거했다. 배포 판단은 verify·db_check·health 검사가 맡는다. 앱 AI 기능의 `AZURE_OPENAI_*` 설정은 유지한다. 상세는 [배포 가이드](../guides/deployment.md)에 기록한다.

2026-10-06 준운영 db_check와 compat launch migration: #195 staging deploy는 db push가 `common`으로 옮겨진 공통코드 테이블을 drop/create로 처리하려 해 스스로 중단했고 기존 서비스는 유지됐다. compat db-init이 db push 전에 기준선 이후 launch migration 7개를 순서대로 한 번씩 적용하도록 하고(db push 객체 이름 차이는 shim으로 보정), 배포 전 실제 DB 복제본에서 db-init을 2회 실행하는 `db_check` job을 deploy 앞의 정지 지점으로 추가했다. 로컬에서 배포본 `4bc0af35` 스키마 DB에 7개 적용 → 재실행 무변경 → 새 스키마 db push "already in sync"를 확인했다.

2026-10-06 준운영 `staging` 배포 모드: 새 release pipeline(#189·#190)이 runner 권한·RHEL CA 경로로 verify에서 멈췄고, 정식 `apply`는 runner host의 복원 검증 백업·리허설·smoke token과 launch baseline DB를 요구해 준운영에 배포할 수 없었다. 사용자 결정으로 준운영은 `rehearse` 없이 배포 직전 DB/DMS 덤프 → compat db-init(기존 앱 무정지) → server·앱 교체 → health 확인으로 배포한다. 정식 `apply` 경로는 유지한다. 상세는 [배포 가이드](../guides/deployment.md)의 준운영 `staging` 배포 모드에 기록한다.

2026-10-06 게시 직전 GitLab `6115462b`의 배포 범위 AI review·실패 시 자동 진단·jq CI 의존성을 통합했다. 실제 앱 소스와 배포 이미지의 변경은 없다.

2026-10-06 GitLab `4bc0af35`의 DB 복구·선택 빌드·DMS 진단 이력을 현재 immutable release 계약에 통합했다. [통합 기준](../../common/explanation/architecture/2026-10-06-repo-local-release.md).

2026-10-02 실제 조직 공개 저장 후속: 컬럼만 갱신되어 문서 동기화가 공개 범위를 되돌리던 결함을 정본 메타데이터 동시 갱신으로 수정했다. 회귀 3개와 실제 DB 반복 동기화 보존을 확인했다. 모바일 설정의 최초 로딩 뒤 너비 측정 누락도 공용 화면 틀에서 수정해 조직 선택/저장과 데스크톱 색인 복원을 검증했다.

2026-10-02 검증 실패 복구: 권한 요청 상태 조회 실패 안내를 공용 `SsooErrorNotice`로 연결했다. 기존 설명·메모 보존·재시도 동작을 유지하며 raw alert 우회 검사를 해소했다. BMS 재개 과정에서 중단됐던 전체 서버 회귀는 97묶음·739테스트 재실행 통과, 전체 preflight와 공용 오류 템플릿 61검사 통과. 격리 DMS guard/production 빌드와 실제 컴포넌트 브라우저 9검사도 통과했다. 최종 결과는 [복구 검수 기록](../../bms/planning/2026-09-30-menu-functional-audit.md)을 따른다.

2026-10-02 복구 후 실제 격리 DB·두 계정 승인/회수·grant 만료·SSE/WebSocket·알림 원문 차단 검증을 수행했다. 검색 신청 상태가 현재 grant의 회수/만료를 반영하고, 요청 창이 최신 상태를 조회하며 공용 오류 안내와 재시도를 유지하도록 보완했다. 기존 검색 발견 정책과 이미 읽은 본문의 즉시 원격 삭제 비보장은 유지한다. [실행 결과와 한계](../../common/explanation/architecture/2026-10-01-onboarding-implementation.md). Docker 미반영.

2026-10-02 공용 알림 후속: 목록·읽음 응답·SSE 전달에서 현재 문서 ACL을 재검사한다. 권한 없는 원문 정보는 가리고 읽음 이력·승인/회수 상태와 안전한 설정 진입을 유지한다. 로컬 단위 및 모의 API 브라우저 검증과 실제 DB 검증 잔여를 [구현 대장](../../common/explanation/architecture/2026-10-01-onboarding-implementation.md)에 구분했다.

2026-10-02 온보딩 공유 후속: 승인 조직 선택과 개인/조직/전체 공개 API·UI, BMS 생성 문서의 개인 소유/출처 조직 공개, WebSocket 전달 시 현재 권한 재검사를 구현했다. PostgreSQL I/O·Docker API 장애로 새 DB·브라우저 회귀는 미완료이며 Docker 미반영이다. [구현 대장](../../common/explanation/architecture/2026-10-01-onboarding-implementation.md).

2026-10-01 공용 온보딩 1차: DMS를 포함한 5앱 providers에 참여·서비스 승인 boundary를 연결하고 AI adapter가 원본 문서의 현재 ACL을 재확인하도록 추가했다. 문서 소유·개별 공유 동작은 유지하며 조직 공개 대상 누락 이전과 업무 문서 자동 조직 공개는 [공용 구현 대장](../../common/explanation/architecture/2026-10-01-onboarding-implementation.md)의 후속 단계다. 실제 DB/Docker 미반영.

2026-10-01 플랫폼 배포 로컬 구현: GitLab 최신 복구 9개 commit/17개 파일을 개발본과 내용 병합했다. core와 5앱 readiness, 플랫폼 guard, 서비스별 불변 이미지·설정 manifest, 변경분 build, 실제 백업 clone 리허설 및 DB 변경 없는 경우에 한정한 rollback을 추가했다. 원격 배포·기존 DB baseline 전환은 미실행이며 [활성화 조건](../../common/explanation/architecture/2026-10-01-deployment-design.md)을 따른다.

2026-09-30 준운영 배포 재발 방지 계획: 오늘 장애(#176~#184)에서 배포하면서 결함을 발견하던 흐름을 막기 위해 build 전 배포 리허설 stage, 무중단 배포 순서·rollback compose snapshot, 변경 서비스만 빌드, 진단 stage 정리, 준운영 보안 후속을 [실행 계획](2026-09-30-staging-deploy-hardening-plan.md)으로 정리했다. 구현 대기.

2026-09-30 준운영 db push 대상 host: pipeline #183 deploy에서 compat SQL·protected baseline·기본키 정규화는 통과했으나, 준운영 DB URL host가 compose `container_name`인 `ssoo-postgres`라 guarded `db push`가 거부됐다. 같은 compose postgres 컨테이너를 가리키는 `ssoo-postgres`를 허용 host에 추가하고, 리허설도 실제 host 이름으로 2회 연속 완료를 확인했다.

2026-09-30 준운영 db-init 호환 경로 복구: pipeline #179/#182 deploy에서 새 `db-init`이 compat SQL의 비보호 legacy 컬럼 참조(`snapshot_json`)로 `exit 3` 실패했다. 배포 중인 `cbd9d7e0` 상태를 WSL PostgreSQL에 재현(서버 진단과 schema별 table 수 일치)한 리허설로 후속 결함 3건(`ranker_code` 참조, protected baseline `pk_*` 기본키 이름으로 인한 Prisma `db push` 문법 오류, 이전 history trigger의 seed 이력 NOT NULL 위반)을 함께 찾아 수정했고, 수정 후 `db-init` 2회 연속 `✅ complete`를 확인했다. 상세 절차는 [AI/RAG runtime runbook](../../common/guides/ai-rag-runtime-runbook.md)의 DB Init Modes에 기록한다.

2026-09-30 준운영 배포 overlay: GitLab deploy가 `compose.yaml`만 사용해, 강화된 base(`AUTH_ALLOW_INSECURE_PRODUCTION_DEFAULTS` 기본 `false`, `DMS_INSTANCE_ENV: ""`)에서 server가 config validation으로 기동하지 못했다. 준운영 서버 전용 `compose.staging.yaml`로 #160 당시 동작(검증 우회, DMS `prod` 역할·`LSWIKI_DOC`)을 명시 overlay로 보존하고 pipeline `COMPOSE_FILE`로 적용한다. 진단 trace는 모든 URL의 userinfo 비밀번호를 마스킹한다.

2026-09-30 CI runtime 진단: pipeline #179 deploy에서 새 `db-init`이 `exit 3`으로 실패하고 rollback한 이전 server도 unhealthy가 되었지만, rollback이 container를 재생성해 실패 로그가 사라졌다. deploy 실패 직후·rollback 실패 시 읽기 전용 진단(container 상태·health·로그·DB migration 이력, 비밀값 마스킹)을 trace에 남기고, 같은 진단을 `diagnose_runtime` manual job으로 제공한다.

2026-09-30 CI build secret 권한: image 정리 후 처음 진행된 build가 Buildx filesystem entitlement(`fs.read=/dev/null`) 요구로 중단되던 문제를 compose 최상위 secret 파일 경로만 명시 허용해 복구했다. 상세는 아래 2026-09-30 항목에 기록한다.

2026-09-30 CI runner image 정리: Docker 용량 부족으로 `verify`가 반복 실패하던 문제를 서비스별 최근 commit build 3개·`ci-backup` 2개 보관 정책으로 복구했다. 사용 중·현재 `latest`·현재 pipeline SHA·last-backup manifest image는 항상 보존한다. 상세는 아래 2026-09-30 항목에 기록한다.

2026-09-23 대화 도구 후속 완료: 사용자 “승인”으로 작은 화면의 새 대화·기록 버튼을 제목 아래로 옮기고 목록을 창 안에 배치했다. 넓은 화면·기존 대화 처리·문서 드래그를 유지한다. 설정/문서 14개 크기별 상태와 총 204개 동작 검사, 새 빌드·보호 검사를 통과했다. [핸드오프](2026-09-23-assistant-history-layout-handoff.md). 별도 승인 대기 1→0건, 검색창 배경 차이는 미재현으로 유지한다.

2026-09-23 설정 잔여 승인 적용: 사용자 “적용하자”로 설정 18개 메뉴의 제목·현재 위치·상단 대화 버튼, 서식 항목명·날짜와 운영 표시를 정리했다. 최종 빌드·보호 검사와 90개 기본 화면 상태, 입력·복구·날짜·운영 표시를 확인했다. 기존 문서 대화 버튼·저장·서버 계약을 유지한다. 작은 화면의 대화 도구 잘림은 별도 승인 대기 1건으로 분리했으며 검색 배경 차이는 미재현이다. [핸드오프](2026-09-23-settings-residual-handoff.md).

2026-09-23 별도 설정 후속 승인 적용: 사용자 “승인”으로 권한 관리·계약 설정 2개·수집 큐·관리자 템플릿의 배치와 템플릿 조회 실패 안내/재조회를 적용했다. 기존 저장·권한·확정·서버 계약을 유지한다. 새 빌드·보호 검사와 기본 40상태·입력 배치 25상태·입력 및 복구 검사 26개를 확인했다. 중간 스크롤의 대화 버튼 가림은 별도 잔여이며 [핸드오프](2026-09-23-settings-detail-layout-handoff.md)를 따른다.

2026-09-22 검색 결과 표현 완료: 사용자 “적용하자” 승인으로 공통 검색 카드에 업무 명칭·선별 정보·이동 서비스 표시를 적용했다. 문서관리 전용 문서 카드·권한·검색 기록·도우미는 유지한다. 문서관리 브라우저 29개 검사와 보호 검사·새 빌드를 확인했다. 동적 요약을 분리한 전용 카드 2건의 고정 텍스트 보존 및 실제 문서 열기를 검증했다. [핸드오프](../../common/explanation/architecture/2026-09-22-search-results-handoff.md).

2026-09-22 로그인 옵션 완료: 사용자 “진행”으로 아이디 저장·비밀번호 표시를 기존 공용 로그인에 연결했다. 비밀번호 찾기 위치를 공용 옵션 배치로 맞추며 기존 인증·문서 권한·저장·배포 계약을 유지한다. 새 빌드·보호 검사와 문서관리 28개 실제 동작 검증, 네 화면 폭을 확인했다. [핸드오프](../../common/explanation/architecture/2026-09-22-login-options-handoff.md).

2026-09-22 설정 입력 행 배치 완료: 사용자 “진행”으로 개인 설정 4개·시스템 설정 6개의 항목명/입력란 겹침을 보완했다. 입력 행의 실제 가용 폭이 좁을 때 세로 배치하며 기존 공용 입력 원자·값·검증·저장 계약을 보존한다. 새 빌드·보호 검사·브라우저 102상태와 입력 유지·초기화·오류 안내를 검증했다. [핸드오프](2026-09-22-settings-field-layout-handoff.md). 아래 상단 배치 기록에서 남겼던 설정 내부 잔여의 후속 처리이며 설정 전체 기능 완료 판정은 아니다.

2026-09-22 승인 상단 배치 완료: 사용자 “좋아 진행”으로 768~1023px 검색 상단을 두 줄·104px로 배치했다. 알림창은 실제 상단 아래를 따라가며 검색 후 입력 비우기·모바일·검색 없는 설정 상단·문서/저장 계약은 보존했다. [공용 핸드오프](../../common/explanation/architecture/2026-09-22-header-search-layout-handoff.md). 다섯 새 빌드·실제 검색 및 설정 상단 세 크기를 확인했다. 좁은 설정 내부의 항목명 겹침은 기존 미정리 잔여이며 이번 완료에 포함하지 않는다.

2026-09-18 승인-15 완료: [핸드오프](../../common/explanation/architecture/2026-09-18-document-diagram-handoff.md). 네 종류 도식의 읽기·편집/템플릿 미리보기·인쇄, 원문 전환·검색·일시 실패 재시도와 좁은 화면 도구 배치 보완. 원문/계약 보존·기존 업무 11/11·다섯 웹 빌드 통과. 21완료·1잔여·운영 증거 0/5. 아래는 이전 단계 기록이다.

2026-09-17 승인 준비: [다이어그램 적용안](2026-09-17-diagram-approval-proposal.md). 두 도식의 읽기·미리보기·인쇄 글 표시와 휴대폰 도구 겹침 재현, 원문 보존·실패 복구·좁은 화면 배치 범위 제시. 제품 변경 없음, 기존 승인-15 대기 유지.

2026-09-17 알림 후속: [연결 오류](../../common/explanation/architecture/2026-09-17-notification-stream-handoff.md)를 실제 브라우저에서 재현하고 공통 프록시의 이전 본문 길이·압축·전송 정보를 제거했다. 기존 화면·요청/응답 데이터·재시도·권한·다운로드는 보존한다.

2026-09-17 후속: 고객관리의 [계약 초안 내부 승인](../../common/explanation/architecture/2026-09-17-contract-internal-approval-handoff.md) 구현·검증 완료. 기존 문서 열람 권한과 문서 등록 절차를 재사용하며 문서관리 화면·기존 연동 계약은 변경하지 않았다. 기존 문서관리 회귀 4/4와 필수 가드 통과.

2026-09-17: 사용자 1번 선택 승인에 따라 계약 역할별 생성 기록 안내를 설정·계약 화면·새 기록에 반영했다. 실제 담당자별 결재 미구현과 구분하며 과거 기록·기존 요청/응답·상태값을 보존한다. [처리 결과](../../common/explanation/architecture/2026-09-17-contract-records-handoff.md).

> 최종 업데이트: 2026-09-30
> 참고: 이 문서는 historical entry 를 보존하므로, 과거 항목에는 sidecar-era terminology 가 남아 있을 수 있습니다.

---

## 2026-09-30

### CI runner image 누적 정리

- shell runner의 Docker root 여유 공간이 1.4 GiB까지 줄어 `verify`가 용량 preflight에서 반복 실패하던 문제를 복구합니다. 원인은 build마다 남는 `app-<service>:<SHA>`와 deploy마다 남는 `app-<service>:ci-backup-*` tag가 기존 dangling/BuildKit 정리 대상이 아니어서 image 112개(사용 11개, 44.9 GB)가 누적된 것입니다.
- verify/build 직전 서비스별 최근 commit build 3개와 backup 2개만 남기고, 중단된 verify image를 제거합니다. container 참조 image, 현재 `latest`, 현재 pipeline SHA, last-backup manifest image는 항상 보존하며 `-f` 없이 삭제합니다. 보관 개수와 dry-run은 `CI_IMAGE_RETENTION_COMMIT_KEEP`, `CI_IMAGE_RETENTION_BACKUP_KEEP`, `CI_IMAGE_RETENTION_DRY_RUN`으로 조정합니다.
- pipeline contract에 보관 범위·보호 대상·범위 밖 tag/외부 image 비접촉·dry-run 무삭제·잘못된 보관값 차단 시나리오를 추가했습니다.
- pipeline #178에서 정리 후 여유 공간이 1.4 GiB에서 20.5 GiB로 회복되어 verify가 통과했습니다. GitLab 10.4는 pipeline API `variables`를 job에 전달하지 않아 dry-run 없이 실제 정리가 실행됐으며, 운영 image·최근 build·최근 backup은 정책대로 보존됐습니다.

### CI build secret 권한

- 최신 Buildx가 compose build secret의 context 밖 파일 읽기(`/dev/null` 기본값)에 filesystem entitlement를 요구해 build가 첫 target 전에 중단됐습니다. 이 secret 기본값은 마지막 build 성공(#160) 이후 추가되어 verify 실패에 가려져 있었습니다.
- `docker compose config`로 확정된 최상위 `secrets.*.file` 경로만 `--allow=fs.read=<path>`로 허용하고, 서비스 수준 항목이나 entitlement 전체 해제(`BUILDX_BAKE_ENTITLEMENTS_FS=0`)는 사용하지 않습니다.
- pipeline contract가 허용 인자의 정확한 경로(공백 포함)와 서비스 수준 경로 비허용을 검증합니다.

## 2026-08-27

### GitLab workspace 의도 보존 통합 계획

- GitLab `development`의 DMS WS-021/022, command-local Git safe-directory, exact-SHA CI·rollback·디스크 복구 변경을 현재 SSOO 정본에 맞춰 수용하는 통합 결정을 확정했습니다.
- 현재 Admin/BMS/PMS/DMS/SNS `3000/3001/3002/3003/3004`, Node 22.13+/pnpm 11.13.1, Docker secret/cache/runtime role, BMS strict demo 계약은 불변식으로 두고 원격의 오래된 포트·toolchain 값은 현행화합니다.
- 정상 빈 문서 목록은 shell/sidebar empty state로, API 실패는 동일 shell의 visible retry로 처리하며 원격의 full-page blocking recovery는 도입하지 않습니다.
- merge commit 전 정적·서버·CI·전체 build·BMS strict gate와 desktop/mobile 실제 브라우저를 통과해야 하는 [의도 보존 통합 Ralph 계획](2026-08-27-gitlab-workspace-integration-ralph-plan.md)을 정본으로 추가했습니다.

## 2026-08-20

### 실제 데이터 기반 DMS 홈 워크 허브

- 사용자·문서 조합별 성공 열람 이력을 `dm_user_document_activity_m/_h`와 history trigger에 저장하고, 세션·기기와 무관한 `이어서 작업` 정본으로 사용합니다.
- 개인 설정의 `home.lastSeenAt`과 문서 콘텐츠 동기화 시각 `lastSyncedAt`으로 `마지막 방문 후 변경`을 계산하며 확인 시각은 단조 증가로 갱신합니다. 서버 재기동·파일 목록 reconcile이 generic `updatedAt`을 갱신해도 최근 변경으로 오인하지 않습니다.
- 홈 집계 API는 최근 문서·변경·승인/복구 처리함·관리자 readiness/publish/ingest 예외를 section별 `ready|empty|degraded`로 격리합니다. 일반 사용자는 운영 probe 자체를 실행하지 않습니다.
- 새 문서·통합 검색·현재 기기 책갈피 진입점을 보존하고, 기존 공용 버튼의 `whitespace-nowrap` 영향이 카드 설명을 붙이던 문제를 카드별 column/normal wrapping으로 제거했습니다.
- 홈 처리함은 control-plane 동기화를 유발하지 않는 read-only snapshot 조회를 사용하고, 동일 제목 문서는 실제 경로를 별도 줄로 표시해 구분합니다.
- dev Docker에서 관리자·일반 사용자·390px 모바일·부분 장애 복구를 실제 Firefox로 검증하고, `codex:preflight`, `codex:verify-sync`, `codex:dms-guard`, docs/DB/server 계약을 모두 통과했습니다.
- 설계·테스트·Ralph 수용 기준은 [홈 워크 허브 Ralph 계획](2026-08-20-home-work-hub-ralph-plan.md)에 기록합니다.

## 2026-08-19

### DMS 런타임 프로필 500 재발 경로 제거

- 공통 Compose가 운영 역할을 기본값으로 선택하던 경로를 제거하고 dev/local-test/prod overlay만 역할을 소유하도록 fail-closed했습니다. Docker local-test는 remote-empty와 PostgreSQL·문서 runtime 전용 named volume으로 상태 쌍을 격리했습니다.
- Git 초기화 결과 실패·예외와 최초 document control-plane 동기화 실패를 startup-fatal로 바꿔, 내부 초기화가 깨진 서버가 healthy로 보인 뒤 파일 목록에서 HTTP 500을 내는 경로를 차단했습니다.
- `/api/health/readiness`를 DB+DMS aggregate readiness로 승격하고 Compose healthcheck도 이 endpoint를 사용하도록 변경했습니다.
- 프로필 오염 네 경로를 의도적으로 주입해 모두 거부하는 정적 self-test와 startup/readiness 단위 회귀를 추가했습니다.
- 분석·수용 기준과 Ralph 증거는 [런타임 프로필 zero-recurrence Ralph 계획](2026-08-19-runtime-profile-zero-recurrence-ralph-plan.md)에 기록합니다.

### 로컬 Docker 사용자 인수 테스트 인계 기준 확정

- `local-test`를 Playwright/Ralph·실패주입·mutation 회귀 전용으로 한정하고, 기존 dev DB·문서로 실제 배포 후보를 확인하는 사용자 인수 테스트와 로컬 Docker 인계는 `dev` 프로필로 고정했습니다.
- local-test 검증 뒤 `pnpm docker:up`으로 dev를 복구하고 active profile, aggregate readiness, 기존 dev 파일 트리를 확인한 뒤 인계하도록 규칙과 가이드를 동기화했습니다.
- 역할과 다른 remote를 가진 기존 working tree의 origin을 제자리에서 변경하지 않고, 기존 tree를 보존한 채 역할별 별도 working tree를 `DMS_MARKDOWN_HOST_PATH`로 선택하도록 안전 절차를 명문화했습니다.
- HTTPS dev remote의 무인 parity/publish를 URL credential 대신 mode `0600` Docker secret과 origin-scoped Git credential helper로 연결했습니다.
- dev DB에서 실제 mount 없이 활성화돼 readiness를 막던 NAS provider를 비활성화해 local provider 기준으로 복구하고, 활성 provider는 실제 mount가 있을 때만 켜도록 문서화했습니다.
- Docker Desktop WSL integration 소켓 누락과 stale Docker data VHD 연결을 구분하고, `ubuntu.sock`/`WSL_E_USER_VHD_ALREADY_ATTACHED` 조건부 복구 절차를 배포 가이드에 추가했습니다.

## 2026-08-14

### Admin·DMS 운영 완결성 Ralph 보강

- Admin `/ai-operations` 직접 진입을 복구하고 사용자·조직·공통코드·사업연도·역할·인증·AI 운영 7개 route를 실제 브라우저 회귀로 고정했습니다.
- password-reset outbox에 SMTP worker, startup stale-claim 복구, 주기/수동 실행, 실패 상태·재시도, masked recipient readiness를 구현하고 Admin `/auth`에서 운영하도록 연결했습니다. production env/Compose는 SMTP 설정 누락과 비활성 worker를 fail-closed로 거부합니다.
- DMS 개인 `Storage` 설정을 추가하고 attachment/reference/image 업로드가 개인 선호를 실제 provider로 소비하며, 첨부별 Local/NAS override가 우선하도록 연결했습니다. 업로드 실패는 문서 저장에서 숨기지 않습니다.
- `/settings/{surface}/{sectionId}` 전체를 인증된 reload/bookmark 진입점으로 승격해 기존 SettingsPage와 system/personal 권한 계약을 그대로 재사용합니다. 설정 route에서 불필요한 file-tree 준비를 생략하고 page lifecycle 취소를 운영 오류로 오기록하지 않도록 했습니다.
- 격리 PostgreSQL+pgvector, Git/runtime path, Local/NAS, SMTP, Server, DMS, Admin에서 계정·세션·조직·권한·감사·메일·설정 영속성·NAS/Local upload routing을 mutation/원복하는 Playwright spec을 추가했습니다.
- 최종 `verify:dms-go-live`를 release artifact, production infrastructure, recovery, isolated operational mutation, deployed browser의 5개 fail-closed track으로 확장했습니다.

---

## 2026-08-13

### 프로덕션 Go-live 네 트랙 자동화

- production env verifier에 분리된 backup root, 고유 archive name, retention, explicit AI disposition과 40자 release SHA 검증을 추가했습니다.
- server/DMS/Admin image에 같은 release SHA를 bake하고 API health와 Next 보안 헤더에서 이를 확인할 수 있게 했습니다.
- 공개 endpoint verifier가 TLS 1.2+, 인증서 유효기간, HSTS/보안 헤더/secure cookie, API·DMS readiness 9개와 세 artifact SHA 일치를 검증하도록 고정했습니다.
- PostgreSQL custom dump와 Markdown Git/ingest/storage root를 mode `0600` archive로 만들고 격리 복원 후 canonical DB contract를 실행하는 backup/restore verifier와 production operations Compose service를 추가했습니다.
- 실제 PostgreSQL 16 복구 드릴에서 launch migration 7개, application trigger 81개, schema drift 0을 확인했으며 드릴이 발견한 BMS launch migration/trigger 정합성도 보정했습니다.
- dirty workspace publish를 차단하고 local HEAD, GitHub `main`, GitLab `development`, last-published SHA 완전 일치를 요구하는 release-state verifier를 추가했습니다.
- DMS readiness/ingest와 Admin AI disposition을 실제 browser에서 검사하고 console warning/error, page error, HTTP 5xx를 모두 실패 처리하는 Ralph spec을 추가했습니다.
- 위 네 트랙을 `verify:dms-go-live`로 통합하고 AI/RAG는 `exempted_external_provider`로만 명시적 예외 처리해 다른 실패를 가리지 못하도록 했습니다.

### Go/No-Go 문서 정본

- [프로덕션 Go-live Ralph 계획](2026-08-13-production-go-live-ralph-plan.md)에 운영값 동결, 실행 순서, 네 트랙 pass/fail, 브라우저·복구 증거, rollback 기준을 고정했습니다.
- 외부 secret·승인된 공개 HTTPS endpoint·동일 SHA 이미지가 없는 현재 상태는 실제 production `GO`가 아니라 “외부 입력 주입 즉시 최종 gate 실행 가능”으로 구분합니다.

## 2026-08-12

### 런칭 운영·설정·제어 기반 하드닝

- 시스템/개인 DMS 설정 갱신은 DB persistence가 초기화된 뒤 read/write가 실패하면 메모리 last-known-good 값을 유지하고 요청을 실패시키도록 변경했습니다. 깊은 partial DTO validation으로 unknown key와 숫자 범위를 거부합니다.
- Markdown root가 비어 있거나 활성 DB 문서의 대량 누락을 유발하는 suspicious binding이면 control-plane mutation 전에 중단하고, 다시 발견된 inactive 문서는 중복 생성하지 않고 reactivation합니다.
- `/api/health` liveness와 `/api/health/readiness` DB readiness를 분리하고, DMS settings readiness에 DB/settings persistence/Git parity/control-plane/path R/W 상태를 집계했습니다.
- DMS ingest queue를 atomic write와 corrupt-file fail-closed 계약으로 바꾸고 처리 동시성, 중단 작업 실패 복구 표시, confirm/retry/cancel, terminal history retention cleanup, metrics, 운영 UI를 추가했습니다.
- ingest 게시 완료 상태는 Markdown 저장만으로 확정하지 않고 Git commit, 현재 branch publish, 대상 경로 remote parity, control-plane 동기화가 모두 성공한 뒤 기록합니다. 결과에는 `docPath`, `commitHash`, `publishedBranch`를 보존하며 중간 실패는 재시도 가능한 `failed` 상태로 남깁니다. commit 이후 publish가 실패한 재시도는 경로의 기존 commit을 재사용합니다.
- Git 전체 변경 폐기는 Git 관리 대상 Markdown 경로로만 제한해 같은 document root에 있는 DOCX/PDF 등 binary runtime 자산을 보존합니다.
- Admin에 계정·세션 상태/강제 로그아웃/잠금 해제/비밀번호 재설정 요청, 실제 organization hierarchy CRUD와 안전한 비활성화, role permission grant 편집, 감사 이벤트, AI provider/source/queue/scheduler 운영 화면을 추가했습니다.
- 마지막 활성 admin, organization cycle/active relation, admin `system.override`, ingest corruption/concurrency/commit·publish·parity failure/retry/cleanup, binary-safe Git discard를 자동 회귀 테스트로 고정했습니다.
- 격리 PostgreSQL/Git/runtime path와 실제 Firefox 세션에서 설정 저장·재조회, 9개 readiness probe, ingest 정상 게시·Git 장애 후 재시도·취소, 계정 상태·세션 회수·조직 hierarchy·role grant·감사 이벤트·AI 운영 상태를 확인했습니다. Admin과 DMS의 최종 핵심 경로는 브라우저 console error/warning 0건으로 재검증했습니다.

## 2026-07-22

### SharePoint 저장소 지원 폐기

- DMS 목적과 운영 모델에 맞지 않는 SharePoint 연동을 폐기하고 provider 계약을 Local/NAS로 축소했습니다.
- 기본 저장소를 Local로 고정하고 NAS는 실제 mount/gateway 구성 전까지 비활성으로 두며, 서버 시작 시 선택된 기본 root의 생성·읽기·쓰기 가능 여부를 fail-closed로 검증합니다.
- system config의 SharePoint storage/M365 metadata와 개인 SharePoint 선호값을 제거·정규화하는 launch migration을 추가했습니다.
- 설정 UI, runtime path snapshot, Compose/env, 타입, BMS CI 참조 검증, API/접근 검증에서 SharePoint 지원 표면을 제거하고 폐기 provider 요청은 `400`으로 고정했습니다.
- 접근 검증 자산은 문서 삭제 API를 오용하지 않고 응답으로 받은 Local 상대 경로를 containment 검증한 뒤 정확한 파일만 삭제하도록 보강했습니다.

## 2026-07-16

### DMS 의존성 공급망 하드닝

- DMS의 DOMPurify, Mermaid, simple-git, Next.js를 advisory patched 버전으로 갱신하고 production dependency audit 경로를 전 등급 0으로 정리했습니다.
- 브라우저 DMS에서 실제 import하지 않던 `xlsx` 선언을 제거했습니다. spreadsheet text extraction은 서버 경계가 SheetJS 공식 CDN의 0.20.3 tarball을 사용합니다.
- Node.js 22.13+/Docker Node.js 22 LTS와 pnpm 11.13.1의 24시간 release-age strict gate, package/version 단위 install-script allowlist를 적용해 리뷰되지 않은 postinstall 실행을 실패 처리합니다.
- 변경 후 peer dependency issue 0, 서버 build, 44 suite/358 server test를 통과했습니다.

### Docker 프로덕션 구성 fail-closed 분리

- 로컬 `compose.yaml + compose.local.yaml`과 공개 배포 `compose.yaml + compose.production.yaml`을 분리해, localhost용 insecure-production auth bypass가 프로덕션 기본값으로 흘러가지 않도록 정리했습니다.
- `verify-production-compose-env.mjs`가 실제 값은 출력하지 않고 프로덕션 DB/auth 비밀값, HTTPS origin, secure cookie, 절대·서로 다른 DMS host path, `prod` Git role과 secure remote를 검증합니다.
- 프로덕션 overlay는 PostgreSQL host port를 제거하고 API/웹 포트를 loopback에만 bind하며, root `.env`와 DMS `.env.local`을 컨테이너에 주입하지 않습니다.
- 다섯 Next.js 이미지가 Admin/BMS/PMS/DMS/SNS 공개 URL을 모두 build/runtime 입력으로 받아 공개 환경의 교차 앱 링크가 localhost로 fallback하지 않도록 정렬했습니다.
- 7개 Docker build에서 TLS 인증서 검증을 유지해 dependency/Prisma engine 다운로드가 정상 CA 검증을 통과해야만 진행되도록 했습니다.
- 조직 TLS 프록시가 필요한 환경은 `SSOO_TLS_CA_CERT_FILE`의 승인 PEM root CA를 7개 build의 BuildKit secret으로 mount하고, runtime secret은 server/db-init에만 제공합니다. 모든 deps stage는 전체 workspace manifest를 먼저 고정한 뒤 filtered install하며 잠금형 pnpm store와 lockfile-keyed verification metadata cache를 공유합니다. 이 구조는 pnpm 11 pre-run dependency 상태와 최초 release-age·lockfile·install-script 검증을 유지하면서 검증된 동일 lockfile의 반복 registry 조회/tarball 다운로드만 줄이고, verifier는 각 build의 manifest/secret/cache 및 프로덕션 입력의 절대 경로·가독성·X.509 PEM 형식을 검사합니다.
- 기존 DB에 암호화된 Microsoft client secret이 있으면 `AUTH_CONFIG_ENCRYPTION_KEY`를 임의 교체하지 않고, 통제된 재입력/재암호화 절차를 먼저 수행해야 합니다.
- db-init trigger 완료 표는 `trg_*_h` 73개 부분 집합이 아니라 application schema의 non-internal trigger 전체를 표시합니다. 현재 trigger source contract 78개와 migration-managed BMS contract trigger를 합친 DB 총 79개가 모두 enabled인지 구분해 운영 총계 오해를 방지합니다.

### DMS 브라우저 WebSocket origin 정렬

- DMS Socket.IO client는 `NEXT_PUBLIC_WS_URL`이 명시되면 해당 origin을 우선하고, 없으면 absolute `NEXT_PUBLIC_API_URL`의 origin을 사용하도록 정리했습니다.
- 두 공개 URL이 모두 없거나 API URL이 same-origin 상대 경로이면 현재 브라우저 hostname의 `4000` 포트로 fallback하며, HTTPS 화면에서는 HTTPS origin을 사용합니다.
- DMS Docker build가 `DMS_NEXT_PUBLIC_API_URL`/`DMS_NEXT_PUBLIC_WS_URL`을 client bundle build argument로 전달하도록 compose와 Dockerfile을 정렬해, non-default API 포트에서도 HTTP와 WebSocket이 같은 서버를 가리키도록 했습니다.

## 2026-07-15

### DMS 파일 경로와 WebSocket 인증 하드닝

- 문서/첨부 저장소 경로 containment가 문자열 기반 `..` 검사에 그치지 않고 기존 ancestor의 실제 경로를 해석하도록 보강해, 저장소 root 내부 symlink를 통한 외부 파일 읽기/쓰기를 차단했습니다.
- DMS WebSocket handshake가 JWT 서명/만료만 확인하지 않고 HTTP 인증과 같은 active access-token session, 현재 사용자 상태, 조직 membership을 검증하도록 공용 auth service에 연결했습니다.
- WebSocket 연결 전에 현재 permission foundation의 `dms.document.read`를 다시 확인해, DMS 읽기 권한이 없는 인증 사용자는 문서 room과 tree event를 구독할 수 없도록 고정했습니다.
- symlink root 이탈과 revoked session/읽기 권한 없는 WebSocket 연결 거부를 서버 회귀 테스트로 추가했습니다.

## 2026-07-10

### 문서 목록 hydrate empty/error/retry 계약 보강

- 신규 사용자 또는 권한 내 문서 0건 사용자는 문서 목록 오류가 아니라 파일 트리 empty state 로 종료하도록 계약을 명시했습니다.
- 파일 트리 오류 상태에 `문서 목록 다시 불러오기` retry control 을 추가해 기존 사이드바 force sync 경로와 같은 `refreshFileTree({ forceSync: true })` 동선을 제공합니다.
- `check:document-hydration-contract` 검증을 추가하고 DMS guard에 연결해, 문서 목록 hydrate retry/empty 계약과 Behavior Impact Gate 문서화가 누락되면 실패하도록 했습니다.

### BMS 계약 결재선 정책 설정 UI

- DMS 설정에 `BMS 계약 결재선` management section을 추가해 `system.bmsContractApprovalRoute`의 route key/name, policy version, organization scope, required roles를 편집합니다.
- DMS BMS 계약 lifecycle 실행은 `DmsBmsContractApprovalRoutePolicy` 설정을 읽어 승인자 matrix, approval route evidence, 결재선 원장 sync evidence를 생성합니다.
- BMS은 이 결재선 정책을 직접 편집하지 않고 DMS governance evidence만 소비합니다.

### BMS 계약 산출 정책 설정 UI

- DMS 설정에 `BMS 계약 산출 정책` management section을 추가해 `system.bmsContractExportPolicy`의 policy key/version, organization scope, markdown record root, storage artifact root를 편집합니다.
- DMS BMS 계약 lifecycle 실행은 이 정책을 읽어 `export-policy.md`와 `dmsExecution.governance.exportPolicy`를 생성하고, markdown evidence와 DOCX/PDF artifact를 `root/organizationScope/contractCode` 경로 아래 산출합니다.
- BMS은 산출 policy를 직접 편집하지 않고 DMS가 생성한 evidence path와 governance snapshot만 소비합니다.

### BMS 견적 템플릿 검토 확정 UI

- DMS 템플릿 metadata에 `reviewConfirmation`을 추가하고, `POST /dms/templates/:id/review-confirmation`으로 검토 확정 상태/확정자/확정일/메모를 저장합니다.
- DMS 설정의 관리자 템플릿 목록은 `bms-quote-v1` 또는 `bms-quote-document` taskKey 템플릿에 검토 확정 badge와 액션을 표시합니다.
- Next proxy `/api/templates/:id/review-confirmation`과 DMS template API client를 통해 설정 화면이 서버 템플릿 metadata를 직접 갱신합니다.

### BMS 견적 markdown draft handoff + lifecycle artifact 실행

- DMS 기본 시스템 템플릿 registry에 `bms-quote-v1` 견적서 markdown 템플릿을 추가하고, BMS 견적 preview가 active template 이름/상태/source path를 evidence로 표시합니다.
- BMS 견적 preview가 준비된 경우 `POST /bms/opportunities/:id/quote-dms-document-draft`에서 DMS 파일 서비스에 markdown 초안을 저장하고 `bms.bms_quote_dms_handoff_m` snapshot으로 saved path를 남깁니다.
- DMS에 `POST /dms/bms-quote-lifecycle/executions` 실행 경계를 추가해 BMS 견적 handoff markdown 초안과 `bms-quote-v1` 활성 템플릿을 검증한 뒤 template-version snapshot, template-review record, DOCX, PDF artifact를 생성합니다.
- BMS `POST /bms/opportunities/:id/quote-dms-document-lifecycle-execution`은 DMS quote lifecycle 실행 결과를 active quote handoff lifecycle에 반영하고, `POST /bms/opportunities/:id/quote-dms-document-execution-evidence`는 외부 DMS 실행 결과의 template-review, DOCX, PDF evidence path도 같은 계약으로 수신합니다.
- 이 범위는 BMS이 DMS 문서 정본을 소유하지 않는 handoff/evidence 수신 경계이며, 견적 템플릿 검토 확정 상태는 DMS 설정의 `reviewConfirmation` metadata로 관리합니다.

### BMS 계약 governance evidence 표시

- BMS `/contracts` DMS 문서 패킷 패널이 DMS lifecycle 실행 결과의 `dmsExecution.governance`를 읽어 템플릿 버전, 템플릿 변경 원장, 첨부 확정 원장, 결재선 원장, 승인자 matrix를 표시하도록 반영했습니다.
- 이 표시는 BMS handoff evidence 소비 범위이며, 결재선 정책과 산출 정책 편집은 DMS 설정이 소유합니다.

## 2026-07-09

### BMS 계약 lifecycle artifact 실행 1차

- DMS에 `POST /dms/bms-contract-lifecycle/executions` 실행 경계를 추가해 BMS 계약 handoff markdown 초안과 `bms-contract-v1` 활성 템플릿을 검증한 뒤 템플릿 버전 snapshot, active 템플릿 재사용/변경 검토 기록, 템플릿 검토 기록, 첨부 확인 기록, 첨부 확정 원장, DOCX, PDF, 단일 승인 기록, 승인 route policy 기록, 결재선 원장 동기화 기록, 다자 승인 workflow record artifact를 생성합니다.
- BMS은 생성된 artifact URI와 evidence path만 handoff snapshot에 반영하며, DMS 파일/템플릿/승인 정본을 BMS 내부 소유로 복제하지 않습니다.
- 템플릿 변경 요청 원장은 `template-change-request-ledger.md`와 `dmsExecution.governance.templateChangeRequestLedger`로 남기며, active 템플릿 재사용으로 변경 요청이 필요 없으면 `closed-without-change` entry로 닫습니다.
- 첨부 확정 원장은 BMS handoff의 공급자 CI/청구계획 별첨 evidence를 `attachment-finalization-ledger.md`와 `dmsExecution.governance.attachmentFinalizationLedger`로 남기며, `attachment-confirmation` lifecycle step은 이 확정 원장을 evidence path로 수신합니다.
- approval route는 공용 `cm_user_m`/`cm_user_org_r`/`cm_organization_m`을 조회해 실행 승인자의 사용자/조직 snapshot, `directorySyncStatus`, `directorySource`, `directorySyncedAt`, `resolvedActors`를 evidence로 보존합니다.
- 결재선 원장 동기화 기록은 `approval-route-ledger.md`와 `dmsExecution.governance.approvalRouteLedger`로 남기며, 승인 route policy와 다자 승인 workflow artifact를 실행 시점의 원장 evidence로 묶습니다.
- 이번 범위는 export policy record, active 템플릿 버전, 템플릿 변경 검토 상태, 템플릿 변경 요청 원장, 첨부 확정 원장, DMS 소유 승인 route policy, 공용 사용자/조직 directory snapshot, 결재선 원장 동기화 기록, 다자 승인 matrix evidence까지이며, 결재선 정책과 산출 정책 편집은 DMS 설정이 소유합니다.

## 2026-07-08

### 최종 페이지 UI style boundary 확장

- `verify:ui-style-boundary` 범위를 DMS `globals.css`, `components/pages/**` 최종 페이지 내부까지 확장하고 raw `white`/`black` visual token도 차단했습니다.
- DMS 문서 페이지의 링크 하이라이트, 충돌 배너, CodeMirror editor theme hex/raw 색상을 플랫폼 semantic token과 CSS variable 기반으로 정리했습니다.
- 제어 가능한 editor/viewer surface는 raw hex나 Tailwind 색상 계열 대신 `--ssoo-*` token을 소비하도록 고정했습니다.

## 2026-07-07

### 전역 UI style boundary 적용

- DMS 설정 템플릿 section의 Input/NativeSelect/Textarea className에서 원자 컴포넌트 recipe 재정의 성격의 border/text/focus class를 제거하고 layout-only override만 남겼습니다.
- DMS page-frame adapter와 legacy activity section의 gray 직접 토큰을 semantic SSOO token으로 정리했습니다.
- 인쇄/export HTML의 폰트 하드코딩을 `--font-sans`/`--font-mono` 기반으로 바꿔 제어 가능한 renderer도 플랫폼 font token을 따르도록 했습니다.
- 앱 globals/Tailwind/domain reusable surface drift는 `verify:ui-style-boundary`에서 차단합니다.

## 2026-07-06

### 설정/운영/관리 surface 재분류

- Admin 앱의 DMS 관측 route와 navigation entry를 제거해 DMS 문서 도메인의 운영·진단/제어 화면이 DMS 앱에만 위치하도록 정리했습니다.
- DMS 설정 메뉴를 `문서 운영·진단`, `문서 시스템 설정`, `문서 관리`, `내 문서 환경 설정` surface로 재분류하고, tab path를 `/settings/{surface}/{sectionId}` 기준으로 현행화했습니다.
- runtime-only section(`문서 저장소 상태`, `첨부 저장소 상태`, `수집 큐 상태`, `템플릿 저장 위치`)은 저장 action 없이 상태만 표시하고, DB-backed 설정 section만 저장 action을 노출합니다.
- 외부 설정 링크 section과 visible workspace preference form을 제거하고, 개인 설정 화면은 identity/viewer/sidebar 중심으로 축소했습니다.
- Admin의 인증 정책/권한 관리성 화면은 공용 `SsooSettingsPage` 템플릿을 소비하도록 맞춰 settings page template 기준을 Admin에도 적용하기 시작했습니다.

### 설정 페이지 structured-only 정리

- 설정 페이지 본문을 `PageTemplate`의 settings grouped layout으로 재정렬해 좌측 색인 rail과 우측 설정 surface가 하나의 가운데 정렬 그룹으로 붙어서 배치되도록 조정했습니다.
- 좌측 색인 rail은 우측 설정 컨텐츠와 같은 border/radius surface를 사용하고, 텍스트/active 상태는 메인 sidebar 톤에 맞췄습니다.
- 공용 `SsooSettingsPage`/`SsooPageIndexRail` 기본 스타일을 미니멀 기준으로 조정해 `설정` 기본 제목, `항목` rail title, section 설명, `개요`, scope/status badge, field 보조 설명을 자동 노출하지 않도록 정리했습니다.
- DMS 설정 편집은 DB JSONB 설정값을 structured form으로만 주고받도록 고정하고, JSON/Diff 보기 전환 UI와 `defaultSettingsView`, `showDiffByDefault` 개인 설정 키를 제거했습니다.
- 기존 DB에 남아 있을 수 있는 legacy 설정 view-mode 키는 `20260706103000_remove_dms_settings_view_mode` migration으로 정리합니다.

## 2026-08-06

### 운영 문서 저장소 bind-mount 소유권 호환

- 운영 컨테이너와 bind-mounted 문서 저장소의 소유자가 다를 때 Git이 `dubious ownership`으로 저장소 명령을 차단해 전체 사용자의 문서 목록 API가 500으로 실패하던 경로를 수정했습니다.
- DMS가 해석한 정확한 문서 root만 각 Git 명령의 command-local `safe.directory`로 허용하고, container global config와 wildcard 신뢰 설정은 사용하지 않습니다.
- Git의 different-owner 테스트 모드에서 기존 client 실패와 새 scoped client 성공을 함께 검증하는 서버 회귀 테스트를 추가했습니다.

### CI Docker 저장공간 고갈 사전 복구

- image build가 containerd `no space left on device`로 중단되는 runner 누적 결함을 막기 위해 verify/build 직전에 unused BuildKit cache와 dangling image만 정리하고 Docker root 여유 공간을 fail-closed로 검사합니다. 1차 cache 보존 정리 후에도 임계값보다 부족하면 unused BuildKit cache를 전량 정리하고 재측정합니다.
- 실행 중 container, commit-tagged image, volume은 정리 대상에서 제외합니다. 실패한 build가 남긴 application `latest` 중 운영 container image와 다른 tag만 verify/build 양쪽에서 제거해 다음 파이프라인의 초기 공간을 복구합니다. Compose가 계산한 Bake 정의에서 각 target만 Buildx로 직접 선택해 7개 image를 순차 빌드하고 target 사이마다 cache 정리와 용량 검사를 반복합니다.
- deterministic pipeline contract에 cache/image prune 실행, 충분한 용량에서만 7개 서비스가 고정 순서로 빌드되는 계약, 중간 서비스 실패 시 즉시 중단, 부족한 용량에서 zero-build 차단을 추가했습니다.

## 2026-07-14

### DMS 신규 계정 빈 문서 트리 bootstrap 정상화

- 로그인 사용자의 `/api/files?force=1` 요청이 성공하면 결과가 빈 배열이어도 파일 트리 bootstrap을 정상 완료하고 메인 shell과 `표시할 문서가 없습니다.` 상태를 렌더하도록 정렬했습니다.
- 성공한 빈 결과를 오류 화면으로 바꾸던 main layout 조건과 force-sync empty 자동 재시도 루프를 제거했습니다. 자동 bootstrap과 사용자의 명시적 재시도 클릭은 각각 요청을 한 번만 실행합니다.
- 실제 ACL empty 계정의 첫 문서 생성, 오류 후 수동 복구, 실제 로그아웃/다른 계정 로그인, 사용자 scope 전환 중 이전 지연 응답 폐기를 WS-022 Playwright 회귀 시나리오로 고정했습니다.

## 2026-07-03

### DMS 파일 트리 missing row 재활성화

- DMS 부팅 hydration이 디스크에 실제 존재하는 기존 문서를 `missing` 상태로만 남겨 파일 트리가 빈 목록이 되는 흐름을 보정했습니다.
- 기존 DB row가 `syncStatusCode=missing`이어도 markdown 파일이 런타임 문서 repo에 있으면 `DocumentRecordService.ensureDocumentRecord()`로 `active/synced` projection을 다시 맞춥니다.
- 원격 Git parity 확인 실패 시 repo-wide deactivate는 계속 보류하지만, 로컬에 존재하는 문서의 read surface는 빈 목록으로 막히지 않도록 분리했습니다.
- 문서에는 정식화된 것으로 기록됐지만 산출물에서 누락된 `dms.dm_chat_session_m` migration을 추가해 DMS 채팅 기록 API의 테이블 누락 오류를 제거했습니다.

## 2026-06-22

### DMS AI 검색 잔여 화면 제거 / 전역 검색 전체 범위 고정

- DMS `/ai/search` 내부 탭과 호환 alias는 제거하고, DMS 검색 진입점은 공용 `/ssoo/search` 전체 앱 통합 검색 하나로 고정합니다.
- DMS에서 통합 검색을 열어도 기본 요청에는 `sourceApp`을 넣지 않으며, DMS 문서뿐 아니라 Admin/BMS/PMS/SNS provider 결과까지 함께 검색하는 전체 범위가 기본입니다.
- BMS provider는 BMS `OpportunityService`를 재사용해 영업기회 결과를 공용 검색 registry에 등록합니다.
- source filter chip을 선택한 경우에만 `sourceApp` query와 API 요청 filter를 적용합니다.
- DMS 전용 `components/pages/ai/SearchPage.tsx`와 전용 query parser를 제거하고, 기존 DMS AI 검색의 sidecar, 검색 기록, 인기 검색어, 내 자주 검색, AI 첨부 동작은 공용 `SsooAiSearchPage`/`SsooGlobalSearchPage` 경로에서 유지합니다. DMS 문서 결과 표현에 필요한 `excerpt`, `summarySource`, `totalSnippetCount`, `readRequest`는 공용 `CommonSearchResult` 계약에서 보존하도록 정리했습니다.

## 2026-06-19

### 내부 페이지 recipe legacy route 제거

- DMS 홈을 `DMS PageTemplate` adapter boundary를 통과하는 `contentPage`로 승격했습니다.
- stale `/settings`, `/access-requests/me` redirect는 `legacyException`이 아니라 `routeHandoffPage` adapter boundary를 통과하는 `contentPage`로 분류합니다.
- route registry public 계약에서 `legacyException` route kind를 제거해 신규 DMS 내부 페이지가 contentPage adapter boundary 밖으로 등록되지 않도록 잠갔습니다.

### 통합 검색 공용화 잔여물 정리

- DMS 로컬 `ai-search.store.ts` 검색 기록 persist 잔여물을 제거했습니다.
- DMS/SNS 전역 검색 페이지도 `@ssoo/web-auth`의 `useCommonGlobalSearchAdapter`를 소비하도록 정렬해 앱별 API 호출/query parsing/cross-app routing 중복을 제거했습니다.
- 서버 공용 `/api/search`는 앱별 provider registry만 조합하는 경계로 고정하고, DMS `SearchService` bridge는 DMS provider에, BMS opportunity 검색은 BMS provider에만 남겨 common service가 앱 데이터를 직접 조회하지 않도록 했습니다.
- `verify:ssoo-frame`이 DMS 검색 store 잔여물, common search service의 도메인 직접 의존, 앱별 전역 검색 adapter 중복 재유입을 검증하도록 보강했습니다.

### 헤더 통합 검색 중앙화 / RAG readiness 분리

- 5개 앱 header 검색은 `@ssoo/web-shell`의 `useSsooGlobalHeaderSearch`가 검색 상태, Enter submit, `/ssoo/search?q=` path, title, icon 생성을 소유하도록 정렬했습니다.
- DMS header는 검색 가능 여부와 통합 검색 탭 open adapter만 주입하며, 검색 input 조립과 query/path 생성은 앱 내부에서 재정의하지 않습니다.
- 전역 검색 페이지는 `@ssoo/web-auth`의 기본 API base URL과 cross-app URL resolver를 사용하고, 앱은 현재 앱/현재 탭 path/앱 내부 결과 열기 action만 주입합니다.
- 서버 공용 검색 응답은 `keyword`, `metadata`, `semantic`, `vector`, `ragContext` capability를 분리하고, `ragReady`는 실제 RAG context 조립 capability가 있을 때만 true가 되도록 보정했습니다.

## 2026-06-18

### AI 검색 공용 모듈 승격 / 전역 검색 contentPage 승격

- 기존 DMS AI 검색 화면의 page body, toolbar, results panel, search utility를 `@ssoo/web-shell`의 `SsooAiSearchPage` 계열 공용 모듈로 물리 승격했습니다.
- `/ssoo/search`는 더 이상 제거 대상 `legacyException`이 아니라, `SsooGlobalSearchPage` adapter가 같은 `SsooAiSearchPage`를 소비하는 `contentPage`로 분류합니다. 기존 DMS AI 검색 sidecar와 검색 기록 표면은 공용 검색 page 경로에서 유지합니다.
- 5개 앱은 검색 API 호출과 결과 열기 action만 주입하고, 결과 영역 상단의 `전체`/앱별 source filter chip, 결과 내 재검색 toolbar, blocked source summary, 기본 결과 card surface는 공용 recipe가 소유합니다.
- DMS 문서 결과는 기존 DMS `SearchResultCard` renderer를 계속 사용해 문서 권한/권한 요청 상태 표현을 유지합니다.

### Settings mode header 정리

- 설정 모드에서 앱 상단 header slot과 `SsooAppHeader` shell은 유지하되 내부 content를 비워 검색 입력, 사용자 메뉴, 설정 제목/보조문구가 노출되지 않도록 정리했습니다.
- 설정 sidebar brand 영역은 뒤로가기 버튼과 `설정` 단일 title만 표시하고, 설정 검색은 settings sidebar 검색 슬롯에서만 처리하도록 기준을 맞췄습니다.

### ContentArea typed route registry 적용

- `@ssoo/web-shell`에 `SsooRegisteredMdiContentArea`와 `defineSsooMdiPageRegistry` 기반 typed page route registry를 추가했습니다.
- `contentPage.render`는 임의 `ReactNode`가 아니라 branded `SsooMdiContentPageElement`를 반환하도록 강화했습니다. DMS 문서/설정/AI page는 `DMS PageTemplate` adapterName과 `createSsooContentPageAdapterElement()`를 통해 승인된 page template adapter boundary를 통과합니다.
- 5개 앱 ContentArea가 저수준 `SsooMdiTabbedContentArea`를 직접 소비하지 않고 registered registry 진입점을 소비하도록 전환했습니다.
- DMS ContentArea는 문서/설정/AI 대화/전역 검색/사용자 surface/DMS 홈과 stale handoff를 모두 승인된 adapter boundary를 통과하는 `contentPage`로 분류합니다.
- 공용 사용자 profile/settings surface는 `createSsooSharedSurfaceContentPageElement()`를 통해 page chrome/content template을 통과하며, 앱 ContentArea는 `shellPage` route kind를 사용하지 않습니다. shared-surface helper는 contentPage 기본 constrained 폭을 유지하고 `contentSurface="plain"`으로 page tone을 노출하며, 유저 표면 내부 root도 별도 `max-w-*`/`mx-auto` 폭을 만들지 않도록 보정했습니다.
- 전역 검색 페이지는 승격된 공통 `SsooAiSearchPage`를 `SsooGlobalSearchPage` adapter가 소비하는 `contentPage`로 정리했습니다.
- `verify:ssoo-frame`이 5개 앱의 registered content area 소비, DMS route 분류, 저수준 MDI mapper 직접 소비 회귀를 검증하도록 보강했습니다.

### Content page recipe 표현 계층 보정

- `SsooContentPageTemplate`의 `pageTone`이 Tailwind slash opacity utility가 아니라 `web-shell` 전역 CSS의 `ssoo-content-page-tone-*` class를 타도록 수정했습니다.
- loading/error/empty 같은 state surface에도 `ssoo-content-page-state-tone-*`를 적용해 문서/설정/AI 페이지의 상태 화면이 흰 카드로 톤을 덮지 않게 했습니다.
- 내부 페이지 재료인 page header, breadcrumb, page index rail, section shell, settings surface, page panel에서 `bg-ssoo-content-bg/30`, `text-ssoo-primary/70`류 CSS-variable opacity utility를 제거하고 CSS-backed class로 치환했습니다.
- `verify:ssoo-frame`이 내부 페이지 재료의 page tone/state CSS class와 slash opacity utility 재유입을 검증하도록 보강했습니다.

## 2026-06-17

### Content page recipe web-shell 승격

- `@ssoo/web-shell`에 `SsooContentPageTemplate`을 추가해 breadcrumb/header/main content/left sub-content/right sub-content/sidecar/bottom panel/state surface 조립과 폭, padding, border, overflow 책임을 공용 recipe로 승격했습니다.
- DMS `PageTemplate`은 DMS breadcrumb/header/icon/action adapter로 축소하고, 문서/AI 페이지는 기존 sidecar 구조를 유지한 채 `contentSurface="transparent"`를 통해 공용 recipe surface variant만 선택합니다.
- 설정 페이지의 항목 색인은 더 이상 상단 2차 navigation이 아니라 `leftSubContentSlot`에 주입되는 필수 sub-content rail로 정리했습니다.

### DMS header/sidebar 검색 공용화

- DMS header 검색을 기존 AI 검색 직접 진입이 아니라 5개 앱 공용 `/ssoo/search` 통합 검색 탭으로 연결했습니다.
- 플랫폼 통합 검색은 DMS 검색 화면 본체를 승격한 `@ssoo/web-shell`의 `SsooAiSearchPage`를 `SsooGlobalSearchPage` adapter가 소비하도록 연결했습니다. 공용 모듈은 입력/source filter chip/결과 내 재검색/blocked source summary/default card/renderer slot을 소유하고, DMS 문서 결과는 기존 DMS `SearchResultCard`를 renderer로 주입합니다.
- DMS workspace sidebar의 책갈피, 열린 탭, 파일 트리, publish 복구 목록은 `SsooSidebarSearchableTree`를 소비해 공용 “목록 내 검색..” 입력으로 같은 방식으로 필터링됩니다.
- 설정 sidebar의 검색 입력도 공용 placeholder/clear/rail 표면을 사용하되, 결과는 기존 `searchSettingEntries()` 기반 section/field 검색으로 유지합니다. 검색 결과 section과 설정 메뉴 tree section의 row/status/empty 표현은 `@ssoo/web-shell`의 `createSsooSettingsSidebarSections`가 렌더링하고, DMS는 registry/access/action만 주입합니다.

### DMS 문서 페이지 골든 이그잼플 / page recipe 승격 기준 정리

- SSOO content-area 내부 페이지 조립 표준을 공통 문서로 추가하고, DMS 문서 페이지를 첫 골든 이그잼플로 고정했습니다.
- DMS `PageTemplate`은 도메인 최종 페이지가 아니라 `@ssoo/web-shell` page recipe 승격 전 기준 구현으로 정의했습니다.
- DMS에 남는 책임은 문서 데이터/API/권한/action, breadcrumb path/icon adapter, header action adapter, document body/sidecar/custom slot이며, content surface, sidecar lane/toggle, page state surface는 web-shell recipe 책임으로 분리했습니다.
- DMS `golden-example`, `frontend-standards`, `layout-system` 문서를 새 경계에 맞춰 정리했습니다.

### DMS header 알림센터 공용 surface 정렬

- DMS header 알림 패널을 DMS source 전용 도메인 어댑터에서 5개 앱 공통 `useCommonNotificationCenter` + `SsooHeaderNotificationCenter` flow로 정렬했습니다.
- Header 패널은 source filter 없이 사용자의 전체 수신 알림을 보여주고, DMS 전용 문서 접근/soft-lock 갱신은 visible panel action이 아니라 SSE 콜백 부작용으로만 유지합니다.
- 공용 header 패널 상단의 `전체`/앱별 filter chip과 unread badge를 소비하도록 연결했습니다. DMS는 현재 앱 chip 우선순위만 힌트로 제공하고, chip 표면과 선택 상태는 `web-auth`/`web-shell`이 소유합니다.

## 2026-06-16

### DMS page-frame 하위 UI 조각 공용화

- DMS `PageTemplate`은 문서/설정/AI page 조립 템플릿으로 유지하고, 반복되는 하위 UI 조각만 `@ssoo/web-shell`로 승격했습니다.
- `SsooPageBreadcrumb`, `SsooPageHeader`, `SsooSectionedShell`, `SsooPanelFrame`, `SsooCollapsibleSection`, `SsooKeyValueSection`, `SsooTextSection`, `SsooChipListSection`, `SsooActivityListSection`를 추가했습니다.
- DMS 기존 `templates/page-frame` export는 호환 래퍼로 유지해 기존 호출부는 그대로 두면서, file path parsing과 DMS 아이콘/로딩 슬롯 주입만 DMS가 소유하도록 정리했습니다.
- 설정 페이지, 문서 페이지, Admin 운영성 page에서 공유할 대상은 전체 page template이 아니라 breadcrumb/header/section/panel 같은 하위 UI 조각이라는 공용화 경계를 문서와 `verify:ssoo-frame`에 고정했습니다.
- `SsooPageChromeStack`을 추가해 문서/설정 page의 breadcrumb/header 상단 리듬, 높이, padding, border를 같은 공용 계약으로 맞췄습니다. `SSOO_PAGE_CHROME_METRICS`/`SSOO_PAGE_CHROME_CLASSES`가 플랫폼 전역 기준이며, breadcrumb row는 24px, page header는 54px 기준으로 고정합니다.

### DMS storage open 다운로드 경로 안정화

- `GET /api/storage/open` 이 `raw`/`serve-attachment` 와 같은 `@ssoo/web-auth` session-backed binary proxy helper를 사용하도록 정렬했습니다.
- 배포 환경에서 브라우저 direct download가 Authorization 헤더 없이 진입해 서버 JSON/401 응답이 엑셀 파일처럼 저장되는 흐름을 차단했습니다.
- `download=1` 요청은 provider별 external `webUrl` 이 있어도 redirect 하지 않고 server가 직접 binary body와 `Content-Disposition` 을 반환합니다.
- `Content-Disposition` 은 ASCII fallback `filename` 과 UTF-8 `filename*` 를 함께 내려 한글 파일명 다운로드 호환성을 보강했습니다.

### DMS settings mode 상태 전이 안정화

- settings mode가 `activeTabId`와 분리된 별도 flag처럼 남아, 문서 생성/파일 열기/AI 검색 같은 workspace 기능을 실행한 뒤 다시 설정 화면으로 전환될 수 있는 상태 drift를 차단했습니다.
- `useSettingsPageNavigationStore`는 `useTabStore`의 active tab path를 구독합니다. active tab이 `/settings/{scope}/{sectionId}`이면 settings mode를 켜고 해당 scope/section을 동기화하며, active tab이 문서/홈/AI 등 non-settings path이면 즉시 settings mode를 해제합니다.
- AppLayout 렌더 이후 effect에만 의존하지 않고 tab store 변경 시점에 mode를 맞춰, workspace action 한 턴이 settings mode에 의해 무시되는 흐름을 줄였습니다.

### DMS settings/document pane 혼합 렌더 차단

- settings tab과 document tab이 keep-alive로 동시에 mount된 상태에서 비활성 document pane이 `flex` display class 때문에 계속 보이며 settings 본문과 document sidecar가 겹치던 문제를 공용 `SsooMdiContentPane`에서 수정했습니다.
- `SsooMdiContentPane`는 비활성 상태를 Tailwind `hidden` class에만 맡기지 않고 inline `display: none` guard로 보장합니다. 이후 frame 공용화에서 DMS의 pane layout class 주입도 제거해 content pane 형식은 `web-shell` 기본값을 그대로 따릅니다.
- `verify:ssoo-frame`에 공용 MDI pane 숨김 계약 검증을 추가해 같은 회귀가 다시 들어오지 않도록 했습니다.

### DMS 앱 본체 클라이언트 예외 복구

- DMS 로그인 후 앱 본체 hydrate 단계에서 React 최대 업데이트 깊이 오류가 발생해 화면이 `Application error` 로 교체되던 문제를 수정했습니다.
- `AppLayout`의 `useTabStore` selector가 매 렌더마다 새 object snapshot을 반환하지 않도록 `activeTabId`와 `activeTabPath`를 원시값 selector로 분리해 Zustand/React 구독 루프를 차단했습니다.
- Docker 재빌드 후 Playwright 로그인 재현에서 `PAGEERROR` 없이 DMS 홈 화면이 렌더링되는 것을 확인했습니다.

## 2026-06-12

### DMS 파일 업로드/바이너리 응답 보안 보강

- `extract-text`, `upload-attachment`, `upload-reference`, `upload-image` multipart endpoint에 Multer `fileSize` limit을 적용해 파일이 메모리 버퍼에 올라오기 전 업로드 상한을 먼저 적용합니다.
- 이미지 업로드는 SVG를 제외한 PNG/JPEG/GIF/WebP만 허용하고, MIME 선언과 확장자 및 magic byte signature가 일치하는지 확인합니다.
- `.html`, `.htm`, `.svg` 는 첨부파일로 저장할 수 있지만 `serve-attachment` 와 local `storage/open` binary fallback 에서 항상 `Content-Disposition: attachment` 로 내려 active content inline 실행 표면을 막습니다.
- `raw`, `serve-attachment`, `storage/open` binary 응답에 `X-Content-Type-Options: nosniff` 를 추가했습니다.

### DMS Markdown/링크 렌더링 보안 보강

- Markdown preview/print 경로가 `DOMPurify` sanitizer를 거친 HTML만 사용하도록 보강하고, `script`/`iframe`/`object`/`form` 등 실행·삽입성 태그를 제거합니다.
- Markdown 링크와 이미지 src는 http/https/mailto/blob 및 앱 내부 상대 경로만 허용하고, `javascript:`/`data:` 같은 브라우저 실행·inline payload 프로토콜은 제거합니다.
- Mermaid rendering은 `securityLevel: 'strict'` 로 전환해 diagram payload가 DOM/script 실행 표면으로 확장되지 않도록 조정했습니다.

### DMS 설정/제어/운영 settings mode 표준 재정렬

- 설정 진입을 workspace `/settings` 일반 탭이 아니라 `useSettingsPageNavigationStore.isActive` 기반 settings mode 전환으로 되돌렸습니다.
- DMS app frame은 같은 `SsooAppFrame`을 유지하고, settings mode에서도 `Sidebar` + `Header` + `TabBar` + `ContentArea` 4개 slot을 그대로 사용합니다.
- settings sidebar는 별도 shell sidebar가 아니라 기존 `Sidebar` adapter의 settings variant이며, `SsooSidebarSurface`에 `SETTING_SECTIONS` group/section 메뉴 트리와 `searchSettingEntries()` 검색 결과를 주입합니다.
- settings sidebar도 문서 sidebar와 같은 refresh action, section 접기/펼치기, group tree 접기/펼치기 동작을 유지하도록 보정했습니다.
- 설정 메뉴 클릭은 `openSection()`과 `/settings/{scope}/{sectionId}` 탭 열기를 함께 수행하고, 기존 `TabBar`는 settings mode에서 settings tab path만 표시합니다.
- settings mode가 켜졌는데 `activeTabId`가 문서 탭으로 남아 문서 `DocumentPanel`이 설정 화면에 표시되는 혼합 상태를 차단했습니다. `AppLayout`은 settings mode와 active settings tab을 첫 페인트 전에 동기화하고, `ContentArea`는 settings mode에서 문서 pane을 active로 렌더링하지 않습니다.
- `ContentArea`는 settings tab path를 `SettingsPage`로 라우팅하고, stale `/settings` 탭은 `LegacySettingsRedirect`가 settings tab으로 handoff합니다.
- `SettingsPage`는 `PageTemplate` breadcrumb/header를 유지하고, 현재 section 내부 색인은 `leftSubContentSlot` rail로 렌더링합니다. `SsooSettingsSurface`는 본문 surface 역할만 맡습니다.
- `verify:ssoo-frame` 는 DMS 설정 화면이 별도 settings shell/tabbar로 퇴행하지 않고 메인 frame 4슬롯 + settings tab path 구조를 유지하는지 검증하도록 갱신했습니다.

### DMS main sidebar 공용 양식 수렴

- DMS main sidebar 검색 clear 버튼은 `SsooSidebarSurface`의 공용 clear affordance 로 전환해 앱 코드가 버튼 위치/크기/hover class 를 직접 소유하지 않도록 정리했습니다.
- 책갈피, 현재 열린 페이지, 전체 파일, publish 복구 row 의 후행 action 버튼과 icon/status badge 는 `SsooSidebarTreeActionButton`, `SsooSidebarTreeNodeIcon`, `SsooSidebarTreeStatusBadge` 를 소비하도록 전환했습니다.
- 파일 트리의 loading/error/empty 상태와 publish 복구 안내문은 `SsooSidebarState`, `SsooSidebarEmptyState`, `SsooSidebarSectionNote` 로 통일해 section content state 양식을 web-shell 이 소유합니다.

### 포커스 복귀 재검증 중 DMS cache 안정화

- 공용 auth 재검증이 focus/visibility 복귀 시 background mode 로 동작하도록 전역 보정되면서 DMS main layout 이 인증 재확인만으로 full-screen loading 을 다시 표시하지 않습니다.
- DMS TanStack Query cache 는 access token 회전이 아니라 로그인 사용자 scope 변경에만 clear 되도록 좁혀, 같은 사용자의 session restore/token rotation 이 파일 목록과 화면 query cache 를 불필요하게 비우지 않도록 정리했습니다.
- `validate-user-scope-contract` 는 DMS query cache reset 기준을 token boundary 가 아니라 user scope boundary 로 검증합니다.

### DMS 홈 진입 파일 목록 부트스트랩 보강

- DMS 메인 레이아웃이 인증/권한 확인 후 파일 트리 강제 동기화가 끝나기 전에는 홈 화면을 렌더하지 않도록 조정해, 진입 직후 빈 파일 목록 화면이 먼저 열리는 흐름을 차단했습니다.
- `/api/files?force=1` → `/dms/files?force=1` 계약을 추가해 초기 진입과 수동 새로고침은 서버 control-plane sync cache 를 우회하고 현재 Git working tree/DB projection 기준으로 파일 목록을 확정합니다.
- 강제 동기화 결과가 일시적으로 빈 배열이면 짧게 재시도한 뒤에도 비어 있을 때만 명시적인 재시도 화면을 표시하도록 해, 사용자가 단순 빈 상태를 정상 목록처럼 보지 않게 했습니다.
- 목록에는 남아 있지만 실제 파일 read 가 404 로 실패하는 경우 서버가 control-plane 강제 동기화를 한 번 더 수행하고 재시도하며, 클라이언트도 파일 트리를 즉시 강제 새로고침하도록 보강했습니다.

## 2026-06-11

### DMS 설정 표기와 Docker 런타임 반영 마감

- 사용자 메뉴의 설정 진입점에서 앱명 반복 표기를 제거해 `설정` 단일 라벨로 정리했습니다. `DMS 설정`, `내 DMS 설정`, `DMS 시스템 설정`, `문서 설정` 문구는 설정 진입점과 설정 화면 closeout 범위에서 재도입하지 않습니다.
- Docker compose/runtime 기본 경로와 DMS 설정 seed/runtime fallback 을 `.runtime/documents`, `.runtime/document-ingest`, `.runtime/document-storage/local`, `/sites/documents/shared-documents`, `/mnt/nas/documents` 기준으로 맞췄습니다.
- 실행 중인 Docker Postgres 의 기존 `dms.dm_config_m` 시스템 설정도 같은 값으로 갱신해, 새 seed 뿐 아니라 현재 컨테이너 설정 조회에도 legacy `.runtime/dms/*`, `/sites/dms`, `/mnt/nas/dms` 값이 남지 않도록 반영했습니다.
- `server`/`dms` 이미지를 재빌드하고 컨테이너를 재생성해 Next standalone 산출물과 서버 runtime env/mount 까지 현재 변경을 반영했습니다.
- `@ssoo/web-auth` 빌드가 Docker 안에서 `process.env` 타입을 해석할 수 있도록 `@types/node` devDependency 를 명시했습니다.

### 설정 화면 공통 양식 적용

- `@ssoo/web-shell` 의 `SsooSettings*` primitives 를 도입해 설정 페이지 내부의 세부 메뉴, 본문 surface, 상태 banner, 저장 예정 요약, structured/json/diff 보기 모드 control 을 SSOO 공통 설정 화면 양식으로 전환했습니다.
- DMS 전용 설정 정의, JSON editor/diff, runtime path 관측, 문서 권한 관리, 관리자 템플릿 슬롯, 저장/검증 로직은 DMS 소유로 유지해 공통 visual form 과 도메인 동작 경계를 분리했습니다.
- 이후 PMS/BMS/SNS/Admin 설정 화면은 같은 `SsooSettings*` surface 를 소비하고, 각 앱의 schema/API/access/custom slot 만 adapter 로 얹는 기준을 공통 frame 문서와 맞췄습니다.
- 공통 설정 양식에 맞춰 설정 화면 노출 라벨의 앱명 반복을 제거하고 `시스템 설정`, `내 설정`, `관리자 템플릿`처럼 앱 독립적인 문구로 정리했습니다.

## 2026-06-10

### 설정 권한 경계 보정

- 설정 진입은 인증 사용자 공통 개인 설정 surface 로 열고, 시스템/운영/관리 섹션은 admin 계정으로만 열리도록 UI와 access snapshot 기준을 분리했습니다.
- `/api/dms/settings` 는 일반 사용자에게 `config.personal` 조회/저장을 허용하되, `config.system`, runtime snapshot, system update 는 admin-only 로 유지합니다.
- 비-admin 설정 shell 에서는 시스템 설정 scope, system menu row, system search result, 기본 설정 스코프의 system 선택지를 숨기도록 정리했습니다.
- `dms.settings.manage` seed baseline 을 admin 전용으로 정리하고, 예전 manager/user baseline grant 는 재시드 시 비활성화되도록 보정했습니다.
- Admin 앱의 DMS 관측 하위 경로(`/dms/*`)는 Admin 레이아웃의 admin gate 아래에서 직접 접근/새로고침 가능하도록 middleware 허용 경계를 넓혔습니다.

## 2026-06-09

### 설정/제어/운영 책임 경계 보강

- Admin은 SSOO 플랫폼/base 설정·제어·운영을 소유하고, 각 도메인 앱은 자기 도메인의 세부 시스템 설정·제어·운영을 소유한다는 corrected rule 을 문서화했습니다.
- 문서 도메인의 세부 시스템 설정·제어·운영은 DMS가 소유한다는 기준을 `docs/dms/explanation/architecture/settings-control-operations-boundary.md` 로 분리해, 문서 저장소/스토리지/수집/검색/색인/문서 AI 보조/추출/권한 요청/템플릿/런타임 운영 상태가 누락되지 않게 고정했습니다.
- Admin 안의 DMS 표면은 플랫폼 운영자를 위한 read-only 관측/inspector bridge 로만 취급하고, DMS 제어 owner 로 표시하지 않도록 화면 문구를 정렬했습니다.

### 설정 IA 1차 경계 정렬

- SSOO 설정/Admin/Auth/Profile/AI Control Plane 책임 경계를 `docs/common/explanation/architecture/settings-admin-control-plane.md` 로 고정했습니다.
- 설정 화면은 `운영 상태 / 시스템 설정 / 관리 업무 / 내 설정 / 외부 설정 링크` 그룹으로 재배치했습니다.
- Microsoft 365 / Teams / SSO / 글로벌 AI provider-model-persona-agent 설정은 DMS 소유 editable 설정이 아니라 공통 Admin/Auth/AI Control Plane 링크 표면으로 분리했습니다.

## 2026-06-05

### DMS 알림 웹 런타임 공통 소비 전환

- DMS 알림 목록, 미읽음 수, 읽음/미읽음, 모두 읽음, 문서 경로 기준 읽음 처리를 shared notification client 경로로 전환했습니다.
- DMS 알림 SSE hook 은 기존 알림 센터 query cache 갱신과 domain-event callback 계약을 유지하면서 shared SSE hook 을 소비하도록 정리했습니다.
- DMS 알림 패널과 문서 댓글/잠금 알림 동작은 도메인 경계를 유지하고, 공통화 범위는 브라우저 알림 client/SSE 소비 계층으로 제한했습니다.

### DMS 런칭 검증/DB/소켓 권한 경계 보강

- `verify:access-dms:raw` 가 Docker 기본 숨김 prefix(`verify-access/`) 아래 probe 문서를 파일 트리/검색 결과에서 찾아 실패하던 계약을 정리했습니다. 사용자 표면 제외 문서는 파일 트리와 검색에 없어야 정상으로 검증하고, 직접 파일/본문/메타데이터/첨부 권한 검증은 그대로 수행합니다.
- AI 채팅 기록 정본 테이블을 런타임 생성 테이블에서 DMS 정식 스키마의 `dm_chat_session_m` 마이그레이션 산출물로 승격했습니다. 기존 임시 테이블에 숫자 사용자 ID로 귀속된 세션은 마이그레이션에서 새 테이블로 이관합니다.
- DMS WebSocket 문서 방 구독 시 서버에서 문서 읽기 권한을 다시 검사하도록 보강했습니다. 인증된 사용자라도 읽을 수 없는 문서 경로에는 collaboration/file 이벤트 room 을 만들 수 없습니다.

### DMS 문서 권한 안내 표시 정렬

- 문서 권한 안내가 읽기 모드에서는 본문 바깥, 편집 모드에서는 편집 영역 안쪽에 표시되던 위치 차이를 정리해 두 모드 모두 문서 본문 상단 슬롯 안에서 같은 방식으로 보이도록 맞췄습니다.
- 사용자에게 노출되는 권한 문구는 사이드카 권한 칩과 중복되지 않도록 권한명 반복을 제거하고, 현재 가능한 본문 작업과 제한되는 작업만 같은 문장 체계로 설명하도록 조정했습니다.
- 권한 안내가 문서 본문 첫 문단처럼 보이지 않도록 작은 아이콘, 점선 경계, 낮은 대비 배경과 caption 계층 텍스트를 가진 보조 메타 안내 바로 시각적으로 분리했습니다.

### DMS 협업 WebSocket 인증 재연결 보강

- 새로고침 직후 앱 세션은 HTTP 세션 복구로 새 토큰을 받았지만, DMS WebSocket 이 이전 만료 토큰으로 먼저 연결을 시도해 `유효하지 않은 토큰`으로 거부된 뒤 문서 실시간 구독을 놓칠 수 있던 경로를 정리했습니다.
- 실시간 소켓은 인증/권한 부트스트랩이 완료된 뒤에만 열고, 현재 인증 스토어의 access token 을 소켓 lifecycle 의 기준으로 삼아 토큰 교체 시 재연결과 열린 문서 재구독이 일어나도록 보강했습니다.
- WebSocket 이 서버에서 인증 사유로 끊기거나 연결 오류를 받으면 세션 복구를 한 번만 요청하도록 중복 방지를 넣어, 서버 재시작/토큰 만료 뒤 첫 새로고침에서도 편집 상태 전파가 죽지 않게 했습니다.

### DMS 패널 스크롤 동작 보정

- 댓글 목록은 문서 최초 로드나 실시간 댓글 갱신 시 자동으로 하단 이동하지 않고, 현재 사용자가 댓글/답글을 작성한 직후에만 최신 댓글 위치로 이동하도록 조정했습니다.
- 접힌 패널 섹션을 사용자가 펼칠 때 내용이 패널 밖으로 길게 이어지면 섹션 제목이 패널 상단 기준점에 맞도록 자동 정렬해, 열린 섹션의 시작점을 놓치지 않게 했습니다.

## 2026-06-04

### DMS 문서 상태 표시 단순화

- 문서 상태 행의 `정상`/`주의`/`조치 필요` 요약 칩을 제거하고, 원격 반영·공동 작업·편집 잠금 아이콘만 표시하도록 정리했습니다.
- 원격 동기화 충돌, publish 실패, 경로 격리처럼 실제 조치가 필요한 상태는 별도 요약 칩 대신 원격 반영 아이콘 자체를 빨간 danger 톤으로 표시하도록 맞췄습니다.

### DMS 협업 잠금 첫 로드 구독 보강

- 새로고침 직후 에디터 스토어가 문서 경로를 로드하기 전에도 복원된 열린 탭의 문서 경로를 WebSocket 구독 대상으로 포함하도록 정리했습니다.
- 문서 화면의 직접 협업 구독 요청은 첫 렌더 순서 때문에 레이아웃 소켓 리스너보다 먼저 발생해도 유실되지 않도록 짧은 one-shot 재전송을 추가했습니다.
- 소켓의 문서 구독 diff 계산이 열린 문서 경로와 직접 구독 경로를 같은 집합으로 관리하도록 맞춰, 첫 새로고침 직후 편집 진입/종료 이벤트가 대기 중인 화면에 늦게 반영되는 경로를 줄였습니다.

### DMS 댓글/AI 대화 최신 위치 스크롤 보강

- 댓글 패널에서 댓글 작성 성공 시 새 댓글 위치로 자동 이동하도록 연결했습니다.
- 댓글 목록이 실시간 갱신될 때 사용자가 패널 하단 근처에 있으면 최신 댓글을 따라가고, 사용자가 위쪽을 보고 있으면 현재 위치를 유지한 채 `최신 댓글로 이동` 버튼을 표시하도록 정리했습니다.
- 전체 AI 대화 페이지와 플로팅 AI 패널의 강제 하단 이동 코드를 공용 자동 스크롤 훅으로 교체했습니다.
- AI 응답 스트리밍 중 사용자가 위로 스크롤하면 자동 추적을 멈추고, 최신 응답으로 돌아가는 플로팅 버튼을 제공하도록 맞췄습니다.
- AI 대화의 사용자 메시지 복사/재전송 버튼을 버블 아래로 이동하고, AI 텍스트 응답에도 같은 위치의 복사 버튼을 추가했습니다.
- AI 대화 말풍선 컨테이너 폭을 보정해 사용자가 직접 줄바꿈하지 않은 짧은 질문이 좁은 말풍선에서 단어 단위로 강제 줄바꿈되는 문제를 수정했습니다.
- 채팅 기록은 브라우저 로컬 저장소가 아니라 로그인 사용자 기준 `dms_chat_sessions` DB 기록을 정본으로 사용하도록 전환했습니다.
- AI 응답이 완료된 활성 대화는 자동으로 DB에 저장하고, 채팅 기록의 수동 DB 저장/해제 구름 아이콘은 제거했습니다.
- 인라인 AI 작성은 기존 CodeMirror 런타임에서 하단 근처일 때만 AI 삽입 내용을 따라가는 기준이 이미 적용되어 있음을 확인했습니다.

### DMS 댓글 보존과 답글 알림 보강

- 문서 메타데이터에만 남아 있던 기존 댓글이 첫 댓글 API 작성 시 새 댓글 1건으로 덮어써질 수 있는 경로를 차단했습니다.
- 댓글 목록 조회/작성/삭제/복원 전에 메타데이터 댓글을 댓글 relation 으로 먼저 보강해, 기존 댓글과 새 댓글이 함께 유지되도록 정리했습니다.
- 답글 작성 시 문서 소유자뿐 아니라 원 댓글 작성자도 알림을 받도록, 댓글 작성자 식별을 작성자 ID와 이메일 기준으로 보정했습니다.
- 답글에 다시 답글을 달 때 루트 댓글 작성자가 아니라 실제로 누른 댓글 작성자를 멘션 대상으로 표시하도록 정리했습니다.
- 댓글 변경 실시간 이벤트 수신 시 열린 문서 댓글 목록 재조회가 실패하면 경고를 남기고, 댓글 알림 이벤트도 같은 갱신 경로의 fallback 으로 사용하도록 보강했습니다.
- 댓글 작성 후 화면 갱신은 현재 탭의 최신 문서 메타데이터에 댓글 목록만 병합하도록 보강해, 오래된 화면 상태가 다른 메타데이터 필드를 되돌리지 않도록 했습니다.

### DMS 책갈피 문서 탭 중복 차단

- 책갈피에 등록된 문서를 열 때 기존 문서 탭이 있어도 책갈피 식별자로 별도 탭이 추가로 생기던 흐름을 문서 경로 기준으로 정규화했습니다.
- 책갈피 선택 강조도 책갈피 자체 식별자가 아니라 실제 활성 문서 경로를 기준으로 계산해, 파일 트리·열린 문서·책갈피가 같은 문서를 같은 탭으로 인식하도록 맞췄습니다.

### DMS 검증 문서 사용자 표면 격리

- 일반 운영/개발 런타임에서 `DMS_GIT_PUBLISH_IGNORED_PATH_PREFIXES` 경로의 검증 문서가 파일 트리와 검색 결과에 노출되지 않도록 사용자 표면 숨김 판정을 추가했습니다.
- `launch-smoke/` 등 검증 문서 경로에서 편집 잠금 해제 요청이 생성되어 실사용자에게 알림 또는 실시간 처리 다이얼로그가 전달되는 경로를 차단했습니다.
- 서버 부팅 시 숨김 prefix 를 참조하는 기존 DMS 알림을 archive 하도록 정리해, 삭제되었거나 사용자 표면에서 제외된 검증 문서 알림이 헤더에 계속 남지 않도록 보강했습니다.
- `local-test` 하네스에서는 같은 검증 prefix 를 숨기지 않아 기존 브라우저 스모크의 직접 문서 생성/협업 검증 흐름은 유지합니다.

## 2026-06-02

### DMS 잠금 세션 안정화

- 다른 사용자의 문서 저장 WebSocket 이벤트가 열린 탭 전체에 도착하더라도, 토스트는 현재 활성 문서에 대해서만 표시하도록 조정했습니다. 비활성으로 열려만 있는 문서는 수정 토스트를 띄우지 않습니다.
- 현재 활성 문서를 다른 사용자가 저장하면 편집/미저장 상태가 아닐 때 즉시 최신 본문을 다시 읽어 화면에 반영하도록 연결했습니다. 로컬 편집 중이거나 저장 중인 경우에는 본문을 덮어쓰지 않고 충돌 주의 토스트만 표시합니다.
- 비활성 열린 문서도 로컬 편집/미저장 상태가 없으면 조용히 최신 본문으로 다시 읽어, 사용자가 나중에 탭을 전환했을 때 오래된 본문을 보지 않도록 정리했습니다.
- 비소유 편집 권한자의 저장 흐름에서 본문 저장과 메타데이터 플러시를 분리했습니다. 쓰기 권한자는 문서 본문을 저장할 수 있지만, 소유자 전용 메타데이터 변경은 플러시하지 않고 보류 변경을 폐기한 뒤 최신 메타데이터를 다시 읽도록 정리했습니다.
- 저장 직전 본문 링크, 첨부 projection, 템플릿 참조 같은 메타데이터 projection 변경은 문서 소유자/관리 가능 권한이 있을 때만 생성하도록 제한했습니다.
- `2026-06-02-launch-collaboration-realtime-handoff.md` 를 추가해 런칭 직전 협업/권한/알림/저장 반영 기준선, 검증 결과, 재진입 절차, 남은 freeze 항목을 별도 핸드오프 문서로 고정했습니다.
- soft lock 활성 판정에서 사용자 WebSocket 접속 여부를 제거하고, 현재 편집 세션의 최근 lock renew 시간만 기준으로 삼도록 정리했습니다. 실제 편집 세션이 사라졌는데 같은 사용자가 앱에 접속 중이라는 이유로 `편집 중` 상태가 강력 새로고침 뒤에도 남는 유령 잠금 경로를 차단했습니다.
- 편집 중 presence 도 stale 상태이면 같은 사용자가 다른 화면에 접속 중이어도 제거되도록 조정해, 상태 아이콘이 실제 편집자가 없는 문서에 편집자를 표시하지 않게 했습니다.
- 문서 화면이 전역 에디터 스토어 경로 갱신만 기다리지 않고 현재 문서 경로를 WebSocket 구독 대상으로 직접 요청하도록 보강해, 편집 진입 이벤트가 구독 경합에 걸려 다른 편집 권한자 화면에 늦게 반영되는 경로를 줄였습니다.
- soft lock 양방향 브라우저 회귀의 차단 반영 기준을 2.5초 이내로 강화해, “결국 반영”이 아니라 “즉시 편집 버튼 차단 + 해제 요청 노출”을 검증하도록 조정했습니다.
- 편집 모드 진입 후 서버 soft lock 이 30초 TTL에 기대지 않도록, 편집 중인 문서 화면이 10초 주기로 전용 lock renew API 를 호출해 잠금 보유 상태를 갱신하게 했습니다.
- soft lock 소유 판정을 사용자 ID 단독이 아니라 사용자+협업 세션 기준으로 조정해, 같은 계정의 다른 탭/브라우저도 별도 편집 세션으로 차단합니다.
- 문서 저장과 메타데이터 변경 요청에 협업 세션 ID를 전달하고, 서버에서 현재 lock 세션만 저장을 통과시키는 fencing 을 추가했습니다.
- 편집 잠금 해제 요청이 만료된 뒤 보유자가 늦게 응답해도 기존 보유자 lock 을 유지하도록 서버 만료 응답 경로를 보정했습니다.
- 만료된 해제 요청은 화면 pending 상태에서는 제외하지만, 짧은 보존 구간 동안 서버가 응답을 `expired`로 처리할 수 있도록 정리해 정리 루틴이 먼저 실행되어도 보유자 잠금이 사라지지 않게 했습니다.
- 요청자 화면은 해제 요청 타이머가 만료되면 최신 협업 스냅샷을 다시 받아, 오래된 상태 때문에 편집 버튼이 열리는 경로를 줄였습니다.
- 보유자에게 미저장 변경사항이 있는 경우 첫 확인창부터 `저장 후 허용`으로 표시해, 일반 허용창과 저장 확인창이 연속으로 뜨지 않도록 단일화했습니다.
- 협업 서비스 단위 테스트에 같은 사용자 다른 세션 차단, 전용 lock renew, 현재 lock 세션 저장 fencing, stale lock/presence 만료, 만료 요청 정리 후 늦은 응답의 기존 보유자 lock 유지 회귀 케이스를 추가했습니다.

## 2026-06-01

### DMS 잠금 해제 요청 승인/저장 흐름 안정화

- 편집 잠금 보유자가 해제 요청을 거절한 뒤 지연 도착한 알림 focus 이벤트 때문에 같은 처리 다이얼로그가 다시 열릴 수 있던 문제를 막았습니다.
- 보유자가 해제 요청을 승인할 때 보유자 화면이 client-side Application error 로 전환될 수 있던 문제를 수정했습니다.
- 보유자에게 저장하지 않은 초안이 남아 있으면 승인 전에 `저장 후 허용` 확인 절차를 거치도록 하고, 저장이 성공한 경우에만 잠금을 요청자에게 넘기도록 정리했습니다.
- 요청자가 잠금 승인을 받은 뒤 편집 모드로 들어가기 전에 서버 최신 본문을 다시 읽도록 해, 보유자가 저장한 변경사항이 오래된 요청자 화면에서 덮어써지는 경로를 차단했습니다.
- 두 브라우저 세션 회귀 케이스로 거절 다이얼로그가 반복되지 않는지, 미저장 초안이 저장된 뒤 요청자 에디터에 반영되는지, 요청자의 후속 저장에도 보유자 변경사항이 보존되는지 검증했습니다.

### DMS 잠금 해제 요청 수신 화면 안정화

- 편집 잠금 보유자가 다른 편집 권한자의 `해제 요청`을 받는 순간 확인 다이얼로그가 반복 호출되며 화면이 client-side Application error 로 전환될 수 있던 문제를 수정했습니다.
- 문서 화면은 전역 확인 다이얼로그 액션만 구독하도록 좁혀, 확인창 열림/닫힘 상태 변화가 잠금 요청 처리 effect 를 다시 실행하지 않도록 정리했습니다.
- 두 브라우저 세션에서 한 사용자가 편집 중이고 다른 사용자가 해제 요청을 보내는 실제 화면 회귀 케이스를 추가해, 보유자 화면이 에러 페이지 대신 `편집 잠금 요청` 다이얼로그를 표시하는지 검증했습니다.

### DMS 검증 문서 publish 격리

- Docker 기본값에 `DMS_GIT_PUBLISH_IGNORED_PATH_PREFIXES` 를 추가해 `launch-smoke/`, `codex-lock-ui/`, `codex-lock-probe/`, `verify-access/` 아래 검증 문서는 DMS Git publish/실패 알림 대상에서 제외하도록 정리했습니다.
- Git stage 단계에서 요청 경로가 이미 사라졌고 Git이 추적한 적도 없는 markdown 파일이면 `pathspec` 오류로 실패 알림을 만들지 않고 커밋할 변경 없음으로 처리하도록 보강했습니다.
- publish 가 정상 clean 상태로 회복되면 기존 publish 실패 dedupe 알림을 archive 해, 이미 해결된 실패 알림이 헤더에 계속 남지 않도록 정리했습니다.
- 검증용 prefix 를 제외해도 파일 변경 WebSocket 이벤트는 계속 전파되므로, 로컬 브라우저 스모크의 파일 트리/문서 화면 갱신은 유지됩니다.

## 2026-05-29

### DMS 문서 Git 역할 분리

- DMS runtime 이 `DMS_INSTANCE_ENV=prod|dev|local-test` 역할 계약으로 문서 Git binding 을 결정하도록 정리했습니다.
- `prod` 는 기존 `LSWIKI_DOC.git`, `dev` 는 `git@10.125.31.72:LSITC_WEB/LSWIKI_DOC_DEV.git`, `local-test` 는 remote-empty isolated profile 로 고정했습니다.
- existing repo 의 실제 `origin` 이 역할이 기대하는 remote 와 다르면 자동 rewrite 대신 mutation 차단/관측 상태로 남기고, settings 는 Git binding 을 runtime-managed read-only surface 로 바꿨습니다.

### DMS 런칭 인계 문서 현행화

- 협업/권한/알림/댓글 closeout 상태를 `2026-05-29` 런칭 핸드오프 문서로 분리해, 다음 작업자가 최종 브라우저 스모크와 운영 freeze 를 바로 이어갈 수 있도록 정리했습니다.
- 루트 핸드오프, DMS README, 로드맵, 백로그, API 가이드를 같은 기준으로 맞추고 GitLab 원격은 `development` 브랜치 기준으로 fetch/merge 후 push 해야 한다는 운영 절차를 재확인했습니다.

### DMS 협업 락 실시간 흐름 보강

- 문서 협업 상태 유지를 5초 REST heartbeat 반복 호출에서 WebSocket 문서 방 이벤트 기반 갱신으로 전환해, 편집 진입/이탈과 soft lock 변경이 열린 문서 사이드카에 즉시 반영되도록 정리했습니다.
- 편집 버튼 진입 시 서버에서 soft lock 획득을 먼저 확인하고, 다른 사용자가 편집 중이면 편집 화면으로 넘어가지 않도록 차단했습니다.
- 기존 잠금 가져오기 동작은 즉시 탈취가 아니라 현재 편집자에게 요청을 보내고, 편집자가 허용한 경우에만 soft lock 을 요청자에게 이전하도록 변경했습니다.
- 편집 잠금 해제 요청과 승인/거절 결과는 DB 알림으로도 남겨, 사용자가 해당 문서를 보고 있지 않아도 헤더 알림에서 사후 확인하고 문서로 이동해 처리할 수 있도록 보강했습니다.
- 편집 잠금 해제 요청은 서버에서 같은 문서·요청자·보유자 기준의 미처리 요청을 재사용하도록 막아 중복 요청 생성을 방지하고, 문서를 다시 열거나 새로고침해도 요청자에게 `요청 중` 상태와 보유자에게 처리 다이얼로그가 복원되도록 미처리 요청 조회 경로를 추가했습니다.
- 편집 잠금 해제 요청이 거절된 경우에도 요청자 화면의 `요청 중` 상태가 즉시 해제되도록, WebSocket 응답 이벤트를 놓쳐도 문서 협업 변경 이벤트와 DB 알림 SSE를 fallback 경로로 사용하도록 보강했습니다.
- 다른 사용자가 편집 중인 문서는 헤더의 편집 버튼 자리에 `해제 요청` 버튼을 표시하고, 사이드카 상태 섹션의 중복 잠금 요청 버튼은 제거했습니다.
- 상태 섹션은 원격 동기화 상태 아이콘을 항상 표시하고, 공동 열람/편집·활성 잠금처럼 현재 의미 있는 협업 상태 아이콘만 추가로 표시하도록 정리했습니다.
- DMS WebSocket 이 최초 연결되는 순간의 문서 경로가 stale closure 로 남아 문서 방 구독이 누락될 수 있던 race 를 제거해, 편집 진입 시 soft lock 상태가 다른 열람 화면에 안정적으로 반영되도록 보정했습니다.
- 반복 heartbeat 제거로 30초 TTL 과 충돌하던 presence/soft lock 만료 기준은 WebSocket 연결 상태를 함께 확인하도록 보정해, 연결 중인 편집자의 잠금이 임의 만료되지 않도록 했습니다.
- 레이아웃과 헤더 알림이 동시에 `useNotificationEventStream` 을 사용해도 DMS 알림 SSE 연결은 앱 탭당 하나만 열리도록 내부 스트림을 싱글톤 구독 구조로 정리했습니다.

### DMS DB 기반 댓글 기능 분리

- 문서 댓글을 더 이상 문서 메타데이터 배열 교체로 저장하지 않고, `dms.dm_document_comment_m` relation 을 직접 쓰는 전용 `/dms/comments` API로 분리했습니다.
- 댓글 조회/작성/답글은 문서 읽기 권한을 기준으로 허용하고, 삭제/복원은 댓글 작성자 본인 또는 문서 관리자만 수행하도록 서버 ACL 검증을 추가했습니다.
- 댓글 작성자 표시는 현재 로그인 사용자 프로필 기준으로 저장되도록 정리해, 댓글이 문서 작성자나 `Unknown`으로 잘못 귀속되는 문제를 제거했습니다.
- 댓글 작성 시 문서 소유자에게 DMS 알림을 발송하고, 답글은 문서 소유자와 원 댓글 작성자에게 중복 없이 알림을 보내도록 연결했습니다.
- 댓글 변경은 공용 알림 SSE의 `dms.document-comment.changed` 도메인 이벤트로 전파하고, 열린 문서 탭은 본문/편집 상태를 흔들지 않고 댓글 목록만 다시 조회해 갱신하도록 연결했습니다.
- 이미 대상 문서를 열고 있는 사용자는 댓글 변경 SSE를 받으면 해당 문서 경로의 알림을 읽음 처리해 헤더 뱃지와 알림 패널이 실제 확인 상태와 맞도록 정리했습니다.
- 실시간 댓글은 문서 저장 diff 대상에서 제외해 사이드카의 신규/변경 붉은 하이라이트를 표시하지 않도록 정리하고, 댓글 삭제는 공용 확인 다이얼로그에서 확인한 뒤에만 수행되도록 보강했습니다.
- 댓글 삭제 시 삭제자 정보를 relation 에 기록하고, 복원은 해당 댓글을 삭제한 사용자만 수행하도록 제한했습니다. 삭제된 댓글은 기본 tombstone 으로 표시하고, 문서 소유자/관리자는 토글을 열어 기존 댓글과 같은 행 포맷으로 원문·작성자·삭제시각·삭제자를 확인할 수 있지만 다른 사용자의 삭제를 임의 복원하지 않습니다.
- 기존 metadata projection sync 는 댓글 relation 이 이미 존재하는 문서의 댓글 row 를 삭제/재생성하지 않도록 변경해, 다른 메타데이터 저장이 런타임 댓글을 덮어쓰는 위험을 막았습니다.
- `scripts/verify-access-dms.mjs` 에 댓글 전용 API 작성/삭제/복원 및 댓글 작성 알림 회귀 검증을 추가했습니다.

### DMS AI 요약 새 문서 첨부/링크 라우팅 복구

- 새 문서 런처의 AI 요약 흐름에서 선택한 원본 파일의 File 객체와 추출 이미지를 유지해, AI 작성 요청에는 텍스트와 이미지 컨텍스트를 모두 전달하도록 정리했습니다.
- AI 요약에 사용한 파일을 생성 문서의 `sourceFiles`와 저장 대기 첨부로 즉시 동기화해, 문서 저장 시 참조 첨부로 함께 업로드되도록 복구했습니다.
- 문서 본문/사이드카/에디터 링크 열기에서 도메인형 외부 URL(`www.example.com`, `example.com/path`)을 내부 문서 경로로 오판하지 않고 브라우저 새 탭으로 열도록 링크 판별 공통 유틸리티를 보강했습니다.

### DMS 팝업 배경 dim 공용화

- 차단형 팝업의 바깥 화면 dim 톤을 DMS 공용 `PopupBackdrop` 기준으로 분리해 한 곳에서 관리하도록 정리했습니다.
- 일반 다이얼로그와 확인 다이얼로그의 오버레이 톤을 알림 패널과 같은 기준으로 맞추고, AI 플로팅 챗 패널에도 같은 배경 dim 레이어를 적용했습니다.
- 토스트, 드롭다운, 툴팁처럼 사용 흐름을 막지 않는 보조 UI는 dim 적용 대상에서 제외하고, 이미지 전체보기는 콘텐츠 집중을 위해 기존의 더 어두운 배경을 유지했습니다.

### DMS 알림 패널 읽음 상태 제어

- 알림 패널의 새 알림 카드에서 개별 알림을 바로 읽음 처리할 수 있도록 아이콘 액션을 추가했습니다.
- 새 알림 섹션 헤더에 `모두 읽음` 액션을 추가해 현재 미읽음 DMS 알림을 한 번에 읽음 처리할 수 있도록 연결했습니다.
- 읽은 알림 카드에는 `안 읽음으로 표시` 아이콘 액션을 추가하고, 서버 읽음 상태와 SSE 갱신 이벤트까지 함께 반영되도록 정리했습니다.
- 알림 패널이 열린 동안 바깥 화면을 반투명하게 어둡게 처리해 패널 내부 목록의 가독성과 집중도를 높였습니다.

## 2026-05-28

### DMS 문서 대상 알림 자동 읽음 처리

- 권한 요청/승인/회수처럼 특정 문서를 대상으로 하는 DMS 알림은 사용자가 해당 문서를 직접 열거나 이미 열린 문서에서 실시간 갱신을 받은 경우 서버에서 읽음 처리되도록 연결했습니다.
- 자동 읽음 처리는 알림의 문서 참조 경로를 기준으로 수행하고, 기존 알림 읽음 SSE 이벤트를 그대로 사용해 헤더 뱃지와 알림 패널이 다른 읽음 처리와 같은 방식으로 갱신되도록 정리했습니다.

### DMS 쓰기 권한 요청 흐름 사이드카 통합

- 문서 권한을 부여받은 열람자도 사이드카 `권한` 섹션에서 자신에게 부여된 읽기 또는 읽기/쓰기 권한 상태를 확인할 수 있도록 확장했습니다.
- 읽기 권한만 있는 사용자는 같은 섹션의 `쓰기 권한 요청` 버튼으로 쓰기 권한을 요청할 수 있으며, 대기/승인/거절 상태가 섹션에 함께 표시되도록 연결했습니다.
- 일반 사용자에게 보이는 권한 행은 `읽기`와 `쓰기` 능력 칩 조합으로 표시하고, 요청 버튼은 텍스트 버튼으로 정리해 권한 상태와 다음 액션을 더 분명하게 구분했습니다.
- 문서 소유자에게 보이는 권한자 목록도 같은 읽기/쓰기 칩 표현으로 맞추고, 권한 행 아래 로그인 아이디 보조 문구는 표시하지 않도록 정리했습니다.
- 소유자가 읽기/쓰기 권한을 토글하면 관리 문서 캐시를 먼저 갱신해 사이드카 표시가 즉시 바뀌고, 서버 응답 후 정식 재조회로 확정되도록 보정했습니다.
- 문서 소유자는 기존 권한 섹션에서 쓰기 권한 요청을 읽기 권한 요청과 같은 방식으로 승인/거절할 수 있고, 승인 시 동일 사용자의 기존 읽기 grant 는 회수되어 수정 grant 하나만 활성 상태로 남도록 서버 승인 트랜잭션을 정리했습니다.
- 권한 요청 생성/거절과 grant 역할 변경 이벤트를 실시간 갱신 경로에 포함해 소유자와 요청자 양쪽의 사이드카, 알림, 문서 재조회 흐름이 함께 갱신되도록 맞췄습니다.
- 권한/공개 범위 변경처럼 서버 상태를 내려주는 일반 반영 이벤트는 WebSocket 이벤트에서 분리해 SSE 도메인 이벤트로 전파하고, WebSocket은 문서 구독과 파일/publish 상태처럼 양방향성이 필요한 흐름에 남기도록 정리했습니다.
- 일반 열람자 사이드카 표시 조건을 grant 목록 존재 여부가 아니라 문서 로드 시 계산된 실제 내 문서 역할 기준으로 보정해, DB projection grant 목록이 즉시 포함되지 않아도 `권한` 섹션이 보이도록 수정했습니다.

### DMS 다이얼로그 메시지 색상과 권한 역할 변경 복구

- DMS 공통 다이얼로그 설명 텍스트가 회색 계열로 표시되던 기본 스타일을 검정색으로 정리했습니다.
- 권한 요청 다이얼로그에서 설명 텍스트 색상을 별도로 덮어쓰던 스타일을 제거해 공통 다이얼로그 기준을 따르도록 맞췄습니다.
- 문서 권한 섹션의 읽기/쓰기 권한 변경 요청이 JSON `Content-Type` 없이 서버로 전달되던 문제를 수정해, 연필 버튼의 역할 변경 API가 서버 DTO로 정상 전달되도록 복구했습니다.

### DMS 문서 권한 제거 확인 절차

- 문서 사이드카 권한 섹션에서 권한 삭제 아이콘을 눌렀을 때 즉시 권한을 회수하지 않고, 전역 확인 다이얼로그로 제거 의사를 먼저 확인하도록 변경했습니다.
- 확인 다이얼로그에서 `제거`를 선택한 경우에만 권한 회수 API가 호출되도록 정리해, 실수로 권한이 삭제되는 위험을 줄였습니다.

### DMS 문서 권한 요청 사이드카 실시간 반영

- 문서 소유자가 문서를 열어둔 상태에서 새 권한 요청 알림을 받으면, 현재 문서의 권한 섹션이 권한 요청 목록을 즉시 다시 조회하도록 연결했습니다.
- 요청 생성/취소 알림은 사이드카 갱신에는 사용하되, 본문 탭 재로드 대상에서는 제외해 문서 내용 화면이 불필요하게 흔들리지 않도록 분리했습니다.

### DMS 문서 권한 변경 실시간 재검증

- 권한 승인/직접 부여 알림을 받은 사용자가 같은 문서의 잠긴 탭을 열어둔 경우, 해당 탭을 자동 재조회해 서버 권한 판정 후 본문으로 전환하도록 정리했습니다.
- 권한 회수 알림을 받은 사용자가 해당 문서를 열람 또는 편집 중이면, 같은 탭을 자동 재조회해 서버가 차단한 경우 잠긴 문서 화면으로 즉시 전환하도록 정리했습니다.
- 알림 이벤트는 화면 갱신 트리거로만 사용하고, 실제 열람 가능 여부는 문서 재조회 시 서버 ACL 판정으로 결정하도록 유지했습니다.

### DMS 문서 권한 섹션 카운트 의미 분리

- 문서 권한 섹션의 빨간 숫자 배지는 처리 대기 중인 권한 요청 수만 표시하도록 정리했습니다.
- 현재 문서에 부여된 권한자 수는 다른 사이드카 섹션과 같은 회색 괄호 숫자로 표시해, 요청 알림성과 단순 목록 수를 구분했습니다.

## 2026-05-27

### DMS 문서 사이드카 권한 관리 섹션 추가

- 문서 소유자가 현재 문서 사이드카에서 대기 중인 권한 요청을 바로 승인/거절할 수 있는 `권한` 섹션을 추가했습니다.
- 승인된 사용자 grant 목록을 같은 섹션에 표시하고, 열람/수정 권한 변경과 권한 삭제를 문서 단위로 처리할 수 있도록 연결했습니다.
- 권한 섹션의 행 구성은 사이드카 공통 `ActivityListSection`과 `ActivityItem`/`ActivityAction` 타입을 사용하도록 정리했습니다.
- 권한 섹션 숫자 배지는 헤더 알림 숫자 배지와 같은 색상, 크기, `99+` 표기 규칙을 따르도록 맞췄습니다.
- grant 역할 변경은 삭제 후 재부여 조합이 아니라 서버의 원자적 역할 변경 API로 처리해 중간 실패 시 권한 상태가 어긋날 위험을 줄였습니다.

### DMS 문서 공개 범위 정보 섹션 통합

- 문서 패널의 `공개 범위`를 별도 상위 섹션에서 `정보` 섹션 하위 항목으로 이동했습니다.
- 문서 소유자의 공개 범위 변경 컨트롤은 기존과 같이 유지하되, 패널 섹션 구조가 문서 메타정보 중심으로 더 단순하게 보이도록 정리했습니다.

### DMS 문서 패널 섹션 헤더 정렬

- 문서 패널 섹션 헤더의 아이콘 슬롯 크기와 마진을 공통 컴포넌트에서 정규화해 섹션별 타이틀 시작점이 흔들리지 않도록 정리했습니다.
- 별도 구현되어 있던 상태 섹션 헤더도 다른 섹션과 같은 패딩과 타이틀 폰트 토큰을 사용하도록 맞췄습니다.

### GitLab 병행 개발 동기화 프로세스 정리

- GitLab issue branch가 `development`에 병합되는 운영 흐름을 기준으로, 작업 시작 전과 push 직전에 `pnpm run codex:workspace-sync-from-gitlab`를 실행하는 절차를 표준화했습니다.
- `workspace-sync-from-gitlab`가 dirty worktree 위에서 원격 branch merge를 시도하지 않도록 차단해, 로컬 미커밋 변경과 원격 issue 수정분이 섞이는 위험을 줄였습니다.
- sync 후 merge commit 또는 충돌 해결이 발생하면 preflight, DMS guard, push guard를 다시 실행한 뒤 `codex:workspace-publish`로 GitHub/GitLab을 동시에 반영하도록 문서화했습니다.

### DMS 문서 편집 진입 복구

- 소유자/편집 권한자가 문서 헤더의 `편집` 버튼을 눌러도 같은 문서가 즉시 재로드되며 뷰어 모드로 되돌아가던 문제를 수정했습니다.
- 문서 로드 effect가 이미 로드된 동일 경로·동일 reload 상태에서는 재실행되지 않도록 가드를 추가해, 편집 진입 상태 변경이 문서 재로드로 오인되지 않게 했습니다.

### DMS 문서 사이드카 상태 표시 정리

- 문서 사이드카의 협업/publish 상태 영역을 디버그성 텍스트 블록에서 아이콘 중심의 `문서 상태` 요약으로 정리했습니다.
- 정상 상태 배지는 생략하고 주의/조치 필요만 짧게 노출하며, 원격 반영 오류·잠금·공동 편집·격리 세부 정보는 아이콘의 기본 title 힌트와 아이콘 버튼으로 확인/조치하도록 변경했습니다.
- DMS 내 기존 공용 Tooltip 사용처를 검토해 짧은 아이콘 힌트는 기본 title 속성으로 통일하고, 더 이상 사용하지 않는 DMS Tooltip 컴포넌트는 제거했습니다.

### DMS 헤더 알림 패널 카운트 정합성 정리

- 알림 배지는 전체 미읽음 수를 유지하고, 알림 패널의 새 알림/읽은 알림 섹션에는 각 섹션의 전체 개수를 함께 표시하도록 정리했습니다.
- 읽은 알림은 전체 최신 목록에서 클라이언트가 분리하지 않고, 공통 알림 API의 읽은 알림 전용 필터로 별도 조회해 미읽음이 많아도 패널 하단에 안정적으로 표시되도록 변경했습니다.
- 패널은 섹션별 초기 목록 이후 남은 항목 수를 `더 보기`로 노출해 배지 수와 실제 표시 범위가 어긋나 보이지 않도록 했습니다.

### DMS 검증용 알림 정리

- DMS access verification 이 생성한 임시 문서와 템플릿 알림이 일반 사용자 알림 패널에 남지 않도록 검증 스크립트 종료 시 관련 DMS 알림을 자동 보관 처리하도록 정리했습니다.
- 로컬 개발 DB에 남아 있던 `verify-access`, `verify-sse`, `verify-template` 계열 stale 알림을 보관 처리해 존재하지 않는 문서로 이동하는 알림을 제거했습니다.

### DMS 프로필 메뉴 정리

- 프로필 메뉴의 `권한 요청/승인` 바로가기를 제거했습니다. 권한 요청/승인 화면은 설정 화면 내부 섹션과 알림 액션에서만 진입하도록 정리했습니다.

### DMS 런칭 준비: 검색/권한 게이트 closeout

- unreadable 검색 결과는 원문 excerpt/snippets/totalSnippetCount를 서버 응답에서 제거하고, AI 요약과 권한 요청 상태만 유지하도록 고정했습니다.
- Search/Ask 응답에 권한 때문에 제외된 소스 수와 제외 사유 요약을 추가하고, 검색 화면과 어시스턴트 대화 스트리밍 UI에서 같은 요약을 표시하도록 정렬했습니다.
- DMS access live gate에 요청 생성 → 승인 → grant 반영 → grant 회수 → 거절 → 소유권 이전/복귀 회귀 검증을 추가했습니다.
- DB 기반 검색 기록 원천 테이블의 정식 Prisma migration 산출물을 추가해 런타임 fallback 생성에만 의존하지 않도록 했습니다.
- 검증: 공용 타입 빌드, 서버 빌드, DMS 웹 빌드, 검색 helper focused test, DMS guard, Codex preflight, access live gate, Docker 재빌드/health 확인을 통과했습니다.

## 2026-05-20

### DMS 런칭 준비: AI 검색·검색 기록·잠긴 문서 미리보기 closeout

- 검색 결과 AI 요약은 원문 열람 권한이 없는 문서라도 검색 결과에 포함된 경우 표시되도록 정리했고, server Docker 런타임의 Azure OpenAI 환경 반영 후 AI 요약 생성 상태를 확인했습니다.
- AI 검색 사이드카는 전체 패널 제목을 제거하고, DB 기준 `내 자주 검색` / `인기 검색어` / `검색 기록` 3개 섹션으로 정리했습니다.
- 검색 기록은 로그인 사용자 기준 DB 저장/조회로 전환했고, 인기 검색어는 검증/테스트 검색어 저장 차단, 집계 제외, 최소 2회·2명 이상 조건을 적용했습니다.
- 권한 없는 검색/AI 결과 클릭 흐름은 즉시 권한 요청 팝업 대신 문서 탭을 열고, 서버가 허용한 상단 미리보기와 권한 요청 CTA를 보여주는 잠긴 문서 화면으로 변경했습니다.
- 잠긴 문서 미리보기는 전체 원문을 클라이언트에 내려주지 않고 서버 preview-only 응답으로 처리합니다. 이미지/첨부/표 성격 라인은 미리보기에서 제외하며, 비마크다운 권한 없는 파일은 기존처럼 차단합니다.
- 검증: locked preview 서버 테스트, `build:server`, `build:web-dms`, `verify:access-dms:raw`, `codex:preflight`, Docker `server`/`dms` 재빌드, health, 브라우저 로그인/검색/잠긴 문서/권한 요청 CTA 확인을 완료했습니다.
- 신규 런칭 리스크: 권한 없는 검색 결과 카드에서 원문 기반 스니펫/키워드 일부가 노출될 수 있어, 다음 P1 작업은 검색 결과 카드의 unreadable snippet/keyword 정책 정리입니다.

---

## 2026-05-18

### 공통 알림과 DMS 알림 UX 기준선 정리

- `common` notification DB/API/types/history trigger 를 추가하고, DMS는 same-origin proxy와 React Query/SSE hook을 통해 공통 알림 API를 사용하도록 정렬했습니다.
- DMS 헤더 알림 패널과 토스트를 공통 알림 이벤트(`notification`, `notification-read`, `notification-archived`, `notifications-read-all`)에 연결했습니다.
- SNS bridge도 common notification contract를 사용하도록 맞췄습니다.

### 권한 요청 취소와 알림 cleanup

- requester가 pending read request를 취소할 수 있는 서버/DMS proxy/API/hook/UI 경로를 연결했습니다.
- 취소 시 owner에게 생성됐던 요청 알림을 dedupe key 기준으로 archive 처리하고, unread count/list에서 제외되도록 정리했습니다.
- `notification-archived` SSE 이벤트로 DMS 알림 쿼리를 무효화해 수신자 패널에서 취소된 요청 알림이 제거되도록 했습니다.

### 사용자별 DMS 상태 격리

- 로그인 사용자 변경 시 tab/file tree/sidebar/editor/settings/query cache 상태가 다른 사용자에게 누수되지 않도록 store reset/scope 계약을 정리했습니다.
- `apps/web/dms/scripts/validate-user-scope-contract.mjs` 기반 `check:user-scope-contract` 검증을 추가했습니다.

### 현재 검증 상태

- 현재 기준에서 `@ssoo/types`/`@ssoo/database` build, server/web-dms type check, server build, web-dms build, server Jest 110개, DMS guard, DMS access verification이 통과했습니다.
- hard refresh 후 client-side Application error는 CLI/HTTP/build/log 기준으로 재현되지 않았습니다. 브라우저에서 재현되면 console 첫 오류를 기준으로 별도 regression case를 추가합니다.

---

## 2026-05-07

### DMS GitLab 문서 자동 싱크 운영 가이드

- `DMS_GIT_BOOTSTRAP_REMOTE_URL` / `DMS_GIT_BOOTSTRAP_BRANCH` 운영 변수와 `LSWIKI_DOC.git` bootstrap 경계를 `docs/dms/guides/gitlab-document-sync.md` 로 문서화.
- 서버 부팅 `gitService.initialize()` 가 이미 처리하는 clone / existing fast-forward auto-pull / reconcile-merge / non-empty no remote fail 4분기를 운영자가 확인할 수 있게 정리.
- `compose.yaml` server environment에 DMS Git bootstrap 및 Azure OpenAI 변수를 전달하도록 정리해, 운영 `.env` 값이 server 컨테이너의 자동 clone/챗봇 런타임에 주입되도록 보강.
- 실제 `.env` 값, GitLab token/credential, remote 실행은 이번 묶음 out of scope 로 분리하고 docs checker 로 guide marker를 보호.

---

## 2026-04-30 (Phase A 종결)

### Phase A — 통합 프로젝트 종결 critical path 진입 (1/2)

- **A-1 GitLab `LSWIKI_DOC.git` push 정책 검증** — `b963f14` 가 `origin/master` 에 반영됨을 검증 (`git rev-list --left-right --count origin/master...HEAD` = `0\t0`). canonical branch = `master`, push 허용. `document-repo-three-issue-status.md` 의 "이슈 2 미해결" 표기는 stale 였음을 정정. Track 5 (Git 파일 백업) **70% → 100%**
- **A-2 versionHistory dead code 제거** — write path / UI / git 연동 모두 부재 (dead feature) 확인 후 제거. `DocumentVersionEntry` 타입, `normalizeVersionHistory` 함수, `versionHistory` 필드 (DocumentMetadata + DocumentContentMetadata) 모두 제거. server -50줄, types -10줄. 의도된 기능(git history 기반 자동 채움 + UI)은 `DMS-FE-versionHistory` backlog 등재 (P3, 향후 `gitService.getFileHistory()` 기반 on-demand projection 설계). Track 2 + Track 7 **95% → 100%**

→ Phase A 종결 후 Track 종결률: 1·3·5·7 = **100%**, 2 = **100%** (versionHistory 결정), 4 = 85%, 6 = 80%. **다음: Phase B (권한 UX 3종)**

### C-4 트랙 종료 — `access-request.service.ts` 분해 (5 slices)

- `AccessRequestService` 2150 → 1121 lines (-1029, -48%) 로 축소. 24개 stateless util (`access-request.util.ts`) + 3개 cohesive Nest 서비스로 분해
- `DocumentProjectionService` (126 lines) — DB projection sync (source files / path history / comments)
- `DocumentRecordService` (311 lines) — record bootstrap + canonical owner resolution + repair-needed handling
- `ControlPlaneSyncService` (260 lines) — repo↔DB sync 오케스트레이션, throttle + parity + scan + `markSynced()` setter for external callers
- 슬라이스 진행 중 control plane sync ↔ record bootstrap 순환 의존성 발견 후 순서 스왑 (record bootstrap 먼저 추출 → control plane sync 가능)
- 외부 21 caller (controller × 8 + service × 1) 무영향 (1-line proxy 유지)
- 커밋: `49ef29f`/`4081ea4`/`c9b13be`/`2d9f2e5`/`4d98ca2`

### C-3 트랙 종료 — `git.service.ts` 분해 (4 slices)

- `git.service.ts` 1285 → ~1150 lines (-263, -20.5%). pure-function util pattern 일관 적용
- `git-paths.util.ts` (Slice 1) / `git-sync.util.ts` (Slice 2) / `git-inspect.util.ts` (Slice 3+4)
- `getRepositoryBindingStatus` 는 1-line proxy 유지로 `dms-admin.service`, `settings.service` 등 외부 caller 무영향
- 커밋: `4c5df24`/`eedb751`/`47f2cc0`/`00127c8`

---

## 2026-04-29

### HANDOFF.md 도입

- DMS refactor 작업 진입점 및 다음 단계를 `HANDOFF.md` 로 분리해 휘발성 메모를 정본 위치에 고정 — `42696a0`

---

## 2026-04-28

### D-2 트랙 — collaboration spec 110 tests

- `collaboration-utils.spec.ts`, `collaboration.service.spec.ts` 등 6 suites 110 tests 추가. C-3·C-4 회귀 안전망으로 활용
- 커밋: `6fb2cdb`/`f41854d`

### C-2 트랙 — `collaboration.service.ts` util 분해

- 4 util 파일 분리: paths / sanitizers / isolation / state-IO. 본 service 는 858 lines 로 축소(추가 분해는 향후 슬라이스)
- 커밋: `db77869`/`34094f7`/`f156d90`/`2dc45a4`

### C-1 진행 — DocumentPage 훅 추출

- `useSyncReferencesToMetadata` 훅 분리. DocumentPage 는 ~1997 lines 시점 (추가 분해는 C-5 트랙 후보) — `353094c`

---

## 2026-04-22

### DMS 템플릿 경로 통합

- 템플릿 경로를 `DMS_TEMPLATE_ROOT` 에서 `DMS_MARKDOWN_ROOT/_templates/` 로 통합 — 문서 Git 레포 안에 포함되어 자동 싱크

### DMS docs + verify contract cleanup

- `docs/dms/guides/deployment.md`, `docs/dms/guides/api.md`, `docs/dms/explanation/domain/service-overview.md` 를 external runtime path / markdown-only Git binding / non-Git binary storage 기준으로 정리
- `scripts/verify-access-dms.mjs` 는 env-aware runtime binding, settings runtime snapshot, `storage/open` read ACL + `storage/resync` manage ACL 분리 검증을 반영

### DMS external runtime path contract + markdown-only Git binding

- `DmsConfigService` 가 markdown root / template root / ingest queue / storage provider roots 에 대해 external runtime path binding helper 를 제공하고, `DMS_MARKDOWN_ROOT`, `DMS_TEMPLATE_ROOT`, `DMS_INGEST_QUEUE_PATH`, `DMS_STORAGE_*_BASE_PATH` env override 를 실제 runtime 경로로 해석하도록 정리
- `StorageAdapterService` 는 provider별 configured base path 를 실제 root 로 사용하도록 보강했고, `upload-image` 도 더 이상 Git working tree `_assets/images` 에 쓰지 않고 storage provider 기반 binary asset upload 로 정리
- settings runtime snapshot 은 `runtime.paths` 로 markdown/template/ingest/storage roots 의 configured value, effective input, resolved path, env override 여부, 존재 여부를 노출하고, Settings UI 에 실제 runtime path surface 를 추가
- Docker/compose 는 `apps/web/dms/data` 내부 디렉터리 생성 전제를 제거하고, server runtime 에 external bind mount(`.runtime/dms/*` 기본값 또는 사용자 지정 host path) 를 주입하는 모델로 전환

### DMS doc binding observability surface sync

- `GET /dms/settings` snapshot 이 configured root input, resolved configured root, actual Git root, actual remote URL/branch, sync/parity, reconcile-needed context 를 함께 반환하도록 확장
- Settings > Git UI 는 운영 카드에서 현재 runtime binding 과 parity 상태를 바로 보여 주고, 상대 경로 해석/auto-init copy 를 현재 동작 기준으로 다시 설명하도록 정리
- 문서 협업 panel 의 publish wording 도 raw boolean 나열 대신 실제 sync state / path isolation 설명 기준으로 정리

### DMS isolated path release controls

- `CollaborationService` 가 repo-wide dirty 여부 대신 `GitService.inspectPathParity()` 로 affected path 집합만 비교해, 해당 change set 경로가 실제 clean/reconciled 상태로 돌아오면 publish isolation 을 자동 해제하도록 정리
- `POST /dms/collaboration/force-lock`, `POST /dms/collaboration/force-unlock` 을 추가해 `canManageSettings` 권한(관리자/system override 포함)으로 특정 경로만 강제 잠금/해제할 수 있게 하고, override 상태도 collaboration state 파일에 함께 영속화하도록 보강
- publish 기원의 isolation 은 `releaseStrategy: mixed`, 운영자 강제 잠금은 `releaseStrategy: manual` 로 구분해 path-level mixed release 정책을 반영

### DMS repo parity gate for control-plane mutation

- `GitService.inspectRemoteParity()` 를 추가해 remote configured 여부, fast-forward 가능 여부, remote-ahead/diverged parity 차단 사유를 control-plane sync 와 publish flow 가 같은 기준으로 재사용하도록 정리
- `AccessRequestService.ensureRepoControlPlaneSynced()` 는 repo-wide scan/deactivate 전에 parity 를 검사하고, remote ahead / diverged / parity inspection 실패 / non-git reconcile-needed root 상태에서는 기존 DB control-plane cache 를 유지한 채 repo-wide mutation 을 건너뛰도록 보강
- `CollaborationService` auto publish / retry publish 는 commit 전에 parity 를 확인해 sync-blocked 또는 push-failed 상태를 먼저 기록하고, stale local branch 기준 commit/push 시도를 줄이도록 정리

### DMS path-scoped reconcile isolation

- `CollaborationService` 가 `sync-blocked` / `push-failed` change-set 을 문서/asset path 단위 isolation state 로 영속화하고, read/status 는 유지한 채 후속 mutation(`write`, `updateMetadata`, `rename`, `delete`, `upload`, `resync`, `publish`) 만 423으로 차단하도록 정리
- `ContentController`, `file.controller.ts`, `StorageController` read/status surface 는 문서 metadata / collaboration snapshot 에 isolation reason 을 노출해 “왜 이 경로가 잠겼는지”를 path 단위로 설명하도록 보강
- auto release / admin force lock/unlock 은 아직 넣지 않고, isolation state 의 `releaseStrategy: manual` hook 만 남겨 다음 todo 에서 mixed release control 을 이어받을 수 있게 정리

### DMS document root binding hardening

- `dms.config.default.json` 이 `git.repositoryPath` 를 repo-root `.runtime/dms/documents` 기준 상대 경로로 명시해 canonical local working tree root 를 빈 문자열 fallback 이 아니라 설정값으로 고정
- `DmsConfigService` 가 legacy blank `git.repositoryPath` override 를 configured default path 로 정규화하고, source/dist 어디서 실행돼도 실제 `apps/web/dms` app root 를 탐색하도록 보강
- `SearchRuntimeService` 는 DMS search/doc root 해석을 `DmsConfigService` 와 공유해 repo-local fallback/build-output 경로 드리프트를 제거
- Settings Git 경로 field 는 non-empty canonical root 로 안내되고, generic settings update 로 경로가 바뀌어도 runtime Git binding 이 새 document root 를 다시 가리키도록 보강

## 2026-04-21

### DMS ops surface cleanup + quality noise reduction

- settings IA 에서 실제 운영 가능한 `document-access` surface 를 `문서 운영/권한` 기준으로 승격하고, `admin-documents` / `system-schedulers` / `template-marketplace` / personal placeholder slot 은 planned 상태로 숨겨 현재 구현과 navigation/search 가 어긋나지 않게 정리
- `DocumentAccessSurface` 상단 copy 도 DB control-plane 기준 운영 surface 임을 명시하도록 맞췄고, 더 이상 sidecar 제거 이후의 실제 운영 흐름과 placeholder 설명이 섞여 보이지 않게 정리
- `DocumentPage.tsx`, `useDocumentPageComposeActions.ts`, `errorUtils.ts` 의 unused state / hook dependency / intentional console lint warning 을 정리해 `web-dms build` warning noise 를 줄이는 후속 정리를 반영

### DMS control-plane projection wiring

- `DocumentControlPlaneService` 를 access module 에 연결해 `DmsDocument + grant + source file + path history` 를 현재 FE metadata shape 로 projection 하는 공용 경로를 추가
- `FilesController` 가 더 이상 filesystem scan 결과를 직접 트리 정본으로 쓰지 않고, control-plane document row 기준으로 tree projection 을 생성하도록 전환
- `ContentController` read path(`GET /dms/content`, `GET /dms/content/metadata`) 가 sync/read 시 sidecar 를 자동 생성하지 않고 DB projection 우선, sidecar fallback 으로 동작하도록 정리
- `StorageController` 의 local `storage/open` allow-list 가 sidecar `sourceFiles` 대신 DB source-file registry projection 을 우선 사용하도록 전환
- `AccessRequestService` sync 경로에서 sidecar writeback 을 제거하고, 문서 sync 시 `dm_document_source_file_m`, `dm_document_path_history_m` canonical row 를 같이 재구성하도록 정리

### DMS manual upload storage routing

- `file.controller.ts` 의 `upload-attachment`, `upload-reference` 가 더 이상 local hash-storage 고정 경로만 쓰지 않고 `StorageAdapterService.upload(...)` 를 통해 `storage.defaultProvider` 또는 요청별 provider override 를 타도록 정리
- 업로드 응답이 `provider`, `storageUri`, `versionId`, `etag`, `checksum`, `webUrl` 를 함께 반환하도록 확장해 FE source-file projection 이 provider별 저장 메타데이터를 그대로 보존할 수 있게 정리
- `DocumentPage.tsx` 의 pending attachment/reference save 흐름이 same-origin proxy의 실제 응답 모양을 기준으로 source-file row 를 갱신하고, 실패한 업로드는 pending queue 에 남겨 재시도 가능하도록 보정
- 수기 첨부/AI 참조용 임시 source-file 생성 시 기본 provider 를 강제로 `local` 로 고정하지 않도록 바꿔 system default storage routing 이 실제로 적용되게 정리

### DMS storage open/resync follow-up

- `StorageAdapterService.open()` 이 upload와 같은 provider validation/enablement 규칙을 따르도록 정리하고, `StorageController` GET open 이 local/sharepoint/nas 공통으로 same-origin binary fallback 또는 external redirect 를 수행하도록 보강
- `StorageController` 에 `POST /dms/storage/resync` 를 추가해 문서에 연결된 source file metadata 를 실제 저장소 파일 기준으로 다시 읽고, sidecar + control-plane projection + source-file registry row 를 함께 갱신하도록 정리
- `AccessRequestService` sync 가 full scan 이후 누락된 문서를 `deleted/inactive` 상태로 비활성화하도록 바꿔 DB-first file tree/control-plane 이 rename/delete 뒤에도 stale row를 남기지 않게 정리
- `file.controller.ts` 의 markdown write/create/updateMetadata 는 single-document projection refresh 를, rename/delete 는 forced reconcile 을 호출하도록 연결해 저장 직후 `storage/open` / file tree 가 최신 source-file/path 상태를 바로 반영하도록 정리
- DMS web sidecar 는 storage-backed attachment/reference 를 `/api/storage/open` 으로 열고 내려받으며, `canManageStorage` 권한이 있으면 attachment metadata resync 액션도 실행할 수 있게 정리

### DMS sidecarless read-path reduction

- `FileCrudService.read()` / `readMetadata()` 가 markdown 문서를 읽을 때 더 이상 missing sidecar 를 디스크에 자동 생성하지 않고, DB control-plane projection 우선 → legacy sidecar fallback → in-memory default metadata 순으로 응답하도록 정리
- 이로써 editor/store 가 쓰는 `/api/file` read surface 도 “read 때문에 sidecar 가 생기는” 패턴에서 빠지기 시작했고, sidecarless projection 남은 범위가 주로 write/update compatibility 경로로 좁혀짐

### DMS sidecarless write-path fallback

- `ContentService.load()` 가 더 이상 missing sidecar 또는 legacy `.json` 을 read 시점에 `.sidecar.json` 으로 재생성하지 않고, strict=false 문서 경로에서는 in-memory default metadata 만 반환하도록 정리
- `ContentController` 의 `GET /dms/content`, `GET /dms/content/metadata`, metadata update/save/delete 경로가 DB projection 우선 → sidecar fallback 순으로 기존 metadata 를 해석하고, 저장 직후 single-document projection refresh / 삭제 직후 forced reconcile 을 호출하도록 정리
- `FileCrudService.write()` 와 `file.controller.ts` metadata update 도 sidecar 가 없어도 기존 DB projection 을 base metadata 로 재사용해 `revisionSeq`, ACL, visibility, source-file projection 을 보존하도록 정리
- `StorageController` 의 storage metadata resync 도 persisted metadata 기준을 sidecar 우선이 아니라 DB projection 우선으로 맞춰 write/update surface 전체가 같은 control-plane truth 를 보도록 정리

### DMS comment relation split + mutation ordering hardening

- `dms.dm_document_comment_m`, `dms.dm_document_comment_h` 를 추가해 `DocumentMetadata.comments` / discussion thread 를 canonical relation 로 승격하고, FE 는 기존 `comments` shape 를 그대로 projection 으로 받도록 정리
- `AccessRequestService.syncDocumentProjectionRelations(...)` 가 source file / path history 와 함께 comment row 도 동기화하도록 확장하고, `DocumentControlPlaneService.projectMetadata()` 가 relation-backed comment row 를 우선 projection 하도록 정리
- `ContentController`, `file.controller.ts` 의 markdown mutation 경로는 search sync 보다 먼저 collaboration note + control-plane refresh 를 수행하도록 순서를 조정해, 검색 인덱스가 502 를 반환해도 DB-first permission/control-plane 정합성이 깨지지 않게 보강
- `GET /dms/file/serve-attachment` 는 docs root 파일뿐 아니라 storage-backed attachment/reference 경로도 same-origin binary surface 로 읽을 수 있게 보강하고, 접근 허용 여부는 “읽을 수 있는 문서가 해당 asset path 를 실제로 참조하는가” 기준으로 판정하도록 정리
- `scripts/verify-access-dms.mjs` 의 comment relation / storage boundary / same-origin binary surface 회귀 검증이 다시 green 상태로 고정됨

### DMS sidecar exit hardening

- `AccessRequestService.syncDocumentProjection(...)` 가 explicit metadata override 를 받을 수 있게 확장되고, sync/repair 경로가 기존 `dmsDocument.metadataJson` + sidecar + mutation metadata 를 병합해 sidecar 누락 시에도 기존 DB truth 를 잃지 않도록 보강
- `ensureDocumentRecord()` / `upsertRepairNeededDocument()` 가 missing sidecar 상황에서 기존 DB metadata 를 기본값으로 덮어쓰지 않고 owner/visibility/source-file/path-history 정합성을 유지하도록 정리
- `ContentController`, `file.controller.ts`, `StorageController` 는 이미 메모리에 있는 merged metadata 를 `syncDocumentProjection(...)` 로 직접 전달해, control-plane refresh 가 디스크 sidecar 재읽기를 전제로 하지 않게 맞춤
- `scripts/verify-access-dms.mjs` 는 probe 문서 저장 직후 `.sidecar.json` 을 실제 삭제한 뒤 `/dms/file`, `/dms/content`, `/dms/content/metadata`, same-origin binary surface 를 검증하고, read surface 이후에도 probe sidecar 가 다시 생기지 않는지 확인하도록 확장
- 이로써 “sidecar 는 compatibility fallback 이고, DB + Git 이 runtime truth” 라는 계약이 코드 경로와 회귀 스크립트 양쪽에서 동시에 고정됨

### DMS document sidecar hard-removal enforcement

- `StorageController` 의 `/dms/storage/resync` 는 더 이상 `.sidecar.json` writeback 을 하지 않고 DB projection 만 갱신하도록 정리
- `scripts/verify-access-dms.mjs` 는 probe 저장 직후 sidecar 가 생성되면 즉시 실패하도록 바뀌었고, DMS document root 전체에 `.sidecar.json` 이 남아 있지 않은지도 함께 검증하도록 강화
- `apps/web/dms/data/documents/verify-access/manual-mo885nuo.sidecar.json` 를 제거해 document content plane 에 남아 있던 tracked sidecar artifact 를 정리

### DMS template DB cutover + full sidecar cleanup

- `dms.dm_template_m`, `dms.dm_template_h` 를 추가해 template metadata canonical source 를 DB로 이동하고, template markdown content 만 `data/templates/**/*.md` content plane 에 남기도록 정리
- `TemplateService` 는 DB-backed service 로 전환되고, legacy personal template(`tpl-6b582033`) metadata 도 seed/backfill 후 DB row 기준으로 조회되도록 정리
- `templates/doc-assist/git` controller 는 control-plane sync 를 선행해 cache-only ACL 계약과 맞추고, `DocumentAclService` 는 sidecar fallback 없이 cached DB projection 만 읽도록 정리
- `runtime/file-system.service.ts`, `content.service.ts`, `file-crud.service.ts`, `AccessRequestService` 의 남은 sidecar read/write/path-helper 호출을 제거해 server runtime 에서 `.sidecar.json` I/O를 끊음
- tracked template sidecar/manifest 와 backup 아래 잔여 `.sidecar.json` 를 제거했고, `verify-access-dms.mjs` 는 template round-trip + `apps/web/dms/data` 전체 no-sidecar 상태까지 함께 검증한다

### 현재 남은 후속 범위

- 남은 metadata field 의 relation split 여부 결정 (`versionHistory` 등)
- 운영 surface / provider-specific UX 표준화
- repo-wide quality noise 정리

## 2026-04-16

### DMS canonical permission/hybrid model 문서화

- `docs/dms/explanation/domain/document-visibility-and-access-model.md` 를 추가해 `public / organization / self` visibility, owner-only 기본 `write/manage`, explicit grant/request, 검색 discovery surface, 파일 트리 readable surface, system admin override 를 정본 규칙으로 고정
- `docs/dms/explanation/architecture/hybrid-document-control-plane.md` 를 추가해 file/Git content plane, DB control-plane, sidecar projection, mixed DB model(`jsonb` + relation), `revisionSeq` optimistic concurrency, startup scan + reconciliation + full resync 전략을 정리
- `docs/dms/README.md`, `docs/dms/explanation/architecture/README.md` 에 새 정본 문서를 핵심 문서로 연결

### DMS shell entry contract normalization

- `src/lib/constants/routes.ts` 에 `APP_HOME_PATH`, `LOGIN_PATH`, `ROOT_ENTRY_PATHS` 를 도입해 login/logout/not-found/middleware/providers 가 같은 entry contract 를 참조하도록 정리
- DMS public browser entry 를 `/` root shell 과 `/login` 으로 명시하고, `/doc/...`, `/ai/...`, `/settings` 같은 internal virtual path 는 계속 `/` 로 복구되도록 기준선을 문서/코드에 함께 고정
- `(main)/layout.tsx` 는 shared `useProtectedAppBootstrap(...)` 기반 protected shell gate 역할을 유지하고, DMS-specific 파일 트리 preload 만 후속 effect 로 남기는 책임 분리를 명시
- `docs/dms/explanation/architecture/app-initialization-flow.md`, `page-routing.md` 를 현재 구조 기준으로 갱신

## 2026-04-13

### DMS binary delivery auth hardening + readiness 정리

- same-origin `/api/file/raw`, `/api/file/serve-attachment` route handler가 shared session cookie로 `/auth/session` bootstrap을 수행한 뒤 server DMS API에 `Authorization` 헤더를 붙여 호출하도록 정리
- server `GET /dms/file/raw`, `GET /dms/file/serve-attachment` 도 더 이상 `@Public() OptionalJwtAuthGuard` 예외가 아니며, `JwtAuthGuard + DmsFeatureGuard(canReadDocuments)` 경계 안으로 이동
- binary response cache header를 `public`에서 `private` 기준으로 조정해 인증된 문서 자산이 shared cache에 남지 않도록 보강
- `DocumentPage.tsx` 의 첨부 업로드/참조 복원 fetch도 `fetchWithSharedAuth()` 로 맞춰, same-origin 쿠키만 전달되고 bearer header가 빠지는 불일치를 제거
- 현재 상태/다음 작업 순서는 `docs/dms/planning/auth-access-readiness.md` 정본으로 정리

## 2026-04-14

### DMS 백엔드 auth boundary 감사 및 정리 (auth-dms-public-surface-audit)

**감사 배경**
- DMS 웹 셸이 로그인을 요구하는 상태가 됐지만, 대부분의 DMS 서버 컨트롤러는 `@Public() @UseGuards(OptionalJwtAuthGuard)` 상태로 남아 있었음
- 2026-04-08 changelog에 `JwtAuthGuard` 기준으로 정리한다고 기록됐으나, 실제 코드 반영이 일부 누락된 상태였음

**감사 결과**

| 컨트롤러 | 변경 전 | 변경 후 | 비고 |
|---------|---------|---------|------|
| `access` | `JwtAuthGuard` | `JwtAuthGuard` (유지) | 이미 올바른 상태 |
| `ask` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | AI ask - 인증 필수 |
| `chat-sessions` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 개인 채팅 세션 - 인증 필수 |
| `content` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 문서 CRUD - 인증 필수 |
| `create` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | AI 요약 - 인증 필수 |
| `doc-assist` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | AI 작성 보조 - 인증 필수 |
| `files` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 파일 트리 - 인증 필수 |
| `git` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | Git 조작 - 인증 필수 |
| `ingest` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 수집 작업 - 인증 필수 |
| `search` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 검색/인덱스 - 인증 필수 |
| `settings` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 설정 변경 - 인증 필수 |
| `storage` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 외부 저장소 - 인증 필수 |
| `templates` | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 개인 템플릿 - 인증 필수 |
| `file` (클래스) | `OptionalJwtAuthGuard` | `JwtAuthGuard` | 파일 CRUD - 인증 필수 |
| `file/raw` (GET) | - | `same-origin session-backed proxy + JwtAuthGuard + DmsFeatureGuard` | 현재는 server `canReadDocuments` 검사까지 포함 |
| `file/serve-attachment` (GET) | - | `same-origin session-backed proxy + JwtAuthGuard + DmsFeatureGuard` | 현재는 server `canReadDocuments` 검사까지 포함 |

**당시 미완 항목 (후속 조치 반영됨)**
- `GET /dms/file/raw`, `GET /dms/file/serve-attachment` 는 audit 시점에는 direct browser navigation 제약 때문에 예외 surface로 남아 있었지만, 현재는 same-origin session-backed proxy와 server `canReadDocuments` 검사로 정리됨
- `DocumentPage.tsx` 의 첨부 업로드/참조 복원 plain `fetch()` 도 이후 `fetchWithSharedAuth()` 로 정렬되어 bearer header/cookie 불일치가 해소됨

**추가 작업**
- 모든 DMS 컨트롤러에 `@ApiBearerAuth()` Swagger 데코레이터를 추가해 OpenAPI 문서가 인증 요구사항을 정확히 반영하도록 함

---

## 2026-04-09

### DMS access baseline feature policy 적용

- `packages/database/prisma/seeds/15_dms_access_policy_foundation.sql` 로 DMS permission vocabulary(`dms.document.read`, `dms.document.write`, `dms.template.manage`, `dms.assistant.use`, `dms.search.use`, `dms.settings.manage`, `dms.storage.manage`, `dms.git.use`) 와 role baseline(`admin`, `manager`, `user`, `viewer`)을 추가
- `apps/server/src/modules/dms/access/access.service.ts` 가 role/org/user-exception/system override 를 합성해 `DmsAccessSnapshot.features` 를 계산하도록 바꿔, `/api/dms/access/me` 가 더 이상 hard-coded allow-all 응답이 아니게 정리
- `DmsFeatureGuard` / `RequireDmsFeature(...)` 를 도입해 DMS business controller 가 feature snapshot 기준으로 보호되도록 연결
  - `files/content/search/ask/create/doc-assist/chat-sessions/git/settings/storage/templates/ingest/file` surface 에 read/write/search/assistant/git/storage/settings/template feature 를 매핑
  - `file/raw`, `file/serve-attachment` 는 브라우저 직접 탐색 제약 때문에 optional-auth 예외로 유지
- DMS 웹 셸도 같은 snapshot 을 따라 UI gating 하도록 정리
  - `Header`, `Sidebar`, `DashboardPage`, `UserMenu`, `SearchPage`, `ChatPage`, `SettingsPage`, `DocumentPage`, `NewDocumentLauncher`
  - 검색/설정/새 문서/새 템플릿/AI 요약/문서 편집/AI 첨부/inline composer 가 access snapshot 기준으로 비노출 또는 disabled 상태를 가짐
- Docker runtime 기준으로 `admin`, `pm.kim`, `dev.lee` 로그인 후 `/api/dms/access/me` 를 검증해 role별 feature 차이를 확인했고, `dev.lee` 의 `GET /api/dms/git` 및 DMS proxy `/api/git` 가 `403 Forbidden` 으로 차단되는 것을 확인

---

## 2026-04-08

### Shared session bootstrap + DMS access snapshot 기준선

- 공통 auth backend에 HttpOnly `ssoo-session` cookie와 `/api/auth/session` bootstrap 흐름을 추가하고, DMS는 same-origin `/api/auth/[action]` proxy가 `Set-Cookie` 를 브라우저로 그대로 전달하도록 정리
- DMS `sharedAuth` retry 경로를 refresh token localStorage 의존에서 session bootstrap 기반으로 전환해 PMS/SNS와 같은 사용자 세션을 복원할 수 있도록 정리
- 서버에 `GET /api/dms/access/me` snapshot endpoint를 추가해 DMS 도메인 권한을 공통 JWT와 분리하는 기준점을 마련
- same-origin `/api/access` proxy와 DMS access store를 추가해 `(main)` layout이 파일 트리 bootstrap 전에 domain access snapshot을 먼저 hydrate 하도록 정리
- `FloatingAssistant` / `AssistantSessionSync` 는 `canUseAssistant`, 파일 트리 초기화는 `canReadDocuments` 기준으로만 동작하도록 연결
- DMS domain route는 `/api/auth/*` 를 제외하고 로그인 이후 사용되는 내부 API로 재분류하고, Nest `dms/*` business controller를 `JwtAuthGuard` 기준으로 정리
- 이 변경에 맞춰 `/api/ingest/jobs` proxy도 authorization/cookie를 서버에 전달하도록 보강

### DMS typography stack alignment

- 실제 로그인 렌더의 typography 비교 결과, `font-size / line-height / weight / letter-spacing` 는 이미 PMS/SNS와 같고 DMS만 `font-family` 스택이 다른 것이 확인됨
- DMS 전역 `--font-sans` 값을 PMS/SNS와 같은 system font stack으로 정렬해 login 뿐 아니라 DMS 전체 기본 typography 기준을 통일
- 이로써 `docs/dms/explanation/design/design-system.md` 의 “PMS/DMS 통합 표준” 설명과 실제 구현이 일치

### DMS login render token alignment

- 실제 `/login` 렌더 비교 결과, 레이아웃은 PMS/SNS와 같았지만 DMS만 `primary`/`foreground` 계열 토큰이 섞여 h1은 블루, h2는 블랙, 버튼은 퍼플로 보이는 충돌이 확인됨
- DMS auth route layout에 전용 theme wrapper(`.dms-auth-theme`)를 두고, login surface에서 쓰는 `background/foreground/primary/muted/ring` 토큰을 퍼플 계열로 다시 정렬
- 이 수정은 로그인 화면의 실제 렌더만 바로잡고, DMS 메인 앱 전체 토큰 체계는 건드리지 않도록 범위를 제한함

### PMS 기준 로그인 UI 정렬

- DMS login 진입점을 `src/app/(auth)/login/page.tsx` 로 옮기고 `(auth)/layout.tsx` 를 추가해 PMS/SNS와 같은 auth shell 패턴으로 정리
- 공용 `packages/web-auth` 의 PMS 기준 표준 login card를 사용하도록 바꿔 레이아웃, 문구, footer를 PMS와 동일하게 맞춤
- DMS의 퍼플 계열 테마 색상은 기존 `globals.css` 토큰을 유지

### Full-stack Docker compose 기준 정렬

- repo root `compose.yaml`을 `postgres + server + pms + sns + dms` 기본 스택으로 확장하는 방향으로 정리
- DMS의 Docker bridge 기본값을 `host.docker.internal`에서 compose 내부 `server` 서비스로 전환
- PMS/SNS도 standalone + Dockerfile 기준으로 컨테이너화해 로컬 검증을 docker-first 흐름으로 전환
- `server`와 `dms`가 동일한 `/app/apps/web/dms/data` 볼륨을 공유하도록 정리해 DMS 문서/Git 런타임을 compose 내부에서 함께 사용
- root `.env`의 host용 `DATABASE_URL` 과 충돌하지 않도록 compose 전용 `DOCKER_DATABASE_URL` / `DOCKER_DMS_DATABASE_URL` override 키를 분리

## 2026-04-07

### DMS logout surface commonization

- DMS `UserMenu`를 settings 기반 placeholder에서 shared auth 기반 사용자 메뉴로 전환해 헤더와 과거 설정 전용 frame 양쪽에서 실제 로그아웃이 동작하도록 정리
- PMS와 겹치는 메뉴 shell은 `packages/web-auth/src/user-menu.tsx` 로 끌어올리고, DMS-specific 설정 진입 액션만 주입형으로 유지

### PMS/SNS/DMS 공용 auth runtime 정렬

- `packages/types/src/common/auth.ts` 와 `packages/web-auth` 를 추가해 DMS login/auth store/runtime/UI가 PMS/SNS와 같은 공용 surface 위에서 동작하도록 정리
- DMS login page는 공용 `AuthLoginCard` / `AuthPageShell` 을 사용하고, DMS-specific bootstrap(`checkAuth` 이후 file tree/workspace 초기화)은 `(main)` layout 책임으로 유지
- DMS `sharedAuth` 유틸은 storage parsing/header 적용 계약을 `packages/web-auth` 기준으로 재사용하도록 얇게 정리

### DMS login-required auth convergence 2차

- DMS 접근 정책을 anonymous-first 에서 **login-required shell** 기준으로 재정렬하고, `/login` 진입점과 `auth.store.ts` 기반 hydrate/checkAuth/logout 흐름을 추가
- 로그인 구현은 새 DMS 전용 auth 테이블을 만들지 않고, 기존 `apps/server` 공용 auth 엔드포인트와 `common.cm_user_m` 기반 JWT/refresh token 모델을 그대로 재사용
- DMS `request()` / `streamSSE()` / FormData 업로드 경로에 shared auth refresh/retry semantics를 보강하고, same-origin `/api/auth/*` 프록시를 통해 토큰 재발급/내 정보 조회를 일관되게 연결
- 인증 전에는 assistant/session sync 같은 전역 런타임 side effect가 뜨지 않도록 `Providers` 와 `(main)` layout gating 을 정리
- DMS `next.config.js` 의 `outputFileTracingRoot` 를 monorepo root 기준으로 바로잡아 `.next/standalone` 산출과 production runtime 검증이 다시 가능하도록 보정

### DMS 프론트엔드 query/endpoints 표준화

- `apps/web/dms/src/app/providers.tsx`에 `QueryClientProvider`를 추가해 PMS와 같은 query cache 경계를 도입
- `src/lib/api/endpoints/*` 와 `src/hooks/queries/*` 구조를 만들고, 템플릿/파일 트리/AI 검색/assistant session 동기화에 실제 적용
- 기존 `@/lib/api` 직접 import 표면을 endpoint 단위 import로 정리해 페이지/컴포넌트 레벨 API 소비 구조를 명확히 분리

### DMS ask/RAG 서버 이전 1차

- `apps/server`에 `dms/ask` 모듈을 추가해 질문 응답과 RAG 문맥 조립을 Nest API에서 수행하도록 정리
- DMS Next `/api/ask`는 로컬 ask/search 서비스 대신 `apps/server` `/api/dms/ask`로 프록시하고, 스트리밍 응답은 AI SDK UI message SSE를 그대로 전달
- 기존 DMS-local ask/search/embedding 구현은 제거하고, 검색 read/write/ask 경계를 모두 공용 서버 쪽으로 모아 이후 DB/Prisma commonization 단계와 맞물리도록 정리

### DMS create 서버 이전 + DB 책임 정렬

- `apps/server`에 `dms/create` 모듈을 추가해 `/api/create` 요약 스트림도 Nest API에서 처리하도록 정리
- DMS Next `/api/create`는 공용 서버 `/api/dms/create` 프록시로 전환하고, DMS-local create handler/export는 제거
- `apps/web/dms`는 더 이상 `dms_document_embeddings` 초기화 책임을 가지지 않으며, pgvector 테이블/인덱스 준비는 `apps/server` 검색 모듈로 일원화
- DMS 로컬 DB 풀은 채팅 세션 persistence 위주로 축소하고 `DATABASE_URL` 우선, `DMS_DATABASE_URL` fallback 구조로 정리

### DMS 검색 인덱스 쓰기 경로 서버 이전 1차

- DMS 문서 저장/삭제/이름 변경/메타데이터 수정 이후 검색 인덱스 동기화를 `apps/server` `/api/dms/search/sync` 로 위임하도록 정리
- `apps/server` 는 DMS 문서 루트를 직접 읽어 단일 문서 또는 폴더 단위 reindex/delete 를 수행하고, 기존 `dms_document_embeddings` 테이블 계약은 유지
- 이 변경으로 DMS-local embedding write/delete 유틸은 더 이상 저장 경로의 최종 책임을 갖지 않고, 검색 읽기/쓰기 경계가 같은 Nest API 쪽으로 모이기 시작함

### DMS auth convergence 1차

- DMS `request()` / `streamSSE()` 공통 클라이언트가 shared auth storage(`ssoo-auth`)의 access token이 있을 때 동일 origin API 요청에 `Authorization` 헤더를 자동 부착하도록 정리
- DMS Next 프록시 계층에 `serverApiProxy` 유틸을 추가하고, `/api/search`가 incoming `Authorization` / `Cookie` 헤더를 `apps/server` `/api/dms/search`로 그대로 전달하도록 보강
- `apps/server` DMS 검색 엔드포인트는 optional JWT guard를 통해 anonymous 접근을 유지하면서, 유효한 토큰이 있으면 request context에 사용자 정보를 싣도록 정리

### DMS runtime/config 정규화

- repo root `compose.yaml` 을 DMS의 단일 지원 compose 경로로 고정하고, workspace `@ssoo/types` 를 함께 빌드하는 `apps/web/dms/Dockerfile` 로 정리
- compose 경로에서 `DMS_SERVER_API_URL` 기본 브리지(`host.docker.internal:4000/api`)와 optional `.env.local` 로딩을 명시해 검색 서버 슬라이스 연결 가정을 문서/코드에 맞춤
- `dms.config.default.json` / `dms.personal.config.default.json` / override JSON 파일의 역할을 빠른 시작/패키지 명세/README 에 동일한 용어로 정리

### DMS publish/ops 정렬

- `codex:workspace-publish`를 작업 후 canonical publish 흐름으로 재정의하고, raw dual `git push`는 recovery-only 절차로 문서 위치를 조정
- pre-push guard가 확인하는 `codex.gitlabLastPublished` marker 기준을 quick-start/architecture 문서와 Codex README에 명시
- `push-guard.sh`와 `workspace-publish.sh` 출력도 marker 중심 안내 문구로 정리

### DMS 검색 서버 이전 1차

- `apps/server`에 `dms/search` 모듈을 추가해 DMS 검색 요청을 Nest API로 수용하도록 정리
- DMS Next `src/app/api/search/route.ts`는 로컬 검색 핸들러 대신 `apps/server`의 `/api/dms/search`로 프록시하도록 전환
- 서버 측 검색은 shared `DATABASE_URL` 기반 pgvector 테이블을 우선 사용하고, 실패 시 기존 문서 루트 기준 키워드 검색으로 폴백
- `@ssoo/types/dms`에 검색 계약 타입을 추가해 DMS 앱과 서버가 같은 요청/응답 형태를 공유하도록 정리

### DMS workspace 통합 기반 정리

- `apps/web/dms`를 `pnpm-workspace.yaml`에 편입하고 루트 `dev:web-dms` / `build:web-dms`를 Turbo filter 기반으로 전환
- `apps/web/dms/package.json`에 `@ssoo/types`를 연결하고 `packages/types/src/dms/*` 공유 계약 타입을 추가
- DMS 로컬 타입 중 공통 계약 성격의 파일(`file-tree`, `document-metadata`, `reference-file`, `template`, `content-metadata`)을 `@ssoo/types/dms` 재사용 구조로 정리
- PR validation, DMS guard, 전역/경로별 규칙 문서, DMS 온보딩 문서를 새 workspace 기준으로 갱신

## 2026-04-06

### GitLab workspace branch 전환

- GitLab 기본 배포 대상을 legacy DMS subtree branch(`refactor/integration`)에서 full-workspace branch `development` 로 전환
- 새 표준 명령으로 `codex:workspace-sync-from-gitlab`, `codex:workspace-publish` 를 추가
- 기존 `codex:dms-sync-from-gitlab`, `codex:dms-publish` 는 당분간 workspace 흐름을 호출하는 호환 래퍼로 유지
- pre-push guard 기준도 subtree split hash 대신 workspace HEAD + `codex.gitlabLastPublished` marker 기준으로 전환
- 과거 subtree branch는 legacy reference 로 남겨 transition 기간 동안 비교 기준으로 유지

### Settings IA 슬롯 확장

- settings registry를 custom slot 확장형으로 열어, JSON 필드 기반 섹션 외에 placeholder/custom surface를 같은 경로에서 렌더링할 수 있도록 정리
- system scope에 `문서 권한`, `전체 문서 관리`, `문서 품질/스케줄러`, `템플릿 마켓`, `관리자 템플릿` 항목을 추가
- personal scope에 `공개/내 템플릿`, `내 문서/내 활동` 항목을 추가
- 기존 템플릿 관리 surface는 `관리자 템플릿` 항목으로 재배치하고, 나머지 신규 항목은 다음 단계 연결 포인트가 보이는 placeholder surface로 먼저 노출

### Settings surface 확장

- settings registry 를 `Git / Storage / Ingest / Uploads / Search / Doc Assist / Extraction / M365 / Identity / Workspace / Viewer / Sidebar` 범위로 확장
- storage 는 기존 `defaultProvider/basePath` 외에 provider별 `enabled`, `webBaseUrl` 도 settings 에서 직접 관리하도록 정리
- upload / search / DocAssist 관련 한도를 `dms.config` 기반 settings 로 승격해 실제 runtime consumer 와 연결
- viewer 기본 확대 배율, sidebar 기본 펼침 섹션을 personal settings 로 승격하고 app shell startup 시 적용되도록 정리
- M365 / Teams / SharePoint / SSO 는 **metadata only settings** 로 추가하고, secret / token / certificate 는 env-runtime 계층에 남기는 경계를 고정

### Settings flat row font inheritance fix

- production build 산출물 기준으로 `text-label-md`, `text-body-sm`, `text-control-lg` semantic typography token이 실제 CSS로 정상 생성됨을 재확인
- 남아 있던 16px drift는 token 미생성이 아니라 `FlatListItem` row/container typography inheritance 경로 안정성 문제로 판단
- `FlatListItem` row container가 semantic typography token을 직접 들고, label span은 truncate 중심으로 inherit 하도록 정리
- 후속 확인에서 `cn()` 내부 `tailwind-merge` 가 custom `text-body-sm` / `text-label-md` 를 `text-ssoo-primary` / `text-gray-700` 과 같은 color utility 와 충돌로 보고 제거하던 점을 확인해, typography token은 merge 대상 밖으로 분리
- 미사용 `CategoryNav` 를 제거해 settings navigation의 단일 render path를 고정
- 추가 보정으로 trailing action이 없는 settings rail row는 direct button path로 렌더링해 outer/inner rail이 같은 DOM/class 경로를 타도록 재정렬

---

## 2026-04-02

### 과거 설정 전용 frame + 설정 구조 분리

- 설정 진입을 `/settings` 탭 생성 방식에서 `AppLayout` 전역 설정 전용 frame 전환 방식으로 재구성
- 설정 전용 frame은 로고 영역 대신 `뒤로가기 + 설정 제목`, 전용 설정 sidebar, `SettingsPage` 본문 조합으로 렌더링
- 설정 모델을 `system` / `personal` 로 분리하고, API/store/service 계약도 같은 구조로 정렬
- 개인화 설정 전용 `PersonalSettingsService` 와 `dms.personal.config.default.json` 을 추가해 anonymous-first 기준의 작성자/워크스페이스 선호값을 저장
- 기존 settings UI를 공용 `JsonRenderer`, `JsonEditor`, `JsonDiffView` 기반 structured / JSON / diff 모드로 재구성
- sidecar metadata diff 와 settings JSON draft 가 `stringifyJson`, `getNestedValue`, `setNestedValue`, `deepMergeRecords` 공용 유틸을 재사용하도록 정리

### 과거 설정 전용 frame 헤더 1차 정리

- 설정 sidebar 상단을 workspace 브랜드 슬롯 패턴에 맞춰 재구성하고, 기존 `S` 아이콘 위치에 뒤로가기 버튼을 배치
- 브랜드 텍스트를 `SSOT` 계열 표기 대신 `설정` 으로 통일
- 설정 전용 frame 상단 헤더는 문서/AI 검색 대신 registry 기반 전역 설정 검색으로 전환하고, 결과는 해당 설정 섹션으로 바로 이동하도록 정리
- 헤더 우측의 scope badge(`시스템`/`개인화`)는 제거하고 `UserMenu` 중심으로 단순화

### 과거 설정 전용 frame 2차 단순화

- 설정 sidebar 브랜드 블록의 `anonymous-first · anonymous-first` 보조 문구를 제거하고 `뒤로가기 + 설정` 만 남기도록 정리
- 설정 검색 입력을 상단 header에서 제거하고, workspace sidebar와 동일한 검색 슬롯 위치로 이동
- 설정 검색 상태는 파일 검색 store와 분리한 설정 전용 frame 로컬 상태로 유지해 기존 파일 검색과 섞이지 않도록 보정
- `UserMenu` 의 `시스템 설정`, `개인화 설정`, `마지막 설정 다시 열기`를 하나의 `설정` 진입점으로 축소

### 과거 설정 전용 frame 3차 네비게이션 정리

- 설정 전용 frame sidebar를 section tree가 아니라 `시스템 설정`, `개인 설정` 두 개의 scope selector 전용으로 축소
- `SettingsPage` 내부에 좌측 `SettingsNavigation` + 우측 detail surface 2열 구조를 도입해 `Git`, `Storage`, `Ingest`, `Identity`, `Workspace` 같은 세부 설정 메뉴를 page 내부로 이동
- 설정 검색 입력은 workspace 파일 검색과 동일한 `sidebar/SearchInput.tsx` visual primitive를 공유하도록 추출
- 설정 검색 결과는 outer sidebar에서 바로 scope/section을 열고, 활성 section의 실제 본문 렌더링은 inner navigation + detail pane 조합이 담당하도록 책임을 분리

### Settings navigation list rhythm 정렬

- outer settings sidebar의 `시스템 설정`, `개인 설정` 항목을 기존 sidebar 문서 목록과 같은 row/list 스타일로 재정렬
- `SettingsPage` 내부 `SettingsNavigation` 도 같은 row/list rhythm을 사용하도록 맞춰, outer/inner navigation의 선택 상태와 hover 톤을 통일
- settings navigation 내부의 2줄 설명 문구는 제거하고, 설명 정보는 page header description에만 유지

### Settings typography token 정렬

- 설정 전용 frame / page / JSON surface 경로를 다시 점검해 공용 typography token 적용 여부를 확인
- 일반 settings UI는 기존 `text-body-sm`, `text-label-*`, `text-caption`, `text-badge` 토큰 구성을 유지하고, raw JSON editor는 `font-mono + text-code-block` 기준으로 정리
- 디자인 시스템 문서도 실제 DMS semantic typography token 목록 기준으로 갱신

### Settings navigation row rhythm 재정렬

- 사용자 피드백 기준으로 settings navigation을 다시 비교한 결과, 기존 문서 목록(FileTree)과 settings row 사이에 `gap/padding/font inheritance` 체감 차이가 남아 있음을 확인
- outer scope selector와 inner section navigation 모두 FileTree row와 같은 `font-sans`, `gap-1`, `px-2` 리듬으로 재정렬
- active/inactive 텍스트 색상도 row 내부 `span` 기준으로 다시 고정해 기존 문서 목록과 같은 시각적 밀도를 맞춤

### Settings navigation section 패턴 재정렬

- 추가 분석 결과, 차이의 핵심이 단순 font token보다 `Section 헤더 + 목록` 구조 패턴에 더 가깝다고 판단
- 2열 settings IA는 유지하되, outer sidebar와 inner navigation 모두 상단에 section-style header를 두고 그 아래 row list를 배치하는 구조로 재정렬
- inner navigation header에도 scope icon을 노출해 기존 sidebar 섹션 헤더와 같은 위계가 읽히도록 조정

### Settings navigation sidebar parity 보정

- 추가 스크린샷 비교 결과, settings navigation의 flat row가 실제 기준인 `FileTree` 보다 `OpenTabs`/`Bookmarks` 계열 row rhythm에 더 가깝다고 재판단
- outer scope selector와 inner section navigation 모두 `gap-2`, `px-3` 기준의 flat sidebar row spacing으로 재정렬
- `SettingsPage` 내부에서 좌측 navigation을 우측 detail card와 시각적으로 분리해, page 내부의 또 다른 sidebar rail처럼 읽히도록 보정
- 마지막으로 outer/inner navigation header 모두 실제 sidebar `Section` 컴포넌트를 재사용하도록 바꿔, section header 구조 자체의 drift를 제거

### Settings navigation flat list 공용화

- 사용자 피드백을 반영해 settings 메뉴는 flat IA 이므로 `Section` / collapse UI 자체가 불필요하다는 기준으로 다시 정리
- `layout/sidebar/FlatList.tsx` 에 `FlatList`, `FlatListItem` primitive를 추가해 `OpenTabs`, `Bookmarks`, settings outer scope menu, inner section navigation이 동일 row 컴포넌트를 공유하도록 통합
- settings 에서는 row rhythm만 공유하고, 실제 컨텐츠/행동은 settings 전용 props 와 slot 구조로 유지

### Settings flat row exact render 정렬

- 사용자 DevTools 비교 기준으로 settings label 이 16px, 기존 sidebar 기준 label 이 14px 로 다르게 렌더링되는 문제를 재확인
- `FlatListItem` 의 typography 적용을 wrapper 상속에서 실제 clickable element / label span 직접 적용 방식으로 변경
- trailing action wrapper 를 제거해 `OpenTabs`, `Bookmarks`, settings 메뉴가 동일 flat row DOM 구조를 공유하도록 정리

---

## 2026-03-31

### 문서/템플릿 저장 런타임 정렬

- 템플릿 저장을 `DocumentPage.handleSave` 공통 오케스트레이터로 재정렬해, 일반 문서와 동일한 저장 전처리와 저장 후처리를 수행하도록 수정
- 템플릿 저장 성공 시 editor runtime의 `markAsSaved()`를 공통 handler로 호출해 dirty baseline, 저장 버튼 상태, beforeunload 경고가 일반 문서 저장과 같은 기준으로 정리되도록 보강
- inline assistant의 템플릿 참조도 일반 참조 파일과 같은 규칙으로 사용 이력 추적, confirm 기반 soft-delete, restore, clear-all semantics를 따르도록 통합
- compose context 조립을 helper로 분리하고, 템플릿 참조 used tracking을 제목 매칭이 아닌 원본 `path/tempId` stable key 기준으로 전환
- 템플릿 저장 모델에 `currentTemplateId` 세션 상태를 추가해 첫 저장은 create, 이후 같은 세션 저장은 update로 동작하도록 정렬
- 문서명/템플릿명은 공통 display title 규칙을 사용하고, 유니크 보장은 파일 경로/템플릿 `id` 같은 내부 저장 식별자에서만 처리하도록 모델을 통일

---

## 2026-03-27

### 템플릿 전환 후속 개선

- PDF 다운로드의 print window feature string에서 `noopener,noreferrer`를 제거하고, 비어 있는 문서는 출력하지 않도록 guard toast를 추가
- 새 문서, 새 템플릿, AI 요약 생성 진입에서는 baseline snapshot이 없으므로 `이전보기` 버튼을 숨기도록 조정
- 템플릿 sidecar를 일반 문서 sidecar 기반으로 재구성해 `정보`, `태그`, `참조`, `댓글`, `템플릿 저장` 섹션을 유지하고 `요약`, `링크` 섹션은 제외
- 템플릿 sidecar의 정보 섹션에서 `수정자`, `수정일`, `수정 시간`, `줄 수`, `문자 수`, `단어 수`를 숨기고, 파일 섹션은 직접 첨부 없는 `참조` 섹션으로 전환
- 템플릿 저장 시 누락되어 있던 `tags`를 `templateApi.upsert` payload에 포함해 저장 후 재오픈 시 태그가 유지되도록 보정

### 템플릿 전환 pending 전달 안정화

- `/doc/new-template` 진입 시 템플릿 전환 pending을 destructive consume으로 즉시 삭제하지 않고, `getTemplateConversionPending + clearTemplateConversionPending` 계약으로 분리
- 개발 모드 strict mode remount에서도 새 템플릿 탭이 source document pending을 다시 읽어 `/api/templates/convert` SSE 요청을 정상 시작하도록 보정
- AI 템플릿 초안 생성 SSE가 실패하면 무음으로 빈 템플릿 상태로 돌아가지 않고 오류 toast를 표시하도록 수정

### 내보내기 UX + AI 스트리밍 자동 스크롤 정비

- viewer 헤더 `내보내기` 버튼을 텍스트 버튼에서 `Share` icon-only 트리거로 정리하고, 드롭다운 패널/hover 스타일을 문서 영역 TOC 패턴과 맞추도록 조정
- 페이지 헤더와 쉘 툴바에서 텍스트가 보이는 버튼/토글/드롭다운 항목의 타이포그래피를 `text-body-sm`로 통일하되, 채워진 헤더 액션 버튼은 `text-primary-foreground`로 가시성을 유지하도록 보정
- TOC/export 드롭다운 항목은 `text-body-sm font-normal`로 맞추고, TOC 레벨 차이는 들여쓰기와 색상만 유지하도록 정리
- `템플릿 전환` 클릭 후 참조 템플릿 조회 중에는 메뉴 항목이 아니라 export trigger 자체를 spinner 상태로 전환해, 메뉴가 닫힌 뒤에도 진행 중임을 인지할 수 있도록 변경
- 새 `/doc/new-template` 탭에서 AI 초안 생성이 시작되면 shell과 sidecar는 유지한 채, 본문 에디터 영역에만 반투명 overlay + 로딩 문구를 표시하도록 보강
- AI 스트리밍 자동 스크롤 정책을 `하단 근처(60px)일 때만 follow`로 통일하고, 사용자가 위로 읽는 중이면 추적을 멈췄다가 다시 하단 근처로 내려오면 재개하도록 정리
- 위 정책을 템플릿 변환, Doc Assist 작성, 플로팅 어시스턴트, AI 채팅 페이지에 공통 적용할 수 있도록 `useAutoScroll`과 CodeMirror `view.scrollDOM` 기반 near-bottom gating을 도입
- CodeMirror 에디터는 `view.scrollDOM` scroll listener로 `isNearBottomRef`를 추적하고, 스트리밍 delta마다 `scrollIntoView` 대신 RAF에서 `scrollTop = scrollHeight`를 직접 적용하도록 바꿔 빠른 전체 문서 교체 중에도 하단 follow가 끊기지 않게 수정

### 뷰어 헤더 `내보내기` 드롭다운 도입

- 기존 문서 편집 헤더의 `템플릿으로 저장` 토글 진입점을 제거하고, viewer 헤더 우측에 `내보내기` 드롭다운을 추가
- `내보내기`는 `템플릿 전환`, `마크다운 다운로드`, `PDF 다운로드`를 제공하며 viewer 모드에서만 노출
- `템플릿 전환`은 현재 탭 editor 진입 대신 고유 탭 ID를 가진 새 `/doc/new-template` 탭을 열고, 현재 문서의 markdown 원문을 `templateConversionPendingByTabId`로 전달하도록 변경
- 참조 템플릿이 있으면 목록 모달을 먼저 띄우고, 항목 선택 시 overwrite 없이 읽기 전용 `TemplatePreviewDialog`로 내용만 확인
- 새 탭 생성 실패 시 pending을 정리하고 일반화된 토스트를 표시하되, picker는 닫지 않아 재시도/취소가 가능하도록 처리
- `/doc/new-template`는 현재 탭 ID 기준으로 source document pending을 1회 소비하고, `useTemplateSaveFlow`는 `sourceDocument`가 있을 때 `originType='referenced'`와 AI 자동 변환을 수행
- PDF 다운로드는 앱 전체가 아니라 현재 문서 `htmlContent`만 별도 print window에 주입해 브라우저 인쇄 기반으로 처리

### AI 템플릿 변환 모드 + 템플릿 저장소 재정의

- 기존 문서 편집 헤더의 `템플릿으로 저장` 토글을 사이드카 전환용 상태가 아니라, 현재 문서를 AI로 템플릿화해 에디터 본문을 preview하는 모드로 재구성
- 토글 ON 시 현재 문서를 참조한 저장 템플릿이 있으면 공용 `EditorDialog` 기반 모달에서 목록을 보여주고, 없으면 즉시 `/api/templates/convert` SSE를 통해 AI 변환을 시작하도록 변경
- 같은 편집 세션 안에서 생성된 AI 템플릿 결과는 캐시 재사용하며, 토글 OFF 시 원본 본문과 원본 메타 draft를 함께 복원하도록 `useTemplateSaveFlow`와 `replaceLocalDocumentMetadata()` 계약을 추가
- 기존 템플릿 선택은 preview-only로 제한하고, 템플릿 저장 시에는 항상 `id`를 보내지 않아 overwrite가 구조적으로 일어나지 않도록 고정
- 템플릿 저장 경로를 `data/templates/referenced|generated/(global|personal)` 구조로 재정의하고, sidecar에 `originType`, `referenceDocuments`, `generation`, 공통 메타(`summary/tags/author/...`)를 함께 기록하도록 확장
- 현재 문서를 참조한 템플릿 조회를 위해 `/api/templates?sourceDocumentPath=...`와 `TemplateService.listByReferenceDocument()`를 추가하고, 응답에는 모달 미리보기를 위한 `content`를 포함
- `document-to-template` 전용 최소 AI task/profile 계층(`AiTaskRunner`, profile registry, file-based override, shared prompt blocks)을 도입하고, 기존 `docAssist` 프롬프트의 공용 블록을 서버 공용 AI 영역으로 분리
- 템플릿 저장의 최종 분기점은 `DocumentPage.handleSave`로 고정하고, `useEditorPersistence`는 다시 editor runtime save/cancel primitive만 담당하도록 역할을 축소
- 템플릿 모드에서는 신규 첨부/이미지 업로드를 지원하지 않으며, `saveTarget === 'template'`일 때는 `transformBeforeSave`를 호출하지 않도록 정책을 고정
- 템플릿 sidecar의 `author/lastModifiedBy`는 클라이언트가 아니라 서버 저장 계층에서 `요청 사용자 → git.author.name → 'Unknown'` 순서로 계산하도록 정리

---

## 2026-03-19

### Diff 모드 회귀 수정

- diff 모드에서 에디터를 제거하지 않고 숨긴 상태로 유지하도록 조정해, `이전보기` 진입 후 편집으로 돌아와도 저장 전 본문 draft가 그대로 남도록 수정
- AI 작성 후 태그/요약 추천 입력을 실제 적용 후 최종 본문 기준으로 통일해, 기존문서에서 완드 버튼과 같은 기준의 추천이 다시 표시되도록 복구
- 기존문서 AI 작성 시 문서명/파일경로 추천이 재실행되지 않도록 현재 분기를 재검증하고, 기존 `수정됨` 배지 및 sidecar의 soft delete/restore 동작은 유지
- 편집 모드 AI 작성 후 태그/요약/제목/경로 후처리가 request lifecycle 종료 전에 모두 완료되도록 순서를 고쳐, 기존문서/새문서/AI 요약 진입의 메타데이터 자동 추천 회귀를 복구
- diff 모드 진입 시 본문/메타데이터의 현재 draft snapshot을 고정해 SplitDiffViewer가 최신 수정본을 안정적으로 표시하고, active 상태에서는 dirty 플래그와 무관하게 이전보기 토글로 편집 모드 복귀가 가능하도록 수정
- doc-assist compose와 AI 요약 진입에서 본문 반영 시점을 태그/요약 자동 추천 완료와 맞춰, 에디터 spinner가 내려갈 때 본문과 사이드카 추천 결과가 함께 나타나도록 통합
- compose 후 자동 추천이 진행되는 동안 태그/요약 섹션의 완드 버튼도 동일한 spinner 상태로 표시해, 사이드카가 현재 AI 후처리 중임을 연속적으로 드러내도록 수정
- AI 작성 요청이 시작되는 즉시 태그/요약 섹션의 완드 버튼도 spinner 상태로 전환하도록 로딩 조건을 `isComposing || 자동추천중`으로 합성해, 본문 응답 대기 구간에도 사이드카가 함께 작업 중임을 보여주도록 보강
- inline compose에서 최종 본문을 계산하는 단계가 실제 삽입까지 수행하던 회귀를 수정해, 태그/요약 자동 추천과 케이스별 후처리가 모두 끝난 뒤에만 본문이 한 번 반영되도록 바로잡음
- 새문서에서는 AI 추천 전까지 정보 섹션의 문서명/문서 경로를 비워두고, 파일명 행은 제거했으며, AI 제목/경로 추천이 성공한 경우에만 저장 예정 preview를 표시하도록 fallback 노출을 차단
- 새문서 AI 작성 후 제목/경로 추천이 실패하면 정보를 숨기지 않고 정보 섹션에 추천 실패 상태를 명시적으로 보여주도록 바꿔, 기능 성공/실패를 사용자가 구분할 수 있게 조정
- `recommendTitleAndPath()` 응답 해석을 공통 helper로 통일해, 새문서 sidecar와 저장 경로 모달이 제목/문서 경로 추천 성공·실패를 동일한 기준으로 표시하도록 정렬
- `recommendTitleAndPath()` 성공 응답인데도 제목이 비어 들어오는 경우를 막기 위해, 서버 fallback 제목 규칙과 같은 본문 첫 유효 줄 기반 보정을 클라이언트 공통 helper에도 추가해 새문서 sidecar와 저장 경로 모달 모두 문서명 무표시 상태를 피하도록 보강
- 정보 섹션에 헤더 완드/로딩 상태와 제목·경로 제안 카드(적용/취소)를 추가하고, 저장 경로 모달의 AI 추천 UI는 제거해 제목/경로 추천 UX를 sidecar로 이동
- 정보 섹션의 문서명/문서 경로도 값 비교 기반 변경 하이라이트를 지원하도록 확장해, 새문서 적용값과 모달 직접 수정값 모두 붉은 변경 표시로 일관되게 렌더링

## 2026-03-16

### 변경 하이라이팅 시스템 (에디터 + 사이드카)

- **문자 수준 diff 하이라이팅** (`fast-diff` 라이브러리 도입)
  - 에디터: CodeMirror 확장으로 `originalContentFacet` + `changedLinesField` StateField 구현
  - 전체 문서 비교 (`fast-diff(original, current)`) — 줄 삽입/삭제 시에도 정확한 diff 표시
  - 추가 문자: `bg-destructive/10` 배경 하이라이트
  - 삭제 문자: `DeletedTextWidget` 인라인 위젯 (취소선 + 회색 + 배경)
- **DiffTextInput 공용 컴포넌트** (`components/common/DiffTextInput.tsx`)
  - textarea + fast-diff 오버레이 패턴 (투명 텍스트 + 뒤에 diff 렌더링)
  - 스크롤 동기화 (onScroll 핸들러로 scrollTop/scrollLeft 싱크)
  - `resizable` prop 지원 (세로 리사이즈)
  - 요약 섹션에서 사용 중, 향후 다른 textarea에서도 재사용 가능

### 소프트 삭제 + 되돌리기 (사이드카)

- **태그/URL/댓글 소프트 삭제**: 삭제 시 즉시 제거하지 않고 취소선 + 붉은 텍스트 + Undo2 아이콘 표시
  - `pendingDeletes` Set으로 삭제 상태 추적
  - 되돌리기 시 `onChange([...items, restoredItem])`으로 부모에 재추가
  - `ChipListSection`: `deletedChipIds`, `onChipRestore` props
  - `ActivityListSection`: `deletedItemIds`, `onItemRestore` props
  - `CommentsSection`: `onRestore` 콜백 + 로컬 `deletedComments` 캐시
- **신규/변경 항목 하이라이트**: `border-destructive/30 bg-destructive/5` 배경으로 표시

### AI 태그 추천 + 요약 생성 (사이드카)

- **WandButton**: 섹션 타이틀 오른쪽에 스파클 아이콘 버튼
  - 태그: AI 추출 → 점선 테두리 + Plus 아이콘으로 추천 표시, 사용자가 클릭하여 개별 추가
  - 요약: AI 생성 → 기존 요약 아래에 추천 표시, 추가/변경/취소 버튼으로 제어
- **API**: `docAssistApi.compose()` 사용, 태그는 JSON 파싱, 요약은 텍스트 직접 사용

### 사이드카 폰트 정규화

- 섹션 타이틀: `text-sm`(14px) + `font-medium` — 위계 최상위
- 콘텐츠: `text-xs`(12px) — 타이틀보다 작게
- 메타/보조: `text-xs`(12px) — 기존 `text-[10px]`/`text-[11px]` 비표준 크기 제거
- 요약 textarea: 세로 리사이즈 가능 (`resize-y`)

### 사이드카 문서정보 개선

- 수정일 → 최종 수정, 수정 시간 → 최종 수정 시간, 생성일 → 작성일, 생성 시간 → 작성 시간
- 에디터 모드에서 줄수/문자수/단어수 숨김 (저장 후 계산 방식)
- 새 문서 작성자 'Unknown' 기본 표시

### 사이드바 정규화

- Changes 상태 텍스트 `text-[10px]` → `text-xs` 정규화
- 푸터 `text-[10px]` → `text-xs` 정규화

### 새 문서 런처 페이지 (Obsidian 스타일)

- **NewDocumentLauncher** 신규 생성 (`components/pages/markdown/_components/NewDocumentLauncher.tsx`)
  - Header "새 도큐먼트" 클릭 시 새 탭에 Obsidian 스타일 런처 페이지 렌더링
  - 4가지 액션 링크: AI 요약, 위키 문서, 템플릿 문서, 닫기
- **진입점 경로 분기**: `/wiki/new` (런처), `/wiki/new-wiki`, `/wiki/new-template`, `/wiki/new-ai-summary`
- **new-doc.store.ts** 신규 생성: AI 요약 파일 데이터 전달용 transient Zustand 스토어
- **AI 요약 원클릭 플로우**: 파일 선택 → `docAssistApi.compose()` 자동 실행 → 에디터에 결과 바인딩
  - 로딩 스피너 표시 (AI 응답 대기 중)
  - 생성 직후 unsaved 상태로 표시
- **템플릿 토글 이동**: 새 문서 생성 모드에서 제거, 기존 문서 편집 모드에서만 표시
- **Header 단순화**: 드롭다운 메뉴 제거 → 단일 버튼으로 런처 탭 오픈
- **ContentArea 라우팅**: `/wiki/new*` prefix 매칭으로 모든 새 문서 경로 지원

## 2026-03-13

### 문서 저장 경로 설정 시스템 (SaveLocationDialog)

- **SaveLocationDialog 모달** 신규 생성 (`components/common/save-location/`)
  - OS 파일 선택기 형태: 문서명 입력 + 폴더 트리 + 자동 파일명 표시
  - `FolderPickerTree`: 디렉토리 전용 트리 선택 컴포넌트 (자체 expand/collapse 상태)
  - Radix Dialog 기반, 문서명/경로/파일명 실시간 미리보기
- **파일명 자동 채번**: nanoid 8자 기반 유니크 파일명 생성 (`lib/utils/generateFilename.ts`)
- **FileTree 문서명 표시**: `FileNode.title` 필드 추가, 서버에서 `.sidecar.json` title 반환, 사이드바에서 문서명 우선 표시
- **DocumentInfoSection 리팩토링**: 인라인 title 편집 제거 → 연필 버튼 클릭 시 SaveLocationDialog 모달 오픈
- **DocumentSidecar 통합**: `isEditingTitle`/`titleDraft` 상태 제거, SaveLocationDialog 연동 (title 변경 + 파일 이동)
- **Save Flow 리팩토링**: 새 문서 저장 시 SaveLocationDialog가 열려 사용자 확인 후 저장
- **TemplateSaveControls 정리**: 인라인 createPath input/경로 추천 버튼 제거 (모달로 이동)

### Sidecar 섹션 공통 컴포넌트 통합

- `SourceLinksSection` 편집 모드를 `ActivityListSection` 기반으로 통합 (기존 `EditableSourceLinks` 커스텀 UI 제거)
  - 편집 시 각 링크에 `actions`(삭제 아이콘) 추가, 하단에 URL 입력 필드를 `children`으로 배치
- `TagsSection` 편집 모드를 `ChipListSection` 기반으로 통합 (기존 `EditableTags` 커스텀 UI 제거)
  - 편집 시 `onChipRemove` 콜백으로 칩 삭제, 하단에 태그 입력 필드를 `children`으로 배치
- `ActivityListSection`에 `children` prop 추가 (리스트 하단 추가 콘텐츠 렌더링)
- `ChipListSection`에 `onChipRemove`, `children` prop 추가 (칩 삭제 버튼 + 하단 추가 콘텐츠)
- Dead Code 삭제: `EditableSourceLinks`, `EditableTags` (EditableFields.tsx)
- 결과: DocumentSidecar의 모든 섹션이 뷰어/에디터 양쪽에서 동일한 공통 컴포넌트를 사용

---

## 2026-03-12

### AskPage → ChatPage 리네이밍 + "AI 대화" 레이블 통일

- `AskPage` → `ChatPage`로 리네이밍 (파일명, 심볼, 경로)
- "Ask"는 일회성 질문을 암시하나 실제로는 세션 기반 대화 인터페이스
- UI 레이블을 "AI 어시스턴트"에서 **"AI 대화"**로 통일
- 내부 탭 경로 `/ai/ask` → `/ai/chat`으로 변경
- variant `'ask'` → `'chat'`으로 변경 (AiSidecar)
- 코드 15개 파일, 문서 4개 파일 일괄 변경

### ViewerPage → DocumentPage 리네이밍

- `ViewerPage` → `DocumentPage`로 리네이밍 (파일명, 인터페이스, 함수명, 훅)
- "Viewer" 접두사가 읽기 전용을 암시하나 실제로는 3가지 모드(viewer/editor/create) 처리
- 코드 7개 파일, 문서 7개 파일 일괄 변경

### DocPageTemplate → PageTemplate 리네이밍

- `DocPageTemplate` → `PageTemplate`으로 리네이밍 (파일명, 인터페이스, 함수명)
- "Doc" 접두사가 문서 전용을 암시하나 실제로는 범용 페이지 셸로 사용 (4곳 중 3곳이 비문서 페이지)
- 코드 9개 파일, 문서 7개 파일 일괄 변경

### 저장소 경로 보안 강화 + DMS 네이밍 정규화

- `server/services/storage/StorageAdapterService.ts`에 공통 containment 해석을 추가해 local open/upload 경로가 모두 `path.resolve` + `path.relative` 기반으로 base path 이탈을 차단하도록 정리
- `server/handlers/storage.handler.ts`, `/api/storage/open`에서 local file download 로직을 handler facade로 이동하고, 허용되지 않은 경로는 `403`, 존재하지 않는 파일은 `404`로 분기
- markdown document sidecar 하위 5개 컴포넌트 파일을 PascalCase로 정규화하고 연관 re-export/import 경로를 갱신
- editor core store와 AI search store 파일명을 각각 `editor-core.store.ts`, `ai-search.store.ts`로 정리하고 상태관리 문서를 현재 구현과 일치하도록 갱신
- `.github/scripts/check-patterns.js`가 `components/pages/**` 엔트리의 `{Feature}Page.tsx` 정본을 오탐하지 않도록 page entry 예외를 반영

---

## 2026-03-10

### 골든 이그잼플 운영 기준선 추가

- `docs/dms/guides/golden-example.md`를 추가해 레이어 판정, 파일 배치, 대표 예시 파일, 자동 검증 기준을 정본으로 고정
- `docs/dms/planning/prd-template.md`를 추가해 작업 요청 입력 형식을 표준화
- `apps/web/dms/scripts/validate-golden-example.mjs`를 추가하고 `pnpm -C apps/web/dms run check:golden-example`로 페이지 엔트리 네이밍, default export 금지, `common/index.ts` 배럴 제한, `common/page` 금지를 자동 검증
- `.codex/.github dms.instructions` 와 `dms-guard`를 새 기준에 맞춰 동기화

### `src/hooks/**` 안정화 정리

- `useEditor.ts`의 undo/redo history를 reducer 기반 단일 상태로 통합해 최대 history 크기 초과 시 인덱스 범위 오류가 나지 않도록 수정
- `useEditor.ts`의 미사용 `timestamp`와 외부 미사용 유틸 반환을 제거하고, 커서 복원은 `setTimeout(0)` 대신 layout effect 기반으로 정리
- `useOpenDocumentTab.ts`의 탭 ID를 `encodeURIComponent(path)` 기반으로 바꿔 경로 치환 충돌(`a/b.md` vs `a-b.md`)을 방지
- `useOpenTabWithConfirm.ts`의 Zustand 구독을 selector 기반으로 정리해 불필요한 전체 store 구독을 제거

### `src/lib/**` 경계 정리

- 미사용 루트 barrel(`src/lib/index.ts`)과 미사용 assistant formatter(`assistantTextFormat`)를 제거하고, dead export를 정리
- 마크다운 렌더링 유틸을 `src/lib/utils/markdown.ts`로 이동하면서 전역 `marked` 설정/카운터 상태를 제거해 순수 함수 형태로 정리
- assistant 전용 도우미를 `src/lib/assistant/`로 분리하고, 공용 상수는 `src/lib/constants/` 하위(`common`, `file`, `path`)로 재배치
- 서버 전용 경로 정규화 유틸을 `server/utils/pathUtils.ts`로 분리해 `Node path` 의존성이 클라이언트 `src/lib`에 남지 않도록 정리
- `errorUtils` 기본 로그 prefix를 `[DMS]`로 수정

### 설정 페이지 명명 정리 + stores 경계 보정

- 설정 페이지 엔트리를 `src/components/pages/settings/SettingsPage.tsx`로 정규화하고, import/라우팅 문서를 새 기준에 맞춰 정리
- `file.store.ts`가 `@/server/services`를 직접 참조하던 레이어 위반을 제거하고, 파일 트리 조회를 `filesApi.getFileTree()` 기반으로 통일
- `layout.store.ts`의 모듈 스코프 resize 리스너를 제거하고, viewport 동기화는 `useLayoutViewportSync()` 훅에서 React lifecycle로 처리

### `src/types/**` 공용 계약 정리

- `src/types`를 클라이언트-서버 공용 계약 중심으로 재정리하고, 파일 트리/문서 메타데이터/북마크 타입을 역할별 파일로 분리
- `layout.ts`, `sidebar.ts`에서 런타임 상수를 제거하고 레이아웃 상수는 `src/lib/constants/layout.ts`, 사이드바 표시 상수는 `components/layout/sidebar/constants.ts`로 이동
- `server/handlers/file.handler.ts`, `server/handlers/files.handler.ts`의 중복 타입 선언을 공용 계약으로 통합하고, 템플릿 저장소 내부 타입은 `server/services/template/types.ts`로 분리

### 템플릿 전용 저장 + 마크다운/사이드카 정본 전환

- 문서 편집 헤더에 `템플릿으로 저장` 토글을 추가하고, 활성화 시 위키 문서 대신 템플릿만 저장하도록 분기
- 템플릿 저장 메타데이터는 우측 사이드카에서 입력하고, 저장 시 해당 메타와 현재 마크다운 본문을 함께 사용
- 템플릿 저장소 정본을 `data/templates/**/*.md` + `.sidecar.json` 구조로 전환하고, 기존 `templates.json`은 레거시 마이그레이션 입력으로만 사용
- `/api/templates` 응답은 기존처럼 `content`를 제공하되, 내부 저장은 파일/사이드카 기반으로 읽어오도록 변경

### DMS 구조 리팩터링 1차 적용

- 홈 페이지 엔트리를 `DashboardPage.tsx` 로 표준화하고 단일 정본으로 정리
- 설정 페이지 구조를 정리하고, 네비게이션/설정 필드 목록/템플릿 섹션을 하위 컴포넌트로 분리
- `src/lib/utils/apiClient.ts`를 `src/lib/api/` 도메인별 모듈로 분리하고 기존 사용처 import를 새 경로로 전환
- `server/handlers/ai.handler.ts`를 facade로 축소하고 검색/질답/요약 로직을 `server/services/ai/` 하위 서비스로 분리

### 인라인 AI 작성 컨텍스트 강제화 + 문서 템플릿 단일 선택

- 에디터 인라인 AI 작성에서 요약 파일 첨부를 단순 참고가 아니라 필수 근거 컨텍스트로 승격
- 요약 파일이 첨부되면 현재 문서/선택 영역은 편집 맥락으로만 전달하고, 생성 내용은 첨부 컨텍스트 범위 안에서 작성하도록 프롬프트를 강화
- 문서 템플릿은 단일 선택만 허용하고, 선택 시 결과를 반드시 해당 템플릿 형식에 맞춰 생성하도록 프롬프트를 강화
- 이미 문서 템플릿이 선택된 상태에서 다른 템플릿을 고르면 교체 확인 다이얼로그를 통해 교체/유지 의도를 묻도록 변경
- 인라인 작성 `+` 메뉴에서 폴더 템플릿 노출과 선택을 제거하고, 문서 경로 추천은 활성 경로 또는 지시문 기반 기본 경로만 사용하도록 단순화
- 요약 첨부 연관성 경고 문구를 “품질 저하 가능성” 중심으로 정리
### AI 환경변수 템플릿 정리 + doc-assist 오류 상태 보정

- `apps/web/dms/.env.example`에서 실제 값/중복 키를 제거하고 `.env.local` 기준 템플릿으로 정리
- Azure OpenAI 예시 변수(`endpoint`, `deployment`, `embedding`, `api version`)를 가이드와 동일한 placeholder 형식으로 통일
- `/api/doc-assist`가 내부 AI/provider 오류를 모두 400으로 내리던 문제를 수정해, 입력 오류만 400으로 처리하고 나머지는 500으로 구분
- `/api/doc-assist`의 LLM 프롬프트 크기를 줄이고(현재 문서/템플릿/요약 첨부 상한 적용) 실패 시 입력 크기 기반 서버 로그를 남기도록 보강
- Azure provider를 deployment-based URL + `chat`/`embeddingModel` 호출로 정렬해 `API version not supported` 오류 가능성을 줄임
- 헤더 `새 도큐먼트` 액션을 드롭다운 없이 즉시 `/wiki/new`로 진입하는 직접 버튼으로 단순화
- AI 검색 페이지에서 초기 검색/재검색 대기 중에는 빈 결과 문구 대신 로딩 스피너를 우선 표시하도록 상태 분리
- AI 채팅 응답을 실제 Markdown 렌더링으로 전환하고, 답변은 자유형을 유지하되 요약/목록/근거 문서 섹션을 더 일관되게 유도하도록 프롬프트를 정리
- 문서 편집기에서 AI 작성 대기 중 삽입 위치 하이라이트에 로딩 스피너를 함께 표시하도록 보강
- 문서 편집기 슬래시 커맨드 패널이 툴바와 동일한 명령/아이콘 정의를 재사용하도록 정렬

---

## 2026-02-25

### 인라인 작성 적용 모드 정교화 + API 응답 포맷 정렬

- `/api/doc-assist` compose 응답에 `applyMode`(`replace-document|replace-selection|append`) 추가
- 지시어 기반 적용 분기 보강:
  - 선택 텍스트가 있으면 선택 치환
  - `추가/append/덧붙` 계열은 하단 추가
  - `전체 삭제/문서 비우기` 계열은 문서 전체 치환(빈 본문)
- Viewer 인라인 작성 상태를 전역 Assistant 상태와 분리:
  - 인라인 템플릿/요약첨부/연관성 경고를 페이지 로컬 상태로 관리
- `/api/doc-assist`, `/api/templates` 라우트 응답을 `success/data` 래핑 없이 데이터 본문 직렬화로 정렬
- 템플릿 저장소 시드 파일 추가:
  - `apps/web/dms/data/templates/templates.json`

---

## 2026-02-24

### AI 작성 구조 통합 + 템플릿/첨부/경로 추천 1차 반영

- `/ai/create` 페이지 제거, 새 문서/수정 화면 하단 인라인 AI 작성으로 통합
- 상단 `새 도큐먼트` 메뉴를 단일 진입(`문서 작성`)으로 정리
- Assistant `+` 메뉴 확장:
  - 문서 첨부
  - 문서 템플릿/폴더 템플릿 선택
  - 요약용 파일 멀티 첨부
- 인라인 작성 API 추가:
  - `/api/doc-assist` (`compose`, `recommendPath`)
- 템플릿 API 추가:
  - `/api/templates` (전역/개인 템플릿 CRUD)
- 생성 경로 UX 1차 반영:
  - 생성 모드에서 저장 경로 직접 입력
  - AI 경로 추천 버튼 제공
- 첨부 파일 연관성 경고 1차 반영:
  - 지시문 대비 연관성이 낮은 파일에 soft warning 표시

---

### 저장소/수집/딥리서치 1차 구현 반영

- 설정 스키마 확장:
  - `storage.defaultProvider`, `storage.local.*`, `storage.sharepoint.*`, `storage.nas.*`
  - `ingest.queuePath`, `ingest.autoPublish`, `ingest.maxConcurrentJobs`
- 서버 구현:
  - 저장소 어댑터 서비스 추가 (`Local/SharePoint/NAS`)
  - 수집 큐 서비스 추가 (`draft → pending_confirm → published`)
- API 추가:
  - `/api/storage/upload`, `/api/storage/open`
  - `/api/ingest/submit`, `/api/ingest/jobs`, `/api/ingest/jobs/:id/confirm`
- UI 반영:
  - Sidecar 첨부 카드에 `Open / URI 복사 / Resync` 액션 추가
  - Settings 페이지에 Storage/Ingest 설정 섹션 추가
- AI 모드 반영:
  - `/api/search`에 `contextMode(wiki|deep)`, `activeDocPath` 파라미터 반영
  - `/api/ask`에 JSON 모드(`stream=false`) 응답 추가 및 `citations/confidence` 확장

---

### 저장소/수집/세컨드브레인 운영 아키텍처 확정

- 저장소 어댑터 3종(Local/SharePoint/NAS) 동시 지원 방향 확정
- 기본 저장소 SharePoint + 문서/첨부별 오버라이드 허용 정책 확정
- 정본/첨부 수정 정책 확정:
  - DMS 내부 직접 편집 대신 원본 열기 후 사용자 직접 수정(권한 기반)
  - DMS는 열기/경로복사/재동기화 허브 기능 제공
- 자동 수집 플로우 확정:
  - DMS 수집공간, 네트워크 경로, Teams 챗봇 유입을 비동기 수집으로 통합
  - 요청자 컨펌 후에만 위키 게시
- AI 모드 분리 확정:
  - 기본 챗봇/검색은 위키 중심
  - 딥리서치는 세컨드브레인 UI 진입 시만 활성
  - 딥리서치 응답은 출처/신뢰도 필수
- 통합 아키텍처 정본 문서 추가:
  - `docs/dms/planning/storage-and-second-brain-architecture.md`

---

### 설정 페이지 표준 정렬 리디자인

- `SettingsPage`를 `PageTemplate` 기반으로 재구성하고, 설정 페이지는 `sidecarMode=\"hidden\"`으로 사이드카/토글을 비활성화
- `PageTemplate`에 `sidecarMode ('default' | 'custom' | 'hidden')`를 추가해 페이지별 사이드카 렌더링 정책을 명시적으로 제어
- 설정 항목 라벨을 사용자 친화형으로 정리하고, 기술 키(`git.*`)는 보조 표기로 분리
- 설정 입력 검증 강화:
  - 작성자 이름 필수
  - 작성자 이메일 필수 + 형식 검증
  - 상대 경로 입력 시 안내 배너 제공
- 저장 UX 개선:
  - 변경 항목 요약 표시
  - 경로 변경 시 파일 복사 옵션 배너 유지/정렬
  - 성공/오류 상태 배너를 DMS 테마로 통일
- 설정 페이지의 하드코딩 `blue-*` 스타일을 제거하고 `ssoo-*` 디자인 토큰 기반으로 정렬

---

## 2026-02-23

### DMS 문서 정본 단일화 + 위키 런타임 경로 분리

- DMS 문서 정본을 `docs/dms/`로 단일화
- 기존 `apps/web/dms/docs/` 문서 트리를 `docs/dms/`로 이관하고 레거시 문서는 `docs/dms/_archive/`로 이동
- 런타임 위키 자산을 `apps/web/dms/data/wiki/`로 분리
- 설정 기본 경로를 `data/wiki`로 변경 (`ConfigService`, Settings 설명 문구)
- 문서/규칙 참조 경로를 `docs/dms` 기준으로 전면 갱신

---

### AI 채팅 공통 컴포넌트화 + 세션 API 보강

- 플로팅 챗봇 패널과 `AI 질문` 페이지의 중복 UI를 공통 컴포넌트로 통합
  - `AssistantMessageList`, `AssistantComposer`, `AssistantSessionHistoryList` 신규 도입
  - 응답 텍스트 정리 로직(`assistantTextFormat`) 공통화
  - 포커스 이벤트 상수(`ASSISTANT_FOCUS_INPUT_EVENT`) 공용화
- 채팅 세션 저장 API(`/api/chat-sessions`) 입력 검증 강화
  - `clientId`, `sessionId` 형식 검증 추가
  - `title` 길이 제한, `messages` 개수/바이트 제한 추가
  - 세션 정렬 안정성 개선(`updatedAt` + `id` 타이브레이커)
- 사이드카 채팅 기록 목록 렌더링도 공통 세션 리스트 컴포넌트로 통합

---

### 전역 플로팅 AI 어시스턴트 도입

- 헤더의 질문 입력/질문-검색 전환 드롭다운 제거
- 우측 하단 플로팅 버튼 + 오버레이 챗 패널 전역 배치
- 챗 입력 의도 라우팅 추가: 질문은 `/api/ask`, 검색 요청은 `/api/search`
- 검색 결과 카드에서 파일 클릭 시 문서 탭(`/doc/...`) 직접 오픈
- 홈 대시보드의 `AI 질문` 카드 제거, `AI 검색` 카드만 유지
- 탭 라우팅에서 `/ai/ask` 매핑 제거 및 관련 레이아웃 타입 정리

---

### Azure OpenAI Entra 토큰 자동 갱신 적용

- `server/services/ai/provider.ts`에 Entra ID 토큰 자동 발급/갱신 로직 추가
- Managed Identity 우선, Service Principal(`AZURE_TENANT_ID/CLIENT_ID/CLIENT_SECRET`) 폴백 체인 구성
- Entra 토큰 실패 시 `AZURE_OPENAI_API_KEY` 경로로 호환 폴백 유지
- `/api/ask`, `/api/create` 경로에서 비동기 모델 초기화 방식 반영
- `.env.example`에 Entra/Managed Identity/OpenAI API version 변수 추가
- API 가이드에 `React -> Next API -> Azure OpenAI` 보안 구조 문서화

---

## 2026-02-10

### 문서형 레이아웃 표준화

- 문서 방향(세로/가로) 기준 폭 상수 정의 및 PageTemplate 기본 적용
- 마크다운/AI 페이지를 동일한 문서형 컨테이너 패턴으로 정렬
- AI 페이지 공통 셸 컴포넌트 도입
- PageTemplate 초기 레이아웃 측정 전 트랜지션 억제
- DocumentPage 뷰어 툴바의 임베디드 스타일을 이전 패딩 기준으로 복원
- 뷰어 툴바 컨테이너 배경/보더 투명 처리
- 뷰어 모드에서 PageTemplate 표면을 투명 처리하고 본문 박스만 유지
- 에디터 툴바 표면을 뷰어와 동일하게 투명 처리
- 마크다운 뷰어 페이지 파일명을 규칙에 맞게 변경 (DocumentPage)
- 에디터 모드에서도 PageTemplate 표면을 투명 처리하고 본문 박스만 유지
- ESLint flat config에서 Next preset 로딩 방식 수정

### 사이드카 편집 기능 개선

- 사이드카 섹션 접기/펼치기(CollapsibleSection) 적용
- 뷰어 모드에서 댓글 입력 지원 (Enter 전송)
- 빈 섹션 플레이스홀더 표시
- 작성자 기본값을 'Unknown'으로 변경

### 헤더 UserMenu 추가

- PMS 스타일 UserMenu 드롭다운 적용 (인증 미구현, 더미 데이터)
- 드롭다운 너비를 액션 영역에 맞춤 (ResizeObserver)

### 헤더/사이드바 드롭다운 보정

- 새 도큐먼트 모달을 버튼 하단 드롭다운 패널로 변경 (AI 작성/ UI 작성)
- 새 도큐먼트 드롭다운 폭을 버튼 너비와 동기화
- 헤더 AI 검색/사이드바 문서 타입 트리거에 텍스트 표시
- 헤더/사이드바 드롭다운 간격을 사용자 메뉴와 동일하게 통일

## 2026-02-09

### AI 질문/검색 구조 정리

- 상단 AI 진입점을 질문/검색 모드로 분리
- 질문/검색/AI 작성 페이지 추가 및 탭 라우팅 확장
- `/api/ask`, `/api/search` 기본 핸들러 추가
- AI 질문/검색/작성 페이지를 문서형 콘텐츠 폭(975px) 규칙으로 정렬

### 문서 메타데이터/사이드카 확장

- 마크다운과 동일 이름의 JSON 메타데이터 파일 자동 생성
- 사이드카에 첨부 파일 링크 표시 지원

### 디자인 문서 업데이트

- 문서형 콘텐츠 폭(975px) 규칙과 PageTemplate 적용 패턴 추가

## 2026-01-29 (계속)

### 종합 검증 및 분석

#### PMS-DMS 비교 분석 완료
- 분석 문서 작성: `docs/dms/_archive/architecture/pms-dms-comparison-analysis.md`
- 4가지 관점에서 종합 분석:
  1. 패키지 차이 분석
  2. 소스 디렉토리 구조 차이
  3. 앱 초기화 흐름 차이
  4. 코드 패턴/네이밍 룰 차이

#### 즉시 조치 항목 수정
| 항목 | 변경 전 | 변경 후 |
|------|---------|---------|
| package.json name | `markdown-wiki` | `web-dms` |
| dev 포트 | 기본(3000) | 3001 |
| lint 스크립트 | 없음 | `"lint": "next lint"` |
| Root Layout lang | `en` | `ko` |

#### 주요 발견 사항
- ✅ 최상위 디렉토리 구조 100% 일치
- ✅ Store 네이밍 컨벤션 통일 완료
- ✅ pageComponents 패턴 동일 구조
- ⚠️ 루트 컴포넌트 16개 파일 정리 필요 (DMS-REF-01 백로그 추가)

---

### Phase 5 완료: 라우트 정리 ✅

#### 루트 진입점 변경
- `/wiki` → `/` 메인 진입점 변경
- 브라우저 공개 URL: `/`
- HOME_TAB internal path: `/home`
- 문서 탭 경로: `/doc/{filePath}`

#### Middleware 추가
- 루트 고정 정책 적용: 내부 탭 경로 직접 접근 → `/` 리다이렉트
- 정적 파일 제외: `_next`, 확장자 있는 파일, `favicon.ico`

#### 최종 라우트 구조
```
src/app/
├── layout.tsx         # Root (Toaster)
└── (main)/
    ├── layout.tsx     # AppLayout
    └── page.tsx       # 루트 페이지 (/)
```

---

### Phase 4 완료: API 레이어 정리 ✅

- apiClient.ts 확장 (userApi, searchApi, uploadApi, aiApi)
- 직접 fetch 호출 제거 (7개 파일)
- AppLayout children prop 제거

---

### Phase 3 완료: PMS 패턴 동기화 ✅

- pageComponents 패턴 적용
- WikiHomePage, WikiViewerPage, AISearchPage 생성
- SidebarFileTree 단순화

---

## 2026-01-29

### Phase 3 시작: PMS 패턴 동기화 분석

#### 분석 완료
- PMS vs DMS 초기화 흐름 전체 비교 분석
- 핵심 차이점 식별:
  - ContentArea: PMS는 `pageComponents` 동적 로딩, DMS는 조건부 분기
  - 데이터 로딩: PMS는 페이지가 자체 로드, DMS는 loadFile() 호출 누락
- 필요한 페이지 컴포넌트 목록 정의

#### 문서 작성
- `docs/dms/explanation/architecture/app-initialization-flow.md` - Phase 3 상세 계획
- `docs/pms/explanation/architecture/app-initialization-flow.md` (모노레포 루트) - PMS 앱 초기화 흐름

#### 결정사항
- **Option A 채택**: PMS 패턴과 동기화 (일관성 및 통합 준비)
- 페이지 컴포넌트 생성 후 ContentArea 리팩토링 진행

#### 필요한 페이지 컴포넌트
| 컴포넌트 | 경로 | 우선순위 |
|----------|------|----------|
| `WikiHomePage` | `/wiki` | ⭐⭐⭐ |
| `WikiViewerPage` | `/wiki/:path` | ⭐⭐⭐ |
| `AISearchPage` | `/ai-search` | ⭐⭐ |

---

## 2026-01-28 (계속)

### 문서 - 정합성 보정 착수

- `docs/dms/AGENTS.md` 신규 작성 (인수인계 기준)
- `docs/dms/planning/verification-report.md` 정본 경로 및 표준 섹션 반영
- `docs/dms/explanation/architecture/package-spec.md` 의존성 목록 정합성 정리

### UI - 로딩 스피너 공통화

- `StateDisplay` 기준 Loader2 스피너 도입
- `ContentArea`, `PageTemplate`, `Header` 로딩 UI 통일
- AI 검색 버튼 로딩 스피너를 공통 컴포넌트로 교체
- 가이드 문서에 로딩 스피너 표준 추가

### 스타일 - Phase 2-H: PMS 디자인 시스템 통합 완료 ✅

**목표**: DMS 사이드바/레이아웃 스타일을 PMS 표준에 100% 맞춤

#### 커밋 이력

| 커밋 | 내용 |
|------|------|
| `7c21b48` | 사이드바 스타일 통일 (Search, OpenTabs, FileTree) |
| `ac9853e` | 타이포그래피 표준 적용 (heading, body, icon 유틸리티) |
| `4072ef4` | TreeComponent 아이콘 Lucide로 변경 |
| `45ae1fd` | 사이드바 구조 PMS 표준 적용 (8가지 항목) |
| `97cd55f` | SidebarFileTree PMS 스타일 재작성 |
| `a5f08ab` | PMS/DMS 사이드바 스타일 최종 통일 |

#### 주요 변경 사항

**1. 사이드바 구조 개편**

| 영역 | 변경 전 | 변경 후 |
|------|---------|---------|
| 로고 | DMS 아이콘 | W 아이콘 + "Wiki" 텍스트 (PMS 스타일) |
| 헤더 우측 | 문서 타입 드롭다운 (넓음) | 아이콘+쉐브론 컴팩트 드롭다운 |
| 검색란 | 단독 | 검색 + 새로고침 버튼 |
| 섹션 1 | 열린 문서 | **책갈피** (신규 추가) |
| 섹션 2 | 파일 탐색기 | 현재 열린 페이지 |
| 섹션 3 | - | 전체 파일 |
| 푸터 | 없음 | 카피라이트 (DMS v1.0.0 © 2026 LS Electric) |

**2. 신규 컴포넌트**

| 컴포넌트 | 경로 | 설명 |
|----------|------|------|
| `SidebarSection` | `layout/sidebar/SidebarSection.tsx` | 재사용 섹션 래퍼 (PMS 동일) |
| `SidebarBookmarks` | `layout/sidebar/SidebarBookmarks.tsx` | 책갈피 목록 (PMS 즐겨찾기 동일) |
| `ScrollArea` | `components/ui/scroll-area.tsx` | 커스텀 스크롤바 (PMS 복사) |

**3. Store 확장**

| Store | 추가 항목 |
|-------|----------|
| `tab-store` | `BookmarkItem` 타입, `addBookmark`, `removeBookmark`, `isBookmarked` |
| `layout-store` | `expandedFolders: Set<string>`, `toggleFolder`, `expandFolder`, `collapseFolder` |

**4. SidebarFileTree 재작성**

- ❌ 기존: `TreeComponent` 임포트 사용
- ✅ 신규: `FileTreeNode` 직접 구현 (PMS `MenuTreeNode` 스타일)
- 노드 스타일: `paddingLeft: 8 + level * 16`, `h-control-h`, 보더 없음

**5. PMS/DMS 스타일 통일 (양방향 수정)**

| 항목 | 통일된 값 | 수정 방향 |
|------|----------|:---------:|
| 헤더 높이 | `h-header-h` | DMS → PMS |
| 검색/섹션 보더 | `border-gray-200` | PMS → DMS |
| 스크롤 영역 | `<ScrollArea variant="sidebar">` | PMS → DMS |
| 검색 닫기 버튼 | `<X className="w-3.5 h-3.5">` | DMS → PMS |

#### 최종 일치율

| 구분 | 수정 전 | 수정 후 |
|:----:|:-------:|:-------:|
| 스타일 일치 | ~70% | **95%** |
| 의도적 차이 | 25% | 5% |
| 불일치 | 5% | **0%** |

---

### 리팩터링 - Phase 2-G: 컴포넌트 재분류 계획 수립 (진행 중)

**목표**: PMS 레이아웃 구조를 DMS에 적용하여 일관성 확보

#### ✅ Step 1-4: 레이아웃 컴포넌트 생성 완료

**생성된 컴포넌트:**
| 컴포넌트 | 경로 | 설명 |
|----------|------|------|
| `AppLayout` | `layout/AppLayout.tsx` | PMS 스타일 메인 레이아웃 |
| `Header` | `layout/Header.tsx` | AI 검색 드롭다운 + 새 도큐먼트 |
| `MainSidebar` | `layout/MainSidebar.tsx` | 문서 타입 전환 + 파일 검색 |
| `TabBar` | `layout/TabBar.tsx` | 문서 탭 관리 |
| `ContentArea` | `layout/ContentArea.tsx` | 탭별 콘텐츠 렌더링 |
| `SidebarSearch` | `layout/sidebar/SidebarSearch.tsx` | 파일 검색 |
| `SidebarOpenTabs` | `layout/sidebar/SidebarOpenTabs.tsx` | 열린 문서 목록 |
| `SidebarFileTree` | `layout/sidebar/SidebarFileTree.tsx` | 파일 트리 (TreeComponent 활용) |

**생성된 Store:**
| Store | 경로 | 설명 |
|-------|------|------|
| `tab-store` | `stores/tab-store.ts` | 탭 상태 관리 (persist) |
| `layout-store` | `stores/layout-store.ts` | 레이아웃 상태 (현재 구현은 디바이스 타입만 유지) |

**생성된 Type:**
| Type | 경로 | 내용 |
|------|------|------|
| `layout.ts` | `types/layout.ts` | TabItem, DocumentType 등 |

#### ✅ Step 6: 페이지 연결

- `(main)/layout.tsx` 생성 - AppLayout 적용
- `(main)/wiki/page.tsx` 수정 - WikiApp → WikiEditor 직접 렌더링

#### 레이아웃 구조 통일 (PMS와 동일)
```
┌───────────────────────────────────────────────────┐
│                    Header                          │
│  [AI검색(드롭다운)] [새 도큐먼트] [알림] [프로필]      │
├──────────┬────────────────────────────────────────┤
│          │              TabBar                     │
│ Sidebar  ├────────────────────────────────────────┤
│          │                                         │
│  ▼ 전환  │           ContentArea                   │
│  검색    │         (WikiEditor/Viewer)             │
│  탭목록  │                                         │
│  트리    │                                         │
└──────────┴────────────────────────────────────────┘
```

#### 주요 변경 계획
| 영역 | PMS | DMS 변경 |
|------|-----|----------|
| **헤더** | 통합검색(준비 중), 새 프로젝트 | **AI검색**(Gemini/RAG 드롭다운), 새 도큐먼트 |
| **사이드바 접기** | 접기/펼치기 버튼 | **문서 타입 전환** 드롭다운 (위키/시스템/블로그) |
| **검색** | 메뉴 검색 | **파일 검색** |
| **즐겨찾기** | 있음 | **제외** |
| **탭** | 페이지 탭 | **문서 탭** (신규) |
| **콘텐츠** | 동적 페이지 | WikiEditor/Viewer |

#### 컴포넌트 이동/생성 목록
- `WikiApp.tsx` → 삭제 (AppLayout으로 대체)
- `WikiSidebar.tsx` → 삭제 (MainSidebar로 대체)
- `TreeComponent.tsx` → `sidebar/SidebarFileTree.tsx`
- 신규: `AppLayout`, `Header`, `MainSidebar`, `TabBar`, `ContentArea`

---

## 2026-01-28

### 리팩터링 - Phase 2-F: Fluent UI 제거 완료 ✅

**목표**: DMS에서 Fluent UI 완전 제거 및 Tailwind CSS + Radix UI + Lucide 아이콘으로 통일

#### 제거된 패키지 (96개)
```bash
npm uninstall @fluentui/react @fluentui/react-components @fluentui/react-icons
```

#### 신규 추가 UI 컴포넌트 (8개)
| 컴포넌트 | 경로 | 설명 |
|----------|------|------|
| `Button` | `components/ui/button.tsx` | CVA 기반 (shadcn/ui 스타일) |
| `Card` | `components/ui/card.tsx` | Card, CardHeader, CardTitle, CardDescription, CardFooter |
| `Input` | `components/ui/input.tsx` | 네이티브 input 래퍼 |
| `Dialog` | `components/ui/dialog.tsx` | Radix Dialog + DialogSurface, DialogBody alias |
| `Dropdown` | `components/ui/dropdown.tsx` | Radix Dropdown + Fluent 호환 API |
| `Tooltip` | `components/ui/tooltip.tsx` | Radix Tooltip + SimpleTooltip |
| `Progress` | `components/ui/progress.tsx` | Radix Progress (ProgressBar alias) |
| `Spinner` | `components/ui/spinner.tsx` | SVG 스피너 |
| `Divider` | `components/ui/divider.tsx` | 구분선 (Separator alias) |
| `Menu` | `components/ui/menu.tsx` | Radix Context Menu |

#### 변환된 컴포넌트 (13개)
| 컴포넌트 | 주요 변경 |
|----------|----------|
| `EditorToolbar.tsx` | 18개 Fluent 아이콘 → Lucide |
| `WikiEditor.tsx` | Card, Button, Dialog, Tooltip → 로컬 UI |
| `WikiSidebar.tsx` | makeStyles/shorthands 제거, Menu → 네이티브 버튼 |
| `WikiApp.tsx` | Folder24Regular 등 → Lucide |
| `TextSearch.tsx` | Search24Regular 등 → Lucide |
| `ThemeToggle.tsx` | WeatherSunny/Moon → Sun/Moon |
| `CreateFileModal.tsx` | Card, Button, Input, Dropdown → 로컬 UI |
| `AIChat.tsx` | Input, Button, Card, Spinner → 로컬 UI |
| `FileUpload.tsx` | Card, ProgressBar, Spinner → 로컬 UI |
| `GeminiChat.tsx` | Card, Input, Button → 로컬 UI |
| `LinkModal.tsx` | variant="primary" → variant="default" |
| `SearchPanel.tsx` | Input, Button, Card, Spinner → 로컬 UI |
| `TreeComponent.tsx` | Button props 수정 (size="sm", variant="ghost") |

#### Radix UI 패키지 추가 (6개)
- `@radix-ui/react-tooltip`
- `@radix-ui/react-dialog`
- `@radix-ui/react-dropdown-menu`
- `@radix-ui/react-progress`
- `@radix-ui/react-context-menu`
- `@radix-ui/react-slot`

#### Button 컴포넌트 API 변경
| 기존 (Fluent UI) | 신규 (shadcn/ui 스타일) |
|------------------|-------------------------|
| `appearance="primary"` | `variant="default"` |
| `appearance="outline"` | `variant="outline"` |
| `appearance="subtle"` | `variant="ghost"` |
| `size="small"` | `size="sm"` |

#### layout.tsx 변경
- `FluentProvider` 제거
- `webLightTheme` import 제거

---

## 2026-01-27

### 문서

- **문서 구조 개편**: PMS 양식에 맞춰 문서 체계 재구성
  - `development/` 하위에 architecture/, domain/, design/, guides/, planning/ 생성
  - 기존 문서 재배치 및 신규 문서 작성
- **정합성 검증 완료**: 실제 코드와 문서 100% 일치 확인
  - Hooks: 9개 (라인 수 검증)
  - Components: 35개
  - API: 19개

### 이동된 문서

| 기존 위치 | 새 위치 |
|----------|---------|
| `apps/web/dms/docs/explanation/architecture/tech-stack.md` | `docs/dms/explanation/architecture/tech-stack.md` |
| `apps/web/dms/docs/explanation/architecture/package-spec.md` | `docs/dms/explanation/architecture/package-spec.md` |

---

## 2026-01-21

### 문서

- DMS 문서 구조 정리 계획 초안 작성
- 위키 통합 계획 문서 추가
- TypeDoc/Storybook 역할 정리

---

## 변경 유형 범례

| 태그 | 설명 |
|------|------|
| 기능 | 새로운 기능 추가 |
| 수정 | 버그 수정 |
| 리팩터링 | 코드 구조 개선 |
| 문서 | 문서화 작업 |
| 설정 | 설정 파일 변경 |
| 스타일 | UI/UX 개선 |

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-06-04 | 편집 복구 one-shot 보정 및 협업 구독 경합 보강. 새로고침 복구 플래그가 편집종료 이후 다시 편집 상태로 되돌리는 경로를 차단하고, 문서 협업 구독 이벤트에 중복 방지 ID와 다음 tick 재시도를 추가해 편집 진입 상태 전파 누락 가능성을 줄임 |
| 2026-06-04 | 편집 중 새로고침 복구 정책 적용. 편집 중이던 문서 탭은 새로고침 후에도 편집 모드와 soft lock 세션을 유지하고, 미저장 본문 초안을 사용자/탭/문서 기준 세션 저장소에서 복구하도록 보강 |
| 2026-06-04 | soft lock 새로고침 소유권 안정화. 문서별 협업 세션을 로그인 사용자와 탭 기준으로 브라우저 세션 저장소에 고정해, 새로고침 후 자기 편집 잠금을 타인 잠금으로 오인해 양쪽 모두 해제 요청 상태가 되는 경로를 차단 |
| 2026-06-04 | AI 대화 메시지 액션 UX 보강. 사용자 메시지의 복사/재전송 액션을 버블 아래로 이동하고 AI 응답 복사 버튼을 추가. 채팅 기록은 로그인 사용자 기준 DB 자동 저장/조회 구조로 전환하고 수동 저장 아이콘 제거 |
| 2026-06-04 | 댓글 패널과 AI 대화 화면의 최신 위치 자동 추적 UX를 보강. 하단 근처일 때만 새 댓글/스트리밍 응답을 따라가고, 사용자가 위쪽을 보고 있으면 위치를 유지하며 최신 위치 이동 버튼을 표시하도록 공용 훅과 버튼을 적용 |
| 2026-04-17 | 문서 레포 3개 이슈(정본 정책, 원격 push blocker, detach 검증)를 `document-repo-three-issue-status.md`로 정리하고 남은 핵심 이슈를 push 정책/권한 문제로 축소 |
| 2026-04-17 | 외부 문서 Git working tree 구조에서 파일 CRUD 이후 Git sync/publish 경계를 정리한 `document-repo-git-sync-pattern.md` 를 추가하고, canonical branch `master` 와 원격 초기 push 완료 상태를 source-of-truth policy 에 반영 |
| 2026-04-17 | 동시 편집 위험, dirty tree 장기화 방지, 사용자별 Git attribution 요구를 반영한 `document-repo-concurrency-autopublish-pattern.md` 를 추가하고, auto publish queue / sync-blocked / per-user commit author 기준선을 정의 |
| 2026-04-17 | DMS에 collaboration foundation 1차 슬라이스를 구현해 `/dms/collaboration` presence snapshot API, file/content mutation 후 auto publish enqueue, per-user commit footer, `DocumentPage` presence/publish banner를 추가하고 다음 구현 단계를 `presence-first-save-system-implementation-plan.md` 로 정리 |
| 2026-04-17 | collaboration 2차 슬라이스로 publish 상태/soft lock 영속화(`.dms-collaboration-state.json`), `/dms/collaboration/takeover`, `DocumentPage` soft lock owner 표시 및 takeover action 을 추가 |
| 2026-04-17 | collaboration 3차 슬라이스로 change-set(`operationType`, `affectedPaths`)와 git sync detail을 publish 상태에 포함하고, `/dms/collaboration/refresh`, `/dms/collaboration/retry-publish`, `DocumentPage` refresh/retry UX를 추가 |
| 2026-04-17 | collaboration marker를 본문 상단 배너에서 `DocumentSidecar` 패널로 이동하고, asset 업로드(attachment/image/reference)도 문서 기준 change-set publish enqueue에 포함되도록 정리 |
| 2026-04-17 | 오늘 세션의 DMS 저장/협업 체계 작업 전체를 `2026-04-17-save-collaboration-wrapup.md` 로 마감 정리 |
| 2026-04-17 | `DocumentPage` 의 empty-interface lint error 를 제거해 `build:web-dms` 를 복구하고, `verify:access-dms` probe fixture 에 runtime persona explicit read grant 를 부여하며 cleanup 순서를 asset-first 로 조정해 fixture-driven DMS verification 이 다시 green 이 되도록 보정 |
| 2026-02-24 | Codex 품질 게이트 엄격 모드 적용에 맞춰 문서 메타 섹션 보강 |
