# SNS 공용 UX 조사·설계·검수 대장

> 2026-11-26. [승인된 세 앱 작업 지시](../../common/explanation/architecture/2026-11-26-pms-bms-sns-ux-rollout.md)에 따른 SNS 담당 산출물이다. 현재 **승인된 SNS 문제 보완의 구현·격리 후보 검수를 마쳤고 최종 통합 인수를 기다리는 상태**다. 전체 기존 기능의 모든 상태를 검수 완료했다는 의미는 아니다. Admin 조율에서 S-U01~09/11~13의 SNS 소비·서버 입력 검증 소유를 확정했다. 공용 editor-exit/web-auth는 조율 담당 단일 소유이며 S-U10 커서는 실제 재현·설계 승인 후 구현했고, S-U14 삭제 수명은 후속 실재현·독립리뷰와 후보5 수신자별 SSE 검수를 반영했다.

## 기준선과 조사 방법

- 최신 BMS 경로 및 실제 DB28을 기준으로 한다. 시작 시 `ssoo_dev._prisma_migrations`의 완료·미롤백 28개를 읽기 전용으로 확인했다. 이전 DB26 QA나 CRM 경로로 되돌리지 않는다.
- 실행본: SNS `3c1fbf9db93b382dac214cd4e605103b4245952ed8b821a2b32c68f6b5aaf019`, 서버 `f5e6c3f2962e8a6f594a5f3f03a78b58b2c45e067ae385438a040cb9f692a259`; Admin/BMS/PMS/DMS/SNS 및 서버 healthy 확인.
- 소스 기준: Git HEAD `bb7838558d8809932141320ec8818906e7b1933a` 위 기존 dirty 작업본. SNS 웹 102파일, SNS 서버 57파일, web-auth 48파일, web-shell 91파일, web-ui 20파일을 SHA-256으로 고정했다. 파일 수를 화면/프로그램/시나리오 수로 해석하지 않는다.
- 정본 증거: `output/playwright/sns-ux-patterns-20261126/`. `source-before.json`, 기본 route 조사 JSON/로그와 원본 PNG, 후속 내부 상태·동선 재현을 구분한다.
- 실제 3004/4000에 정상 로그인했다. 초기 조사는 조회와 저장 없는 초안 조작만 수행한다. 저장·삭제·지연·실패 주입과 일반 사용자 권한 fixture는 최신 DB28 복제 환경에서 별도 검증할 계획이다.
- `codex:preflight` 시작 검사 통과: `/tmp/sns-ux-20261126-preflight.log`. 공용 탭의 `dirty/busy`, pane별 query/view, 필드/확인창 계약을 읽었다.
- 최초 route 배치의 resize 직후 캡처는 CSS 전환 중 너비를 기록했다. 설정에는 중첩 main landmark가 있어 단일 main 선택도 실패했다. 이 배치 원본은 `routes-before.*`에 보존하며 사용성 통과 근거로 사용하지 않는다. 전환 완료·실제 본문 폭 확인과 외곽 main 지정 후 `routes-settled-before.*`의 12 route 변형 × PC/390px/낮은 높이 = 36개 기본 상태를 재캡처했다. 기본 배치 API/console 오류 0이며 내부 상태·쓰기·권한 전수 통과를 뜻하지 않는다.

## 화면·상태·연결 전수 목록

아래는 조사 대상 목록이며 모든 항목의 실화면 통과 선언이 아니다. 상태별 증거와 미검증 사유를 후속 갱신한다. `실행`은 읽기 실화면, `코드`는 분기/계약 확인, `예정`은 현재 데이터만으로 재현하지 않은 항목이다.

| 범위 | 화면·내부 상태·동선 | 데이터·변경 소유 | 현재 조사 |
|---|---|---|---|
| 피드 | 초기/목록/추가 조회, 프로필·게시판·저장·검색 연결, 사이드바 접기/모바일 | SNS feed/profile | 기본 실행, 대량 목록·위치 복귀 예정 |
| 게시물 작성 | 접힘/확장, 전체·조직·팔로워·본인 공개, 조직 선택, 취소/폐기, 헤더 작성 진입 | SNS post | 코드, 본문 취소 확인·레이블 누락 실제 재현 |
| 첨부 | 링크 주소/오류/취소, 사진 선택·미리보기·제거·형식/개수/용량 오류, ambiguous retry | SNS post/images | 코드, 저장 없는 선택 및 격리 업로드 예정 |
| 게시물 상세 | 본문/수정/삭제 확인, 게시판·저장·피드·프로필 복귀, 존재하지 않음/열람 제한 | SNS post/access | 기본 실행, 수정 초안 resize 보존·삭제 확인 취소 실행 |
| 댓글 | 열기/접기, 목록/작성자/빈 상태, 입력·실패·재시도·등록 | SNS comment | 초안 접기/탭 왕복 보존 실행, 격리 저장 예정 |
| 반응·저장 | 좋아요/취소, 저장/해제, 처리 중·실패 복구 | SNS feed | 코드, 격리 변경 예정 |
| 링크 공유·이미지 열람 | 공유 URL/복사·수동 복구, 이미지 조회·확대·실패·재시도 | SNS post + 브라우저 | 링크 공유창 PC/390 실행, 이미지 fixture 필요 |
| 개별 공유 | 신청·대기·현재 승인·지난 기록, 승인/반려/철회/회수, 기한·사유·변경 영향 | SNS post-access | 기본 빈 상태 실행, 역할/만료 fixture 예정 |
| 게시판 목록 | 5개 실제 게시판, 타입/정보, 페이지 조건, 생성 | SNS board | 목록 실행, 유형만 변경 후 취소 유실 재현, 다량 복귀 조건 예정 |
| 게시판 상세 | 현재 게시판 이름·설명, 작성/목록/추가 조회, 목록 복귀, 비활성/없음 | SNS board/post | 빈 게시판 실행, 대량/실패 fixture 예정 |
| 저장 목록 | 현재 열람 가능한 저장 목록, 빈 상태·추가 조회·상세 복귀 | SNS feed | 현재 0건 실행, 저장 fixture 예정 |
| 전문가 검색 | 초기/검색어/분류/결과/0건/페이지/프로필 이동·복귀·reload | SNS skill/profile | 초기·Dev 결과·0건 실행, 미적용 검색어가 분류 클릭으로 적용됨 재현 |
| 통합 검색 | header 진입/직접 링크/검색 결과/필터/미리보기/소유 앱 이동 | 공용 search + SNS adapter | RAG 검색 SNS1/DMS1 결과 실행, 미리보기/왕복 추가 예정 |
| 기술 관리 | 카탈로그/생성/분류·설명/실패/프로필 연결 | SNS skill | 목록 실행, 분류만 변경 후 탭 닫기 유실 재현, 격리 생성 예정 |
| 본인 프로필 | 게시물/소개 보기·URL, 기본 정보 편집·저장·취소, 기술 추가/제거, 경력 생성/수정/삭제 | web-auth 표면 + SNS profile | 소개/기술 추가 선택/보기 왕복 보존/경력 폐기/기본 편집 PC390 실행 |
| 타인 프로필 | 기본 정보/게시물/소개, 팔로우·해제/실패, 게시물 상세 복귀 | web-auth 표면 + SNS profile/follow | 실제 사용자3 실행, 변경 fixture 예정 |
| 개인 설정 | 계정·프로필 전체 저장, 섹션 색인, 비밀번호 개별 변경, 초안·오류·재조회 | web-auth + common account/SNS profile | 색인/비밀번호 영역 PC390 실행, 변경·실패 격리 예정 |
| shell | 모바일 메뉴/고정 메뉴 검색/탭/사용자 메뉴/알림 필터/이동, 한도·처리 중·이탈 보호 | web-shell/web-auth + SNS adapter | 코드/기본 실행, SNS 연결 회귀 예정 |
| 공개·복구 | 로그인·비밀번호 재설정·서비스 복귀·앱 접근 제한·not-found/error boundaries | web-auth/web-shell | 로그인 실행, 나머지 예정 |
| 호환·재진입 | `/profile/me`, `/profile/:id`, `/settings`, canonical `__user`, query/reload/닫힌 탭 복원 | web-auth + SNS registry | 코드, 연결 검수 예정 |

## 문제 대장

P0는 입력·대상·결과 신뢰성, P1은 주 작업·문맥·일관된 상태 판단, P2는 표현 밀도다. 아직 실제 재현되지 않은 코드는 가설로 명시한다. 모두 조사 시작 시 존재한 상태이며 이번 제품 회귀로 분류하지 않는다.

| ID | 화면·상태·동선 | 사용자 작업·대상 | 문제·영향 | 재현·코드 근거 | 원인 | 우선순위 | 수정 소유 | 공용 패턴 | 회귀 시나리오 | 상태·증거 |
|---|---|---|---|---|---|---|---|---|---|---|
| S-U01 | 작성/게시판 생성/기술 등록 pending | 저장 중인 대상 보존 | 공용 busy 미연결로 저장 중 탭 닫기·재생성이 가능한지 확인 필요 | ComposeBox:65, CreateBoardDialog:28, SkillsPage:18이 dirty만 등록 | 기존 공용 기능 연결 누락 | P0 | SNS | useSsooUnsavedChanges(dirty,busy) | 격리 응답 지연→닫기/새로고침/보기 전환 차단→완료 | 실제 pending 탭 닫기에서 처리중 차단 대신 미저장 폐기 확인, `qa-compose-pending-before-r2.json` |
| S-U02 | 삭제·폐기 확인 | 결과를 알고 실행 | 삭제·입력 폐기가 같은 '계속 진행' 실행 언어 사용 | PostDetailPage:34 및 SNS confirm(string), profile-expertise | 구조화 확인 계약 미사용 | P1 | SNS, web-auth는 조율 | WorkspaceConfirmation | 삭제·취소·폐기의 실제 동사/대상·초점 복귀 | 실제 확인: `behavior-before.json`, `substates-before-r3.json` |
| S-U03 | 새 게시물 입력 | 글을 작성하고 공개 범위 판단 | 본문에 영구 레이블이 없고 필수/길이 조건을 placeholder·비활성 버튼에서 추론 | ComposeBox Textarea는 placeholder만, maxLength 없음 | 공용 Field 연결 누락 | P1 | SNS | SsooField + 도메인 검증 | PC390·키보드·20,000자 경계·조직 미선택 | 실제 DOM: `behavior-before.json`의 aria/label 없음·maxLength -1 |
| S-U04 | 게시판 생성/기술 등록의 선택값만 변경 | 유형·분류 초안 보존 | dirty가 텍스트만 계산해 유형/분류만 바꾸면 보호되지 않음 | CreateBoardDialog dirty, SkillsPage dirty | 기준선 전체 미비교 | P0 | SNS | 도메인 baseline + 공용 dirty | 선택값만 변경→닫기/새로고침→보존/명시 폐기 | 실제 재현: 유형 qna→취소→general; 기술 design→탭 닫기→language, `behavior-before.json` |
| S-U05 | 첨부/공유/이미지 팝업 | 좁은 화면의 입력·닫기·복귀 | raw DialogContent와 앱별 max-height/scroll recipe 사용 | AttachLinkButton, SharePostButton, PostImages | 공용 dialog 목적별 조립 미연결 | P1 | SNS, 공용 누락은 조율 | SsooWorkspaceDialogContent | PC/390/낮은 높이·하단·Escape·초점 | 코드 확인 |
| S-U06 | 전문가 조건 변경 | 조회에 쓰인 조건 이해 | 분류 버튼이 아직 적용하지 않은 검색어도 즉시 적용 | SearchPage submit(index)에서 query.trim | 조건 적용 방식 혼재 | P1 | SNS | 공용 Filters + pane query | 입력만 변경→분류→검색·URL·reload 의미 일치 | 실제 재현: q=Dev에서 Admin만 입력→프로그래밍 클릭→q=Admin 적용, `behavior-before.json` |
| S-U07 | 게시판 목록→상세→복귀 | 원래 페이지와 대상 재확인 | 상세 진입/복귀가 page 조건을 버림 | BoardListPage href, BoardDetailPage /board 고정 | return 문맥 미연결 | P1 | SNS | ProgramLink + pane query | 2페이지→상세→복귀/reload/MDI 동일조건 | 코드 확인, 다량 fixture 필요 |
| S-U08 | 피드에서 게시판 글 상세 | 원래 피드로 복귀 | from=/가 허용 정규식에 없어 boardId가 있으면 게시판으로 복귀 | PostDetailPage back 결정 | 복귀 경로 검증 누락 | P1 | SNS | 도메인 안전한 return path | 피드/게시판/저장/프로필 4종 왕복 | 실제900001 로딩 완료 후 `/board/4` 복귀 표시, `settled-post-mobile.png`·`substates-before-r3.json` |
| S-U09 | 게시판·기술·저장 본문 | 대상·목록 하단 접근 | 피드와 독립 목록/폼이 모두 scrollBody이며 공용 본문 유형 inventory 미적용 | 각 Page/Collection 조립 | 본문 유형 연결 미정 | P1 | SNS, recipe 공용 소유 조율 | activity / Collection workspace / Section scroll | 정상·0건·소량·대량 PC390/낮은높이 하단 | 육안 조사 중 |
| S-U10 | 피드 커서 추가 조회 | 모든 게시물을 중복/누락 없이 조회 | 정렬 createdAt desc와 cursor id lt가 서로 다른 기준 | FeedService getTimeline | 도메인 커서 계약 불일치 가능 | P0 | SNS 서버, 조율 필요 | 도메인 조회 계약 | ID·createdAt 역순 및 동시각 fixture→추가조회 일치 | 실제 재현: QA6게시물에서 A,C→A,B 후 종료, 3고유/6대상. `qa-cursor-read-before.json` |

| S-U11 | 링크 첨부 팝업 닫기 | 작성하던 URL 보존 | Escape로 닫으면 확인 없이 URL이 유실됨 | 실제 URL 입력→Escape→재열기 빈 값 | 하위 편집창 종료 보호 누락 | P0 | SNS, editor-exit는 Admin 공용 소유 조율 | 공용 editor-exit + 별도 하위 baseline | Escape/X/바깥/취소·확인 취소·부모 본문/이미지 보존 | `behavior-before.json`, 재현됨 |
| S-U12 | 기술 카탈로그 모바일 첫 화면 | 기존 기술을 찾고 필요할 때 등록 | 빈 등록 폼이 목록보다 먼저 큰 영역을 차지해 첫 기술이 화면 하단에 위치 | 실제390px 원본: 등록 폼 뒤 카탈로그 시작 | 보조 등록 폼/주 목록 배치 미분리 | P1 | SNS | Collection + Disclosure/명시적 기술 등록 동사 | 목록 대상·분류·등록 동선 모두 유지, 입력 중 접기 보호 | `settled-skills-mobile.png`, 육안 확인 |

| S-U13 | 잘못된 게시판·프로필 ID 직접 링크 | 잘못된 주소에서 복구 | 문자 ID가 500 서버 오류와 재시도로 안내됨 | `/board/not-an-id`, `/__user/profile/not-an-id` 실제500; controller BigInt 직접 변환 | 입력 ID 계약 연결 누락 | P1 | SNS server, 조율 필요 | 기존 ID 검증 pipe + 공용 오류 | 숫자 미존재404/문자400/범위초과400/실제403, 다른 대상 표시 금지 | `invalid-targets-before.json` 재현, 정상대상 대체 없음 |
| S-U14 | 게시물 삭제·동일 대상 열린 탭 | 삭제 결과와 기존 초안 보존 | 삭제확정 후 상세/공유/이미지 재조회404, 다른 탭 작업과 경합 | 후보1 삭제900014 실제404, query enabled와 전체invalidate | 삭제 수명 미연결 | P0 | SNS 조회 hook·소비 | 기존 Query/Mutation cache + 공용 busy | 두탭pending·실패초안/최초GET복구·GC후삭제유지·다른대상·직접URL404 | 계약8건·후보2 최초GET 복구/실제GC 검수, 후보4 pending/실패초안·삭제 후 첫/뒤페이지503·늦은옛응답 통과. 후보5 수신자별SSE/공용프로필 PC390 후속 통과. 전체 기존 기능 상태와 최종 통합은 별도 |

## 실제 조사 결과와 준비 실패 구분

- `behavior-before.json`은 저장 없는 조작 8건이다. 게시판 유형/기술 분류/링크 URL 초안 유실, 일반 확인 문구, 레이블 누락, 전문가 조건 혼합 적용을 확인했다. 첫 피드 복귀 관측은 데이터 도착 전이므로 확정 근거에서 제외하고, 로딩 완료된 상세 캡처와 후속 내부 상태 텍스트로 `/board/4` 대체를 확인했다.
- `substates-before-r3.json`은 PC/390px의 상세 수정·댓글·공유, 프로필 소개·기술 추가·경력 추가·기본 편집, 설정 색인 조작과 보존 판정 20개 기록이다. 게시물 수정 resize, 댓글 탭 왕복, 프로필 기술 선택의 내부 보기 왕복 보존을 확인했다. 저장/실패/권한 검수는 포함하지 않는다.
- `substates-before.log`는 모달 밖 header가 aria-hidden인 상태의 locator 준비 실패다. `substates-before-r2.log`는 탭 이동 완료를 기다리지 않은 자동화 실패다. 두 원본을 유지하고 이동 URL/본문 도착 대기 후 r3를 수행했다. 이를 제품 결함으로 세지 않는다.
- `settled-review-*.png`는 검토용 축소 묶음이다. 원본 `settled-*.png` 및 내부 상태 원본을 최종 시각 판단 기준으로 한다. 묶음에 포함된 비-settled 초기 프로필 캡처는 최신 기본 화면 근거가 아니다.
- 게시판/저장 목록의 데이터 부족, 이미지 미첨부, 개별 공유 이력 0건은 미검증이다. 빈 화면 넘침 0을 대량/실패/모바일 완료로 확대하지 않는다.

## 공용 편집 종료 계약 소비 명세

Admin 조율에 대표 다섯 곳을 제출했다. 공용 editor-exit 구현은 Admin 단일 소유로 조율 중이며 제품 소비 수정은 아직 하지 않았다.

| 소비처 | dirty 기준선 / busy 소유 | 종료 요청 | 성공·실패 및 회귀 요구 |
|---|---|---|---|
| CreateBoardDialog | code/name/description/type 전체 / create pending | X, Escape, 바깥, 취소, MDI 닫기·reload | 타입만 바뀌어도 보호, 성공 대상 확인 후 앱 reset/close, 실패 입력 유지 |
| PostEditor | 진입 시 대상 게시물의 전체 편집 필드 / update pending | X, Escape, 바깥, 취소, 대상·탭 교체 | 확인 전후 busy/대상 재검사, 취소 초점 복귀, 저장 성공한 동일 대상만 기준선 수락 |
| ComposeBox | 본문/이미지/scope/org의 실제 기본값 / post 및 이미지 업로드 pending·ambiguous retry | 취소/접기, MDI 닫기·reload, 대상 이동 | 업로드 진행·재시도 보호, 서버 결과가 현재 요청/초안과 일치할 때만 reset, 실패·중간 업로드 보존 |
| AttachLinkButton | 별도 URL 입력 기준선 / 첨부 반영 | X, Escape, 바깥, 취소 | 하위 URL 폐기만 수행하고 부모 본문·이미지는 유지, 취소 시 URL/초점 보존 |
| ProfileCareerEditor | 대상 경력/신규 필드 / create·update pending | X, Escape, 바깥, 취소, 보기·MDI 이동 | web-auth 단일 소유; SNS에서 복제 수정하지 않음, 개인 경력과 PMS 원장 경계 유지 |

MDI/unload 등록과 로컬 편집창 종료는 같은 dirty/busy 읽기를 공유하되 책임을 구분한다. 공용 계층은 확인·재검사·승인 후 onClose를 소유하고, 앱은 업무 reset/save 및 성공 기준선 수락을 소유한다. 선택값-only dirty와 저장 pending을 별개 시나리오로 검증한다.

## 공용 설계 초안과 소유 조율

1. 기존 공용 기능의 연결 누락: SNS의 Field/Confirm/ProgramLink/Filters/본문 recipe와 busy 연결은 SNS에서 소비한다. 앱 로컬 원자·확인창·높이 규칙을 새로 만들지 않는다.
2. 공용 계약 결함·누락: 전체 조사에서 확인한 뒤 Admin 조율 세션에 파일·사용처·영향5앱·회귀 시나리오를 제출한다. web-shell/web-auth를 다른 담당과 동시에 수정하지 않는다.
3. 앱 고유 업무: 게시물 공개 범위/개별 공유, 게시판 문맥, 피드 커서, 기술 등록은 SNS API와 상태 소유를 유지한다. 고정 메뉴 DB화나 피드의 관리 그리드 전환은 하지 않는다.
4. 공용 프로필의 기술/경력·필수 표기·확인 동사는 web-auth 기존 담당과 조율한다. 다른 앱에서 프로필 편집 책임을 다시 구현하지 않는다.

## 상태별 격리 검수 명세

다음 표는 격리 실행 계획이며 아직 통과 결과가 아니다. 모든 변경은 `sns_ux_20261126`에서 전용 접두사 fixture로 수행한다. API4504 직접 요청과 웹3504 프록시가 같은 DB를 쓰는지 먼저 정상 로그인/network로 증명한다.

| 흐름 | 정상·취소·재진입 | pending·실패·권한/경계 |
|---|---|---|
| 작성·첨부 | 피드/게시판에서 본문·공개범위·조직, 링크/이미지 추가·제거, 작성 후 상세·reload | 본문/선택값-only dirty, Escape/바깥/탭/reload, 게시 지연·이미지 실패·ambiguous retry 동일 요청, 부모/하위 초안 분리 |
| 게시판 생성 | 코드/이름/설명/유형 생성→조회·새로고침, 2페이지 상세 왕복 | 중복 코드/검증 오류·재시도·생성 pending, read-only 역할, 비활성·없는ID |
| 상세 수정·삭제 | 현재 제목/대상 구분, 수정→재조회, 삭제확인 취소·실행→복귀 | 저장/삭제 pending 중 대상 교체, 서버 실패·권한변경, 확인 중 대상/초안 변경 |
| 댓글·반응·저장 | 접기·탭 왕복·등록·재조회, 좋아요/저장·취소·저장목록 왕복 | 댓글 등록 지연/실패·초안 보존, 중복 반응/북마크 처리·서버 오류·재시도 |
| 피드·목록 | 대량·더보기·스크롤 위치·마지막 항목, ID/시간 역순·동시간 | 추가조회 오류 복구·기존 목록 유지, 전체/조직/팔로워/본인·개별공유 열람 경계 |
| 공유 | 링크 복사/수동 복구, 신청→승인/반려/철회/회수, 현재/지난 기록·기한 | 자기/타인·작성자/관리자·미승인, 만료/회수 실제 접근 차단, 결정 실패·pending |
| 기술·전문가 | 등록→검색→프로필, 분류/검색/페이지 복원, 프로필에서 보유 기술로 연결 | 중복·검증 실패·pending, 선택값-only dirty, 미적용 검색어+분류 적용 분리 |
| 프로필·설정 | 기술 추가/제거·경력CRUD·기본 정보·계정전체 저장·비밀번호 개별 저장 | 각 저장 기준선, 부분 저장 실패·reload·보기/대상 전환·서버 실패, 타인 편집 불가 |
| shell·공개·복구 | 메뉴/알림/통합검색/호환URL·키보드·복구, PC390/낮은 높이 하단 | 앱 접근제한, 검색·알림API 실패, 세션 만료·로그인 실패·메일 차단된 재설정 처리 |

## QA 준비 기록

- `sns_ux_20261126`은 현재 DB28을 새 dump/restore한 복제본이다. API4504, 웹3504를 배정받았고 구3404/4404 환경은 보존했다.
- 활성86문서 상대경로와 DB content_hash, 원본 파일 SHA256, SNS 전용 복사본 SHA256이 모두 일치했다. DB 소유 업무 파일만 읽었고 운영 `.git`/원격/자격증명은 복사하지 않았다. `qa-environment.json`에 파일별 근거를 기록했다.
- 첫 공용 잠금45초 대기 만료는 준비 미실행이다. 재시도 후 첫 API 시작은 비어 있지 않은 문서 루트에 로컬 Git이 없어서 DMS 안전검사로 종료됐다. `qa-startup-failure.log` 보존. 검증된 복사본에 원격 없는 새 QA Git을 만든 뒤 재기동했으며, 안전검사 우회/활성행 삭제/운영 자산 공유 마운트는 하지 않았다.
- 웹은 API4504가 build-time으로 들어가는 별도 이미지가 필요하다. 첫 관리 빌드는 Windows 실행 연결 오류로 시작되지 않았고, 문서화된 실제 drvfs 설치 경로 검사 fallback으로 재시도 중이다. 준비 성공과 제품 검수 성공을 구분한다.

## 승인된 후보 구현과 검증 진행

- Admin 조율에서 S-U01~09/11~13의 SNS 소유 수정과 S-U10 실제 재현 후 호환 설계를 승인했다. 공용 `useSsooEditorExit`, `user-surface`와 `profile-expertise`는 Admin 단일 소유이며 SNS는 소비만 연결했다.
- SNS 작성·게시판·게시물·링크·공유 결정의 로컬 종료를 공용 editor-exit로 연결했다. MDI/unload는 같은 dirty/busy 등록을 유지하고, 링크 URL 폐기와 부모 게시물 reset은 분리했다. 기술 등록은 첫 화면에서 목록 우선으로 두고 명시적 등록 버튼/접기 영역으로 연결하며, 접어도 초안은 유지한다.
- 게시판/기술 목록은 공용 workspace collection 높이, 피드·게시판 게시물·저장한 글은 activity/본문 스크롤을 사용한다. `scripts/qa/sns-body-contracts.json`에 11본문을 기록했다. 이 목록 자체는 화면 검수 완료가 아니다.
- SNS 숫자ID 검증은 기존 PostAccessController의64bit양수 검증을 `sns-id.ts`로 추출해 게시판·프로필·경력에 연결했다. 기능/객체 권한 집행 순서와 기존 은닉 정책은 유지한다.
- 커서는 `createdAt desc, id desc`와 동일한 keyset을 사용한다. `v1:<ISO timestamp>:<bigint id>`를 새 응답에 담고, 기존 숫자 커서는 현재 필터/열람범위 안의 anchor로만 호환한다. 잘못된/접근불가 legacy anchor는 같은400과 목록 새로고침 안내를 반환한다. 신규 cursor값은 조회 위치일 뿐 권한 근거가 아니며, 매 요청에 기존 visibility를 다시 적용한다. DB `timestamp without time zone|3` 실제 확인으로 ISO 밀리초 직렬화의 정밀도 일치를 확인했다. migration은 없다.
- SNS 서버 전체11suite/112test, lint와 타입 검사 통과. 이후 날짜0년·legacy anchor 범위 검증을 추가한 최신 cursor/ID3suite/43test도 통과했다. 후보1에서 초안/복귀/검색 11개 회귀와 ID/커서19응답 사례를 확인했다. 상세 상태별 검증은 계속한다.
- 공용 후속 수정 통보와 SNS 후보 명령이 겹쳐, 후보1 관리 작업을 중단했다. 중단 시점 대조에서 초기 용량검사 이후 deps 단계 출력이 추가된 것을 확인했으므로 이미지 빌드 시작 전이었다는 최초 설명은 정정한다. 해당 작업의 최종 이미지 완료/통과 증거는 없다. 실패/중단 로그를 `/tmp/sns-ux-candidate-1-build.log`에 보존하고 서버만 독립 빌드한다. 공용 확정 후 웹 빌드 및 조율된 QA 교체를 진행한다. 중단된 작업을 통과로 세지 않는다.

## 후보1 실화면·API 검증 (진행 중)

- 격리 후보: 서버 `eee61d79cde88b383e0c978ccae9796d81cb86973607062cbd7f3e4efc3794a6`, SNS 웹 `1c3835dc0f136a377bb91945e3b87861b3f9eb542047fa39d80219bfab576ef0`. `source-candidate-3.json`의 제품 소스와 build context 수집 후 해시변경0을 확인했다. `qa-candidate-1.json`의 API/web health200. 실제3004/4000은 변경하지 않았다.
- `qa-network-read.json`: 정상 로그인 후 업무 직접조회4504·공용auth/알림프록시3504 모두200, 운영4000 요청0. 최초 `qa-login.log`의 마지막 통계 코드 오류를 통과로 계산하지 않고 읽기 네트워크 후속 증거를 사용했다.
- `qa-candidate-regressions.json`: 유형-only Escape 확인/취소 보존, 분류-only 탭닫기 확인/취소 보존, 하위URL Escape 확인·취소·폐기 후 부모본문 유지, 본문레이블/maxLength, 피드 `/` 복귀·게시판2페이지 복귀, 분류 변경 시 적용검색어 유지/입력초안 별도/명시 검색 적용을 확인했다. 11개 판정 기록, 해당배치 API/runtime 오류0. UI 상태별 전수 통과와 구분한다.
- `qa-id-cursor-after.json`: 게시판·프로필 정상200, 문자/0/64bit초과400, 최대64bit형식/숫자부재404. 구숫자cursor와 신규cursor가 같은 다음페이지를 반환한다. 형식·날짜·ID 잘못된cursor와 부재legacy anchor는400. 이 배치의 예상400/404를 정상조회 실패로 숨기지 않는다.
- `qa-compose-pending-before-r2.json`은 수정 전 게시중에도 탭닫기에서 미저장폐기 선택이 나왔음을 보여 준다. 주입503 후 본문과 게시버튼은 복구됐다. 첫503검수는 공용에 의해 변경된 오류 문구를 기다린 자동화실패이며 원본 보존. 후보 after는 별도 증거로 기록한다.
- 후속 소스에서3곳 collection `viewport="content"`를 기존기본값과 같게 명시했다. 공용 AST 재사용 SNS검사22파일/11본문 통과. 이3곳은 현재후보1 이후 변경이며 최종후보 재빌드/검수가 필요하다.

## 후보1 후속 회귀와 삭제 수명 보완

- 첫 `qa-compose-pending-after.log`의 route.fulfill already handled 뒤 실제 QA글900009가 생성된 사실을 `qa-pending-incident-check.json`으로 확인했다. 작성자1/게시판779/검수문구 prefix와 생성시각을 복제DB 읽기로 대조했다. 첫 실패를 무쓰기 검수로 계산하지 않으며 소유 fixture로 원복한다. 운영 DB 영향은 없다.
- `qa-compose-pending-after-r4.json`: 게시 중인 탭의 닫기 비활성화, 처리 중 안내, 주입503 후 정확한 본문/재시도 복구를 확인했다. 앞선 after는 route 정리 경합, r2/r3는 동명 탭·닫기 버튼 DOM 선택 실패이며 통과로 계산하지 않는다. 활성 탭의 형제 닫기 버튼으로 한정한 r4가 유효 증거다.
- `qa-cursor-read-after.json`: 기존6개와 추가 QA글1개가 총7개/7고유로 순서대로 조회됐다. 스크립트의 expectedCount6은 초기 fixture 수이므로 실제 총수를 뜻하지 않는다. `qa-cursor-mutations-r2.json`에서 새 cursor의 기준글 삭제 후200 연속조회, 삭제된 구숫자cursor400, 중간 신규글이 이전페이지 cursor 뒤에 끼어들지 않음을 확인했다. 생성2건은 비활성 원복했다.
- `qa-reader-boundaries-r2.json`: 일반 사용자 Dev Lee는 다른 작성자 글의 편집/삭제 버튼0, canManage/canEdit false다. 다른 게시판의 legacy anchor는400. 첫 reader 배치의 `/sns/access`404는 잘못된 검수 주소이며 `/sns/access/me`로 바로잡았다.
- `qa-private-reader.json`: 나만 보기 QA글900016 직접조회404, 접근불가 legacy cursor400, v1 cursor는200이지만 그 비공개 글을 반환하지 않는다. 다만 v1 위치가 해당 글 자체이므로 keyset만으로도 그 글이 제외된다. 이 결과를 v1 권한 변경 전후 검증으로 확대하지 않으며, 동일한 더 앞선 위치로 승인 전/승인 후/회수 후 포함 여부를 비교할 검수가 남아 있다. 정상UI 읽기 신청201. 예상 권한응답과 정상 조회 실패를 구분한다.
- 이미지 게시물900014는 정상UI 생성201·이미지 확대·수정/재조회·댓글등록·저장목록왕복을 확인했다. 첫 lifecycle의 댓글 inputCleared false는 목록도착 직후 기록이며 완료 후 재확인 필요. 좋아요 해제 대기는 숨은 MDI 본문 텍스트 선택 실패였고 활성 본문에는 좋아요1이 없었다. 삭제 후 자동으로 목록 이동한다고 가정한 resume도 실패로 보존한다(제품은 삭제 안내+복귀 링크를 제공).
- **S-U14 추가 실재현/승인 보완 중:** 삭제확정 후 `post-access/900014`, `feed/posts/900014`, `images/1` 재조회404. 상세 deleted 상태와 조회 enabled가 분리됐고 삭제 hook의 전체 posts invalidate가 이미지까지 갱신했다. SNS 조회 소유에서 기존 삭제 mutation의 user/post별 pending/success를 소비해 대상 조회/SSE를 중단하고 목록만 갱신하도록 보완 중이다. 다른 글·초안과 권한 오류 정책을 유지한다. 후보1에 미포함, 실패삭제 복원·같은글 중복탭·다른글 초안·새 직접URL404·정상삭제 후 후속요청0은 후속 후보에서 검수한다.

- 공유 권한: `qa-private-approved-reader.json`·`qa-private-writer.json`에서 읽기 승인 후 편집0, 수정 별도 승인 후 제목/본문만 편집·재조회했다. `qa-private-revoked-reader.json`에서 회수 후 본문404/화면본문0/legacy cursor400을 확인했다. 읽기 승인은 수정 승인으로 대체돼 이전 승인이 회수 이력으로 남는 기존 계약이다. `qa-private-revoke.log`의 두 번째 회수버튼 대기는 이미 대체된 승인까지 두 번 회수하려던 자동화실패이며 현재 권한회수는 실제 완료됐다.
- `qa-dialog-layout.json`: 후보1 이미지·공유·편집창의390×844/1280×600 6상태에서 하단작업 접근 및 창 경계를 확인했다. mobile-edit/share와 low-image에 이어 유지보수 중 mobile-image/low-edit/low-share 원본도 육안 검토했다. 대상 이미지/파일명, 편집 제목·본문·공개 범위, 공유 링크·권한 조건과 각 닫기/주 작업이 잘리지 않았다. API 오류 전수 수집이 아닌 해당 배치 runtime 수집임을 구분하며, 후보2 이후 공용 변경의 새 화면 검수를 대신하지 않는다.
- 공용 담당 인수: `output/playwright/shared-editor-ux-20261126/{career-r7,profile-recovery-r2,delete-race-r1}.json`. 후보1의 PC390 경력16/프로필10/삭제경합6흐름이며 후속 field/grid 코드 검수를 대신하지 않는다. `profile-recovery-r1-incident.json`은 보류 route 경합으로 QA 이름 저장이 발생한 실패 및 Admin 원복 증거로 별도 보존한다.
- 삭제 후속소스: user/post별 비영속 Query cache marker는 실행탭 종료·mutation GC 뒤에도 세션동안 유지하고 성공시 해당 상세/공유/이미지/댓글 cache를 제거한다. pending은 기존 mutation 상태에서 읽고 명령 직전에도 재검사한다. 동일대상 UI잠금은 기존 disabled로 연결해 자식초안을 유지한다. failed delete 후 enabled 전환에는 렌더 snapshot과 실시간 cache 검사를 함께 사용한다.
- `node --test scripts/test-sns-post-lifecycle.mjs` 3건 통과: 대상/사용자 격리·실패복구/수동refetch 차단, mutation 제거 후 확정상태와 다른대상 cache 유지, 중복 삭제 요청1건. 실제 QueryClient를 사용한 hook 계약 검사이며 실브라우저 대체가 아니다. 최신 SNS 타입·변경파일 lint 통과. r6 Section inert 미지원 타입실패는 기존 disabled로 보완하고 원본 로그를 보존했다.
- `source-candidate-4.json`에 공용 field/grid 후속과 SNS 삭제 수명·명시 viewport를 고정하고 웹후보2 관리형 빌드를 준비했다. 서버후보1은 같은 소스이며 재빌드하지 않는다. 현재 실행환경은 아직 후보1이다.

- `qa-board-roundtrip.json`: QA27개 게시판에서 실제2페이지→상세→reload→원래2페이지를 PC/390/낮은높이로 실행했다. mobile/low 원본에서 목록 내부 스크롤과 하단 페이지 이동을 육안 확인했다. `qa-reader-mutation-boundaries.json`의 일반사용자 게시판생성403/타인 비공개수정404/삭제403은 기존 권한·존재은닉 계약을 유지한다.
- 후보2 웹 빌드 `/tmp/sns-ux-candidate-web-r2-build.log` exit0/storage passed, image `6e53f00835b842aef68e4e08018e1579ad7bc657aa3bd48b880e7e32ee31bd13`. 수집 후 공용 `workspace-dialog.tsx`의 optional returnFocus resolver가 추가됐다(조율 담당). 해당1파일은 후보2 미포함으로 보존하며 최종통합 후보에서 다시 검수한다. 공용 잠금 순차로 웹3504 교체 대기 중이며 API/DB는 유지한다.

## 후보2 실행·재검수와 유지보수 중단점

- `qa-candidate-2.json`: 웹3504 후보2/API4504 후보1 health200. `qa-final-login.json` 정상UI 로그인·공용/업무조회200, 운영4000 요청0.
- `qa-delete-concurrency-r3.json`: 게시판 댓글초안+상세 두업무탭에서 삭제pending 중 입력/등록/반응 잠금·상세편집0, 주입503 뒤 같은초안·입력복구 확인. 차단DELETE1개. 상세는 post ID 단일키라 같은 상세2개를 인위적으로 만들지 않았다.
- `qa-delete-resource-recovery.json`: 최초이미지/댓글GET 각각보류→삭제503→추가클릭/포커스없이 두번째GET200·표시복구. finally에서 보류route를 정리했다.
- 공용 담당 `candidate2-fields-r2.json`: 같은 후보2 PC1440/390 프로필/설정 필드·빈경력취소·초점복귀, API/console/runtime오류·업무쓰기0. 담당이 브라우저종료와 이미지ID 전후일치를 확인했다.
- **정상삭제 잔여:** `qa-delete-success.log`에서900017 삭제완료 안내 뒤 게시판에 비활성카드가 남아20초 대기실패. `/tmp/sns-delete-success-failed.txt`에 카드와 다른글900003댓글초안 보존을 기록했다. 원인미확정이며 전체삭제 통과로 계산하지 않는다. 응답ID·시각·UI·직접조회 대조용 `qa-delete-success-traced.js`를 준비했다.
- 유지보수 중 실제 QueryClient/InfiniteQueryObserver로 삭제 후 관측 중인 게시판 목록 재조회를 추가 검사했다. `scripts/test-sns-post-lifecycle.mjs` 총4건 통과(`/tmp/sns-ux-delete-feed-regression.log`)지만 브라우저 카드 잔류는 재현하지 못했으므로 제품 수정 근거로 확대하지 않는다. 후속 브라우저 검수는 제목 대신 소유 fixture ID로 카드를 선택하고 API 응답 ID·삭제 시각·실패 시 활성 탭을 함께 보존한다.
- 공용 담당이 후속 `PageHeader`/`WorkspacePage`의 업무 상태 전용 `status` 계약을 준비 중이다. 후보2에는 앞서 추가된 `workspace-dialog.tsx` returnFocus와 이 후속 변경이 포함되지 않는다. 최종 공용 소스 확정·빌드·검수를 별도로 대조한다.
- 다른 앱의 실제 C: 용량검사 실패로 조율 담당이 Docker 전용 압축/복원을 준비했다. SNS 브라우저/보류route/SQL요청을 종료했고 실행빌드는 없다. 컨테이너·DB·자산·증거는 유지한다. 실행탭닫힘 후 실제GC 검수는 선행목록실패로 미실행이다. `checkpoint-candidate2.txt`에 재개점을 보존했다.

## 복구 후 후보2 검수 및 목록 실패 추가 보완

- 조율 담당의 Docker 복구 완료 뒤 동일 웹/API 이미지 ID와 health200을 다시 대조했다. `qa-resume-login.json` 정상 UI 로그인 후 재개했으며 운영 실행본은 변경하지 않았다.
- `qa-deleted-read-after-maintenance.json`: 삭제900017은 현재 목록에서 제외되고 직접조회404, 새 화면 카드0이다. `qa-delete-success-traced-r1.json`의 새900018 정상삭제200→목록200·카드제거·다른글 댓글초안 보존·후속대상GET0을 확인했다. 이 성공을 이전900017 잔류 원인 해소로 확대하지 않는다.
- `qa-deleted-reopen-after-gc.json`: 실행탭을 닫고 실제322857ms 뒤 최근 닫은 탭에서 재열기, 삭제 안내 유지·편집/삭제0·대상GET0. 기록 시 URL은 라우팅 전 값이며 후속 안정 상태에서 `/post/900018?...`와 activeTab `post-900018`을 확인했다. 브라우저 reload/스토어 주입 없이 기본 mutation GC 기간 이후의 사용자 흐름을 검수했다.
- `qa-post-lifecycle-final-r5.json`:900019 이미지 생성201·수정/reload·첨부 유지·댓글 완료 후 입력비움·저장목록 왕복·정상삭제를 확인했다. 첫 r4는 작성 미리보기와 기존글 이미지의 동명 선택자 준비실패이며 저장 전 초안만 UI 폐기했다. r5 삭제취소 직후 postVisible=false는 안정 상태 재확인 전 기록이므로 해당 취소 단계는 통과로 계산하지 않는다.
- `qa-board-form-final-r2.json`: 처리중 Escape 공용 안내·입력/취소 잠금, 주입503 뒤 전체초안, 실제 중복코드409 복구, 코드 변경→801 생성201·열기/reload를 확인했다. 최종 emptyMessage=false는 조회 완료 전에 기록됐으며 이후 실제 빈 상태를 별도로 기다려 확인했다. 최초 r1은 busy 안내가 부모창을 aria-hidden으로 만든 상태에서 부모 필드를 찾다 대기한 검수오류이며 실제 생성0이다.
- **목록 재조회 실패 별도 재현:** `qa-delete-feed-failure-before.json`에서900020 DELETE200 뒤 목록503×2이면 삭제카드가 남았다. `qa-delete-feed-failure-later-before.json`도900023 DELETE200 뒤 첫목록200에서는 제외됐지만 후속cursor503으로 전체 이전 pages가 유지돼 삭제카드가 남았다. 둘 다 수동재조회200 뒤 제거되고 다른글 초안은 유지된다. 원래900017 관측의 원인으로 단정하지 않는다.
- 승인된 SNS 조회 소유 보완: 삭제성공 시 기존 목록요청 취소→feed/list cache의 확정ID만 제거→기존 invalidate를 수행한다. 다른글 객체·페이지cursor/pageParams와 오류/재시도 동선은 유지하고 삭제실패 시 목록은 그대로 둔다. 실제 QueryClient8회귀(`/tmp/sns-delete-refetch-final-r2.log`), SNS 타입/lint 통과. 후보2에는 미포함이며 독립 검토·새 웹 후보 검수가 남아 있다.
- `qa-delete-cancel-settled.json`: 기존 이미지글900015에서 PC1440/390 삭제확인 취소→본문 표시·삭제버튼 복귀, 업무쓰기0으로 r5의 취소 단계를 보완했다.
- `qa-skill-form-final.json`: 목록 우선·명시 등록 진입, 처리중 이름/분류/설명 잠금, 주입503 뒤 전체초안 보존,3610 생성201·목록 표시·reload 뒤 접힌 등록영역과 목록 유지. 해당 데이터는 격리 QA 소유 fixture이며 운영 기술에 추가하지 않았다.
- 공용 프로필 경계 재현 `qa-profile-delete-feed-failure-before.json/png`: 본인 프로필 목록을 연 뒤900024 상세삭제200→authorUserId=1 재조회503→프로필 복귀에서 삭제글과 반응버튼이 남았다. 공용 소유자가 local/SSE 삭제확정 이벤트를 소비해 해당ID만 제거하고 기존 조회 무효화·오류/복구를 유지하도록 보완한다. SNS는 DELETE 성공 local dispatch와 서버 softDelete의 기존 `sns.feed.changed` payload에만 `deleted:true`를 연결했다. 생성/수정 이벤트는 기존 형식을 유지한다. 서버7회귀·웹8회귀·SNS타입/lint 통과이며 최신후보 실검수는 남았다.
- `qa-image-upload-recovery-r6.json`은 형식/용량/개수 거부·초안 유지, 업로드pending 입력/취소 잠금, 공용 탭 확인의 처리중 닫기 차단,503 뒤 동일본문/첨부·정확한 재시도 내용 잠금, 정상재시도900027 생성201을 기록한다. 실제 네트워크2회에서 동일submissionId를 확인했다. FormData 읽기 관측이 중복설치돼 관측6건이므로 관측 수를 전송 수로 해석하지 않는다. 마지막 본문 선택자가 숨은 MDI 항목까지 잡은 준비실패는 보존하고 `qa-image-retry-reloaded.json`에서 해당ID 상세 본문·이미지 재조회/오류0으로 보완했다. 기존 r1~r5의 문구/버튼/관측 수·닫기 비활성 가정 실패는 통과에 포함하지 않는다.
- `qa-image-pending-tab-investigate.json`: 현재 공용 탭 UX는 닫기 버튼 자체를 비활성화하는 대신 처리중 대상이 표시된 확인창에서 실제 닫기를 차단한다. 초기 `closeDisabled=false`만으로 초안보호 실패라고 판정하지 않는다. 확인창에서 취소한 뒤 초안을 유지했고 이후 r6에서 실제 닫기 비활성화를 확인했다.
- 후보3 웹 이미지 `b19849deb84e5a7013d7e8a8781294fc00bcbb8a6cb27f8c89c5dd8e0726130a`는 생성됐지만 실행 드라이버는143을 반환했다. 뒤이어 같은 관리형 보고서 operation=build/status=passed/06:23:23~06:30:19를 대조했다(`candidate3-{build-driver,storage-report}.json`). 드라이버 실패와 사후 관리형 통과를 구분한다. 삭제 이벤트 후속은 미포함이므로 후보3은 적용하지 않았으며, QA는 후보2 웹/API1을 유지한다.
- 일반 사용자 후속 준비에서 관리자용 비밀번호를 재사용한 로그인 실패와 로그인 완료 전에 시작한 읽기 대기를 준비실패로 보존했다. 문서화된 데모 계정 비밀번호로 정상 UI 로그인한 `qa-reader-r2-login-corrected.json`부터 유효 증거로 사용한다. 새 로그인 helper는 특정 피드글을 기다리거나 이전 baseline 캡처를 덮어쓰지 않는다.
- `qa-private-position-{before-r2,approved,revoked}.json`: 동일한 `v1:2026-12-01T00:00:00.000Z:9223372036854775807`과 게시판779/limit100으로 전체 범위를 조회했다(nextCursor null).900016은 승인 전 제외·직접404, 정상 UI 읽기 승인 후 포함·직접200, UI 회수 후 제외·직접404로 일치했다. 검수 권한3번은 회수 이력으로 남았으며 현재 접근을 부여하지 않는다. 이전 자기자신 anchor 테스트의 한계를 이 별도 증거로 보완했다.

## 후보4 인수와 삭제 최종 회귀

- `qa-candidate-4.json`: 웹 `188e1111825275394f13db1d28c18148571662e769e72d709767817d8d4e138e`, 서버 `65d2e500bd90820e7da5677b045426f066fa358492be40b5efa24d308b24512e`,3504/4504 health200. `source-candidate-7.json`에 SNS·공용 제품325파일을 고정했다. 웹4/서버2 관리형 빌드 exit0/storage passed, 기존 QA API1·웹2 컨테이너는 중지 보존했다. 운영 실행본은 유지한다.
- API2 첫 기동 전에 기존 QA의 활성 DMS86파일과 SNS 이미지6건을 별도 경로로 복사해 DB 상대경로/내용hash 또는 크기·복사SHA를 대조했다. 새 컨테이너에 복사한 뒤 다시 hash를 읽었다(`qa-api2-asset-snapshot.json`). 원격 없는 QA Git과 외부 부수효과 차단 설정을 유지했다.
- 서버2 수집 중 변경된 BMS business-plan 서비스/시험2파일은 이 후보의 최신 통합 증거에서 제외했다. SNS 소유 소스는 일치하며 최종 서버/5웹 인수는 공통 조율에서 별도로 수행한다.
- `qa-delete-feed-failure-after-r3.json`:900040 DELETE200→목록503 동안 확정글 제거·다른900003 댓글초안/입력 유지·목록 새로고침 표시, 직접 재조회 후 첫/다음페이지200·초안 유지. 최초 after는 숨겨진 MDI 피드의 동일 링크 선택으로 준비 timeout(삭제0, fixture900031 생성만)이며 통과에서 제외했다. r2의 복구 판정은 재조회 완료 대기 전이라 r3 증거로 보완했다.
- `qa-delete-feed-failure-later-after-r2.json`:900043 DELETE200→첫페이지200/후속cursor503에서도 대상 제거·다른초안 보존. 재조회 뒤 두 페이지200을 기다려 확인했다. 페이지cursor와 더보기 문맥은 유지됐다.
- `qa-delete-delayed-feed-r1.json`: 삭제 이전 응답에900044가 실제 포함된 것을 확인하고 보류→DELETE200→옛 응답 전달→대상 카드0, 다른글 초안 유지. 이후 정상 재조회200과 검수용 북마크의 원래 false 복귀를 확인했다. 앱 저장소 주입은 사용하지 않았다.
- `qa-candidate4-delete-failure-r1.json`: 동일900031의 게시판 댓글초안/상세 두 pane에서 DELETE 보류 중 반응·등록·입력 잠금, 상세 편집0,503 뒤 같은초안/입력 복구. 요청은 차단한 DELETE1건이며 실제 서버 삭제0이다.
- `qa-candidate4-fixture-reconcile-r2.json`: 앞선 검수 사고900009의 ID/작성자1/게시판779/원본문/생성시각을 대조하고 정상 API DELETE200→직접404로 정리했다. 첫 정리 시 문구 prefix 가정이 달라 소유 guard에서 중단됐고 쓰기0이었다. 캡처용 기존 QA글900003만 저장 목록에 추가했으며 후속 원복 대상으로 기록한다.
- 공용 프로필 local/SSE·503·재조회·초안·지연응답 검수는 공용 소유자의 별도 브라우저에서 같은 후보를 사용한다. 해당 완료 통보까지 이미지 교체를 보류한다. 정상 흐름 오류0과 의도적으로 주입한503/예상404는 구분한다.

- 후보4 기본 본문 `candidate4-routes.json`33상태 + `candidate4-routes-r2.json`게시판3상태 + `candidate4-settings-r3.json`설정3상태 =13route변형×3viewport(1440×1000/390×844/1280×600)39고유 상태. 해당 조회 API/console/runtime오류0과 viewport 폭 일치를 확인했다. 모든 모바일 원본13개와 피드PC·게시판/기술/게시판상세/통합검색/타인프로필/설정의 낮은높이 원본을 직접 검토했다. 본문 대상·조회/주작업·페이지/스크롤/저장 접근을 확인했으며 내부 상태·권한 전체 완료를 뜻하지 않는다.
- 초기 게시판 캡처는 신규순 정렬인데 고정 자유게시판을 첫페이지에서 기다려 실패했다. 현재 목록에 실제 존재하는 QA행과 명시 page=1로 보완했다. 설정 캡처는 홈 포함16화면 한도의 정상 교체 확인 때문에 준비가 중단됐고, 확인창 표시를 기다려 기존 깨끗한 탭을 정상 UI로 선택한 r3에서 완료했다. 원래 실패 결과를 보존한다.
- 기술 관리 모바일 원본에서 관련 프로필 이동(outline)이 주작업 기술 등록(기본ghost)보다 강조됐다. 조율 승인 후 기존 공용 header action의 `variant: default`만 명시했다. 기능·프로필 이동·목록 우선/명시 등록 동선은 유지한다. `source-candidate-8.json`은7 대비 SkillsPage1파일 차이이며 타입/lint exit0. 후보4에는 미포함, 후보5 관리형 웹 빌드·실화면 검수로 별도 확인한다.
- 후보4 전체 `codex:preflight` exit0(`/tmp/sns-ux-candidate4-preflight.log`). 마지막 버튼 변형 보완은 이후이므로 해당 결과를 새 웹 빌드 검증으로 대신하지 않는다.

## 삭제 SSE 권한 보호 경계 후속 (진행 중)

- 공용 담당 `shared-editor-ux-20261126/profile-deleted-r6.json`에서 같은 창 local삭제/503/retry는 통과했으나 다른 창 SSE삭제200→프로필 author목록503에서 카드 잔류를 실제 재현했다. root 자체 fixture는 정상 삭제 원복했다. 후보4 전체 삭제 전달 통과로 계산하지 않는다.
- 원인은 softDelete 이후 기존 notification object policy가 active-only `assertReadablePost`를 호출해 삭제 ID/deleted를 모두 제거한 것이다. 공용 보호계층을 우회하지 않고 SNS 소유에서 삭제참조 전용 boolean 검사를 추가했다. 현재 service입장·canReadFeed 및 기존 작성자/공개/조직/팔로우/유효개별공유/override 조건을 재사용하되 이 내부 검사만 inactive행의 ID 존재를 조회한다. 일반 read API와 알림 제목/본문 권한은 기존대로 유지한다.
- 삭제 이벤트 발행은 `{postId,deleted:true}` 두 키만 허용하며 제목/본문뿐 아니라 actorUserId/userId 추가키도 거절한다. 미존재·권한거절·앱입장거절은 기존 payload 없는 새로고침 신호를 유지한다. 생성/수정 이벤트 형식은 바꾸지 않았다. DB migration은 없다.
- 두suite15회귀에서 최소 payload, 추가키/잘못된ID/다른event거절, 일반 active 조회와 삭제참조 조회 분리, `CommonNotificationService.streamForUser` 실제 in-process 보호단계의 수신자별 payload 및 앱권한회수 차단을 확인했다. predicate를 주입한 단위검사는 실제 조직/공유만료 검수가 아니며 새 API의 실제 허용/비허용 SSE/앱회수/일반삭제404 검수가 남는다.
- 첫 서버 타입 검사는 BMS 고객 `'current'` 타입의 로컬 공용 dist 갱신 누락으로4건 실패했다. BMS 소유파일은 수정하지 않고 공용 types build 뒤 재검사한다. 원로그 `/tmp/sns-ux-deletion-sse-types.log` 보존.
- 웹후보5는 기술 등록 primary 한파일 차이로 관리형build/storage/exec0을 확인했다. 이후 서버삭제SSE5파일은 웹입력에 영향을 주지 않으며 `source-candidate-9.json`에 별도 고정했다. 새 API3+웹5 공동 QA 인수 전까지 현재 API2/웹4를 유지한다.
- 댓글 후속 `qa-comment-reaction-recovery-r5.json`에서 pending입력/등록잠금,503초안보존,실제201·목록·입력비움과 생성댓글4 정상DELETE200 원복을 확인했다. 마지막 반응 오류 문구 대기는 공용 메시지 가정 실패이므로 그 단계는 제외했다. `qa-reaction-recovery-only.json`에서503 뒤 상태false유지·명시적 좋아요 다시 시도201·정상해제false 원복을 별도로 검수했다. 원래 준비/메시지 대기·beforeunload 실패 로그는 보존한다.
- 캡처용900003 북마크는 `qa-candidate4-bookmark-restore.json`에서 false로 원복했다. SNS 후보4 브라우저를 닫았으며 보류 route가 없다.

## 후보5 실제 인수와 수신자 경계

- `qa-candidate-5.json`: API3 `c65e8d7a958e8eeb84a6a52dcb2639de2b03c69af7aab2d8043938aa85728e3d`, 웹5 `36a391fc2dea90148900a0120fd9ad9bdef6dd48f1c79d28d6e00ab5dd76b6b0`;3504/4504 health200. 서버전체828파일과 SNS/공용325파일 수집 후 변경0. 양쪽 관리형build/storage/exec0, 원 API2/웹4는 보존했다. `qa-api3-asset-snapshot.json`의 DMS86/이미지6 참조와 SHA 일치를 새 컨테이너에서도 확인했다.
- 최신 공용 types 생성 후 서버 tsc/변경 lint exit0, SNS11suite117test 통과(`/tmp/sns-ux-deletion-sse-{types-r2,all-tests,lint}.log`). 규칙 sync와 문서 산출물 검사 통과. 후보5 전체 preflight exit0(`/tmp/sns-ux-candidate5-preflight.log`). 최종 통합 platform-guard를 대신하지 않는다.
- `qa-candidate5-{admin,reader}-login.json`: 두 계정 정상 UI 로그인, 공용/업무조회 QA주소 사용, 운영4000요청0. `qa-sse-reader-before.json` 일반사용자 공개글200/본인전용글404를 먼저 확인했다.
- `qa-sse-delete-fixtures.json`과 `qa-sse-reader-results.json`: 작성자에게 공개900055/본인전용900056 삭제 모두 `{postId,deleted:true}`만 전달됐다. 일반user3에는 공개 ID만 전달되고 본인전용은 payload{} 새로고침 신호로 전달돼 비공개ID0. 실제 Web EventSource→웹프록시→서버 수신자 보호계층 경로이며 이벤트 주입/권한 우회가 아니다. 삭제 API200 뒤 작성자 직접 상세도404 유지.
- 앱 회수는 QA user3의 legacy platform SNS 이용권12가 조직없는 행이라 정상 관리API로 재부여할 수 없음을 먼저 확인했다. API 정책을 변경하지 않고 조율 승인된 **복제DB fixture 절차**로만 전체행 snapshot→원행/이미지/DB 조건 확인→임시 비활성→기존 SSE 확인→Python finally 원복을 수행했다. `qa-sse-app-revocation.json`에서 작성자는 공개900057 삭제신호를 받았지만 user3의 기존OPEN 연결은 이벤트0, 원복 전체행 차이0였다. private snapshot은600 권한이며 감사트리거/이력을 유지했다. 이 결과는 일반사용자 API 재부여 가능성의 증거가 아니다.
- `qa-sse-reader-restored.json`: 원복 후 정상 SNS access/me200, 삭제 공개/비공개 직접404. 자체 SSE fixture3개 모두 정상 삭제 완료. 별도 요청한 공용 담당의 `shared_profile_delete_20261126 isolated fixture`/작성자1/게시판779 활성행은 읽기조회0(`qa-root-profile-fixtures-active.json`), 임의 삭제하지 않았다.
- `qa-skills-primary-final-r2.json`: PC1440/390/낮은높이에서 기술 등록 primary/관련 프로필 outline을 육안 확인했다. 등록 열기→초안 입력→접기→명시 등록 재열기에도 같은 초안, 관련 프로필 소개 이동 유지, 업무쓰기0/API실패0. 최초 캡처는 목록 로딩 중이었고 필수 표기를 뺀 접근성 이름을 기다린 준비실패다. 목록 완료와 실제 `기술 이름(필수)`로 보완한 r2 원본3개를 유효 근거로 사용했다.
- `qa-skills-reader-final.json`: 일반사용자 등록버튼0, 권한안내와 프로필 관련이동 유지. 공용 담당은 후보5에서 local/SSE×PC390 프로필503·재조회·지연옛응답을 별도로 검수했다. 이 결과와 SNS 소유 정상/실패 증거를 구분한다.

## SNS 소유 후보 동결 및 공용 검수 인수

- 공용 소유자 `output/playwright/shared-editor-ux-20261126/profile-deleted-r7.json`: local/SSE×1440/390 네 흐름 모두 삭제200→author조회503 동안 즉시 대상 제거·다른 카드/프로필초안 보존→명시 재조회200/reload를 확인했다. SSE 실제 옛 응답 지연 후 재등장0과 수신 최소2키를 CDP로 대조했다. 정상 API/console/runtime오류0, 주입5035건은 별도로 기록했다. 전용 fixture8건 정상삭제200, 이미지 전후동일·공용14파일해시차이0, 담당이 PC390 원본을 직접 확인하고 브라우저를 닫았다.
- SNS 자체 검수 브라우저 `sns-sse-admin`/`sns-sse-reader`도 정상 종료했다. 보류route/임시이용권변경/미정리 사고글은 없다. 재현·재검수에 필요한 일반 QA 게시판·게시물·기술 fixture는 격리 DB에 유지하며 다른 소유 데이터는 변경하지 않는다.
- 현재 SNS 제품 소스는 `source-candidate-9.json`, 서버 후보 입력은 `source-server-candidate-3.json`으로 동결한다. 추가 SNS 제품 변경 계획은 없으며 공용 조율에서 새 결함이 확인되면 후보와 증거를 구분해 후속 처리한다. 실행본은 QA3504/4504이며 실제3004/4000 배포와 최종5웹/서버 platform-guard는 공통 조율 소유로 남는다.

## 2026-11-27 공용 탭 이동 후속 인계

- 공용 담당이 PMS에서 명시적인 대상 이동 시 초안 폐기를 승인해도 기존 초안이 남는 경로와 이전 새로고침의 늦은 완료를 재현해 `packages/web-shell/src/mdi-lifecycle.ts`를 보완했다. 공용 담당 통보 기준 실제5앱 store 회귀와 shell 타입은 통과했다. PMS 후보8 실화면 결과도 후속 인수했으며 SNS 자체 실화면 통과로 확대하지 않는다.
- `output/playwright/shared-editor-ux-20261126/navigate-discard-candidate8.json`을 읽어 PC1440/390의 취소 초안 유지·동일 목적지 재시도·폐기 확정 후 기존 편집창 종료·깨끗한 재열기 등14검사 통과, 오류/쓰기0, 이미지 전후 `286ed1b4cbf297a4cb29418dfe8ddaca1fa0992b83a4f2d1669c3300932ba538` 동일, 공용15파일 차이0과 브라우저 종료를 확인했다. 원본2장 직접 검토는 공용 담당의 증거다. 늦은 새로고침 완료 차단은5앱 store 회귀 근거로 구분하고 이 브라우저14검사에 포함시키지 않는다.
- `output/playwright/shared-editor-ux-20261126/source-shared-navigate-discard.json`의15파일 지문을 읽어 현재 소스와 대조했다. SNS 후보5의 `source-candidate-9.json` 대비 차이는 `mdi-lifecycle.ts`1개이며 기존 공용14파일은 동일하다. 기존 SNS QA 후보5는 이 후속 변경을 포함하지 않는다.
- 이 변경은 공용 담당 단일 소유로 유지하며 최종5웹 빌드와 앱별 이동·폐기·새로고침 회귀에 별도로 포함한다. 이번 인계로 SNS 개별 빌드·QA 교체·운영 반영은 수행하지 않았다. 이전 후보 검수 근거와 후속 통합 검수를 구분한다.

## 2026-11-27 공용 알림 표시 후속 인계

- 공용 담당이 PMS의 실제 장문 SSE 알림이390px 화면의 폼을 크게 가리는 문제를 재현해 알림 미리보기와 원문 열람을 보완 중이라고 전달했다. 현재 소스에서 공용 `notification-toast.tsx`의 제목/본문 각각2줄 미리보기, `notification-center.tsx`의 전체 내용/내용 접기, SNS `HeaderNotifications.tsx`의 기존 `toast.info`에 공용 표현을 연결한 것을 읽기 확인했다.
- 공용 담당 소유의 표시 변경이며 SNS 알림 처리나 별도 원자 구현을 추가하지 않는다. 서버·수신 권한·원문·대상 열기·읽음 동작 보존은 전달된 계약이며, 최종 후보의 실제 회귀와 구분한다. 최초 인계의 타입/필수 검사·PMS 실화면 대기 상태는 아래 후속 증거로 갱신했다.
- `shared-editor-ux-20261126/notification-preview-candidate15.json`을 읽어 PMS 후보15 PC1440/390 장문8검사 통과를 확인했다. 제목/본문 각각2줄·토스트131.375px, 원문 끝 스크롤, 키보드 펼침/접기·읽음/안읽음 및 기존 reports 대상 문맥을 확인한 **UI 이벤트/API fixture 검사**다. 읽음 변경 요청6건은 서버 전달 없이 차단했고 오류0이다. 공용 담당이 통보한 짧은 알림4검사·원본4장 육안 확인 및 PMS 실제 보고 SSE111.875px/반려 폼 작업 표시 증거는 이 주입 검사와 구분한다.
- `source-shared-notification-preview.json`의7파일 지문은 현재 소스와 일치했다. manifest에 shell build·4소비앱 타입·최종 preflight 통과와 이미지 전후 `9abddc51796c38fb8b7bc446339deed51761ccc99b16dde4059c2a6ce3fb8143` 동일이 기록됐다. SNS 후보5에는 미포함이며 DMS severity 실화면과 최종5웹 통합 검수는 계속 잔여다.
- 기존 공용15파일 지문 및 SNS 후보5 증거 이후 변경이다. SNS 개별 빌드·제품 수정·QA 교체 없이 최종 통합 후보에 포함하고, 모바일 알림 미리보기·원문 펼침/접기·대상 이동·읽음 회귀를 별도로 확인한다.

## 2026-11-27 공용 설정 안내 슬롯 후속 인계

- 공용 담당이 BMS 회사/견적 화면의 오류 안내가 본문 스크롤 위에 숨는 재현을 근거로 `SettingsPage`에 optional `headerSlot`을 추가했다고 전달했다. `packages/web-shell/src/settings-page.tsx`에서 선택적 속성과 본문 밖 헤더 연결을 읽기 확인했다. 기존 본문 슬롯과 기본 배치를 유지하는 공용 담당 소유 변경이며 SNS 소비부를 별도로 수정하지 않는다.
- `shared-editor-ux-20261126/source-shared-settings-feedback.json`의1파일 지문이 현재 소스와 일치했다. manifest의 preflight·shell build·5앱 frame 소스 검사는 exit0이며 실제 BMS 회사/견적 후보, 최종5웹 빌드 및 기존 소비자의 실화면 회귀·운영 적용은 대기 상태다. 소스 검사 통과를 브라우저 통과로 확대하지 않는다.
- SNS 후보5에는 이 후속 변경이 포함되지 않는다. 개별 빌드·QA 교체 없이 최종 통합의 공용 계정 설정 기본 배치·저장·초안·오류 복구 회귀에 별도로 포함한다.

## 2026-11-30 작업 복구 및 통합 인수 준비

- `output/checkpoints/devmux-recovery-20261130/recovery.json`의 공용 규칙과 SNS 3번 담당 범위를 인수했다. BMS49 검수 이후 최종 통합 순서를 유지하며 SNS 제품을 다시 수정하거나 기존 검수를 새 실행 결과로 계산하지 않는다.
- `sns-source-runtime.json` 읽기 대조: 후보9의 기존325파일 중 누락0, 변경5개는 알림 소비부와 공용 index/탭/알림센터/설정 후속이다. 기존 manifest 밖 신규 `notification-toast.tsx`1개도 별도로 확인했다. SNS 도메인 소스 변경은 없다. 서버 후보3의 기존828파일에는 BMS/PMS/types 후속17개 차이가 있으므로 이전 API3을 최신 통합 서버로 간주하지 않는다.
- 웹5/API3 컨테이너는 정지 상태이며 이미지 ID는 기존 후보와 동일하다. 두 컨테이너 모두 호스트 mount와 tmpfs가 없다. 호스트 `/tmp`의 전용 자산 사본·브라우저 설정·빌드 로그는 소실됐지만 정지 API3 안의 문서90파일과 SNS 첨부6파일은 이전 자산 manifest의 SHA256과 모두 일치한다(`sns-asset-preservation.json`). 문서90파일은 복사본 목록이며 DB 활성 문서 수86과 구분한다.
- `sns-db-boundary.json`: 복제 DB `sns_ux_20261126`의 완료 migration28/미완료0, 활성86문서 경로·내용 해시와 첨부6개 경로·크기 대조 차이0이다. API의 복제 DB 연결, 웹의 API3 프록시, 메일 outbox/PMS worker 비활성 설정을 읽기 확인했다. 첫 DB 결과 파서의 여러 줄 JSON 처리 실패는 준비 실패로 기록했고 읽기 전용 재실행으로 확인했다. 이번 확인에서 DB 쓰기와 컨테이너 기동은 없다.
- 최종 통합 인수표는 `output/checkpoints/devmux-recovery-20261130/sns-integration-handoff.md`에 기록했다. 기동 직전 포트·잠금·DB·자산·부수 효과 차단을 다시 확인하며, 사라진 `/tmp`를 빈 경로로 마운트하지 않는다. 기존 API3 내부 자산을 검증된 복구 원본으로 사용할 수 있지만 다음 서버 후보에도 복제 DB와의 대조가 필요하다. 브라우저 설정은 정상 UI 로그인 helper와 기존 검수 소스로 재구성하며 비밀값을 출력하지 않는다.
- 최종 후보에서 삭제/SSE·실패 후 초안 복구와 공용 탭·알림·계정 설정 후속을 실제 브라우저로 검수한다. 현재는 복구 준비 상태이며 최신 통합 빌드·실화면·운영 반영 통과가 아니다.

## 2026-12-02 최종 통합 QA의 공용 영향·실제 연결 검수

- BMS90/API15 기능 보완 동결 뒤 준비된 SNS3494/API4401, 복제 DB `bms_ux_20261126`를 인수했다. SNS 이미지 `9eb4e5d18fc23ac12f9e44265a8dd04163712c3b321f668cabf445644ba8a78e`, API `5825b0a9c277e59961e704de7694e1d7670cc471f568da7f765c2339746f7181`의 컨테이너 ID·이미지를 전후 직접 대조했다. 근거는 `output/playwright/sns-final-integration-20261202/`다. 이전 SNS 복제DB의 게시물·첨부 검수를 새 DB에 옮겨 계산하지 않는다.
- 정상 UI 로그인 후 업무 직접조회4401/공용 프록시3494를 확인하고 비인증 업무 변경을 차단했다. 최신 조율 지시에 따라 완료된 삭제/SSE/권한 개별 분모를 반복하지 않고 남은 공용 소비·실제 연결·긴 대상 표시만 확인했다. 실제3004/4000 접근·제품 수정·새 빌드는 없다.
- `skills-navigation-r2.json`: PC1440/390 기술 관리→프로필 소개 실제 도착, 기술 탭 왕복 초안 보존, 닫기 취소·명시 폐기 후 빈 재열기10확인. 관련 이동은 기존 탭을 유지하므로 확인창을 기대한 r1은 검수 조건 오류로 보존했다. 주 작업·보조 링크·프로필 도착 원본을 직접 확인했다.
- `notification-final-r3.json`: PC1440/390 장문 제목·본문 각각2줄/토스트131.375px, 실제 휠로 원문 끝 도달, 키보드 펼침/접기·읽음 전환·기술 관리 도착6묶음 확인. UI 이벤트/API fixture이며 실제 서버 SSE 수신권한 검수는 아니다. 최종 묶음의 읽음6요청은 전송 없이 응답했다. r1 동일ID 중복 알림 대기 실패와 r2 애니메이션/원문 끝 노출 근거 부족을 구분하고 r3에서 보강했다. 캡처는 같은 파일명으로 후속 덮어쓰기됐으므로 현재 알림 PNG는 r3 근거로만 사용한다. 모바일 미리보기와 원문 끝을 직접 확인했다.
- `settings-final.json`: PC1440/390×600의 저장2요청을 모두 보류·차단 후503으로 응답했다. pending 잠금·실패초안/버튼 복구, 닫기 취소·폐기 후 기준선, 하단 버튼 접근10확인은 통과했다. **오류 표시 사용성은 미통과:** 하단에서 고정 헤더 저장을 누르면 오류가 스크롤 본문 위에 남아 PC y=-173, 모바일 y=-945로 화면 밖이다. `settings-failure-before-scroll-{desktop,mobile-low}.png`와 수동 스크롤 후 원본을 분리했다. 공용 담당이 필수 미인수 결함으로 접수해 `user-surface.tsx`의 설정 오류와 공용 설정 헤더 연결 보완을 소유한다. 이번 SNS 검수에서 제품은 수정하지 않았다.
- `read-links.json`: 실제 게시물900001의 피드→상세→피드 복귀와 작성자3 프로필 소개·타인 편집 미노출을 PC/모바일6확인했다. `long-title.json`은 같은 게시물 GET 응답의 제목만216자로 바꾼 표시 fixture이며1280×600/390×600 가로 넘침0·스크롤 후 작업 도달·피드 복귀를 확인했다. 긴 제목과 작업의 동시 가시성이나 실제 저장 검수로 확대하지 않는다. 상세·긴 제목·하단 작업 원본을 직접 확인했다.
- `final-observation.json`: 정상 API 실패0·runtime오류0·예상 밖 업무 요청0. 의도적 설정5034건과 대응 console4건은 별도다. 선행 시도를 포함한 알림15건과 설정4건의 총19업무 요청은 모두 브라우저 응답으로 처리해 서버 전달0이다. sandbox 세션 소실과 인증 조회 POST `/auth/me`를 잘못 차단한503은 준비 실패로 구분했다. 비밀값은 결과에 기록하지 않았다.
- 보류 route 해제·SNS 전용 브라우저 종료, 이미지 전후 동일을 확인했다. 공용 설정 오류 보완 후 최신5웹 후보와 영향 검수, 실제 실행본 반영/읽기 회귀는 계속 남아 있다.

## 미검증 및 다음 단계

위 전수 목록의 `현재 조사` 열은 초기 조사 기록이며 후속 증거는 후보별 절에 기록했다. 이미지/쓰기 권한/다량 게시판/실패복구 중 실행한 범위는 해당 증거로 대체하되 만료 권한·반려/철회·계정 비밀번호 변경·서비스 공개 복구 등 미실행 상태를 전수 통과로 확대하지 않는다. 기본 본문39상태·후보5 변경 화면·공용 프로필 삭제 후속 및 최신 SNS 필수 검사는 위 범위에서 완료했다. 운영 반영·최종 통합 서버/5웹 검증은 공통 조율 단계이며 아직 완료가 아니다.

## Changelog

- 2026-11-26: 최신 BMS/DB28 기준선, 전체 화면·상태 목록과 코드상 문제 후보 및 공용 설계 초안 등록. 조사 중이며 구현 완료가 아님.
