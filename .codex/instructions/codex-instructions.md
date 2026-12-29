# SSOO Codex Global Instructions

> 최종 업데이트: 2026-02-27
> Codex 전역 프로토콜 정본

<!-- ssoo-rules:principles:begin — .github/standards/rules.json 에서 생성. 직접 고치지 말고 pnpm rules:write -->
## 핵심 원칙 (12개)

1. **코드 정리** (`CORE-PRIN-01`): 사용 코드만 유지, 미사용 코드 즉시 삭제, 조기 추상화 금지
2. **코드-문서 동기화** (`CORE-PRIN-02`): 코드 변경 → 문서 갱신 → 커밋 (항상 동시 반영)
3. **증거 기반** (`CORE-PRIN-03`): 추정 금지, 파일 경로/라인번호 명시, "~일 것 같음" 금지
4. **승인 프로세스** (`CORE-PRIN-04`): 탐색 → 분석 → 계획 → 사용자 승인 → 실행
5. **점검 우선** (`CORE-PRIN-05`): 수정 전 반드시 탐색, "점검 → 분석 → 실행" 순서
6. **패키지 경계** (`CORE-PRIN-06`): `apps/` → `packages/` 방향만, 역방향/순환 참조 금지
7. **일관성** (`CORE-PRIN-07`): 기존 코드 패턴 참조 우선, 새 패턴 도입 시 사용자 승인 필요
8. **불확실성** (`CORE-PRIN-08`): 추정 대신 `[NEEDS CLARIFICATION: ...]` 사용 (최대 3개)
9. **사전 게이트** (`CORE-PRIN-09`): Simplicity, Anti-Abstraction, Integration 체크
10. **비판적 수용** (`CORE-PRIN-10`): 사용자 요청도 기술적 타당성 검증 후 수행, 무조건 긍정 금지
11. **기존 결과 보존** (`CORE-PRIN-11`): 새 작업이 기존 기능·동작·UI 외형을 왜곡·축소·변형 금지
12. **패턴 최우선 + 경계 관리** (`CORE-PRIN-12`): 워크스페이스 패턴 동일 적용, 역할/책임 경계 명확, 비대화 방지
<!-- ssoo-rules:principles:end -->

## Behavior Impact Gate

- 이미 구현되어 사용자가 볼 수 있는 화면, 버튼, 안내 문구, 오류/빈 상태, 수동 복구 동선, 권한 fallback 은 모두 사용자-visible 기능으로 취급한다.
- 사용자-visible 기능은 단순 미사용 코드나 dead code로 간주하지 않는다.
- 사용자가 명시적으로 지시하지 않은 삭제, 축소, 대체, 자동 병합, 다른 UI로 흡수하는 작업은 실행 전 사용자 확정 게이트를 거친다.
- 게이트 요청 시 기존 동작, 변경/제거 이유, 대체 사용자 동선, 실패 영향, 회귀 검증 방법을 함께 제시한다.
- 코드 정리 원칙과 충돌하면 기존 결과 보존과 사용자 확정 게이트가 우선한다.

## 폼·조회·선택 표현의 공용 계약

- 일반 화면·팝업의 폼은 `SsooFormGrid`/`SsooField`, 설정은 `SsooSettingsFields`로 열·span·라벨/컨트롤/안내를 정렬한다. 좁은 실제 컨테이너에서 열을 줄이며 앱 wrapper가 직접 필드의 subgrid를 끊지 않게 한다. 긴 메모·본문과 표·트리는 의미에 따라 full span 또는 `SsooFormRegion`을 명시한다.
- 대상 선택값은 readonly 입력으로 표시하고 찾기/변경·해제와 구분한다. 없음과 조회 미확인/실패를 혼동하지 않는다. 직접 편집하는 이름·검색어, enum Select, 다중 체크박스의 기존 기능을 일괄 대체하지 않는다.
- 같은 화면 조회 영역 펼침은 공용 Disclosure로 표시하고 업무 실행·다른 화면 이동과 구분한다. 평면 후보·조회표는 기존 DataGrid를 소비하며 별도 목록/페이지/카드 엔진을 만들지 않는다. 후보 적격·범위·권한·저장 처리는 담당 도메인이 소유한다.
- 전문 병합시트·행편집·WBS·트리·편집기·미디어의 의미와 조작은 보존한다. 공용 변경의 모든 영향 소비자와 연결 동선은 PC/모바일에서 기능·사용성을 나누어 검수한다. 대표 화면·정적 검사 통과를 전체 완료로 확대하지 않는다.
- 상세 정본: `docs/common/explanation/architecture/2026-12-04-form-layout-standardization.md`.

## 상위 범위 → 하위 대상 데이터 연계

- 사용자 확정(2026-12-03): 등록·수정·목록 검색·필터·대상 선택·화면 이동에서 실제 데이터 관계에 따라 상위 범위를 먼저 정하고 하위 후보를 좁힌다. 단순 필드 순서 변경으로 완료하지 않는다.
- 상위 조건은 후보 API·조회 캐시 키·페이지·선택 유효성·저장 검증까지 연결한다. 조건 변경 시 페이지와 종속 조회를 초기화하고 이전 응답이 새 범위의 후보·선택을 덮지 않게 한다.
- 기존 하위 선택은 새 범위에서 유효한 경우 유지한다. 관계 해제가 필요한 편집은 영향과 대상을 확인한 뒤 처리하고 취소하면 원값을 유지한다. 조회 실패·미확인 상태를 연결 없음으로 간주하지 않는다.
- 서버는 저장 시 권한과 실제 관계를 다시 검사한다. 명시한 상위 범위를 하위 선택의 값으로 조용히 바꾸지 않는다. 기존 생략 입력의 호환 처리는 명시 입력 검증과 구분한다.
- 공용 UI는 표현과 조립을 재사용하며 후보 적격·관계·변경 처리는 담당 도메인이 소유한다. 실제 의존성이 없는 필터를 억지 계층으로 만들거나 단계별 화면을 일괄 신설하지 않는다.
- 검수는 조건 변경·늦은 응답·선택 유지/해제·취소·화면 이동 문맥·서버 불일치 거부를 연결해서 수행한다. 조사한 대표 흐름을 전체 데이터의 연계 완료로 확대하지 않는다.

## 네이밍 규칙

| 대상 | 규칙 | 예시 |
|------|------|------|
| 컴포넌트 | PascalCase | `ProjectCard.tsx` |
| 훅 | use 접두사 + camelCase | `useAuth.ts` |
| 유틸 | camelCase | `formatDate.ts` |
| 타입/인터페이스 | PascalCase | `User`, `ProjectDto` |
| 상수 | UPPER_SNAKE_CASE | `DEFAULT_PAGE_SIZE` |
| 스토어 | kebab-case + `.store.ts` | `tab.store.ts` |
| 디렉토리-파일 | prefix 생략 | `editor/Toolbar.tsx` ✅, `editor/EditorToolbar.tsx` ❌ |

## 레이어 아키텍처

```
pages → templates → common → ui
  ↓
hooks → stores → lib/api
```

- 상위 → 하위만 참조 가능
- 역방향 참조 금지 (ui → pages ❌)
- 순환 참조 금지

## Codex 프로토콜 키워드

| 키워드 | 수행 항목 |
|--------|-----------|
| `CODEX 실행` | 브리핑 → 작업 → 문서화 → 검증 → 완료 보고 전체 실행 |
| `브리핑 필수` | 작업 시작 브리핑만 수행 |
| `문서화` | 문서 갱신 단계만 수행 |
| `검증 실행` | preflight + 설계된 검증 스크립트 실행 |
| `진행현황` | 작업 진행률 및 남은 항목 보고 |
| `커밋 전 확인` | 체크리스트와 커밋 후보 메시지 출력 |

## 작업 시작 브리핑 최소 항목

- 요청 요약
- 영향 경로
- 참조할 instruction 파일
- 실행 계획(단계/검증)

## 검증 기본 순서

1. `node .codex/scripts/verify-codex-sync.js`
2. `node .github/scripts/check-docs.js` (문서 영향 시)
3. `node .github/scripts/check-patterns.js` (코드 영향 시)
4. 필요 시 `node .github/scripts/check-design.js` + 앱 빌드

## 문서 계층 원칙

| 계층 | 경로 | 역할 |
|------|------|------|
| Codex 규칙 정본 | `.codex/instructions/` | Codex CLI 전용 |
| GitHubDocs 규칙 정본 | `.github/` | GitHub Copilot (전체 정본) |
| Claude Code 미러 | `CLAUDE.md` | Claude Code 전용 |
| 레포 산출물 정본 | `docs/`, `docs/dms/` | 배포용 문서 |

<!-- ssoo-rules:prohibitions:begin — .github/standards/rules.json 에서 생성. 직접 고치지 말고 pnpm rules:write -->
## 금지 사항 (20개)

각 항목 끝은 강제 수준이다: 강제(커밋·push·CI가 막음) · 부분(일부 범위·경고) · 리뷰(사람·에이전트 리뷰) · 미강제.

1. **와일드카드 export** (`export * from`) · `CORE-PROH-01` · 강제
2. **any 타입 사용** - `unknown` 또는 구체적 타입 사용 · `CORE-PROH-02` · 강제
3. **역방향 의존성** - ui가 pages 참조, packages가 apps 참조, 서버 common이 도메인 참조 · `CORE-PROH-03` · 부분
4. **미사용 코드 커밋** - Dead Code는 삭제 · `CORE-PROH-04` · 부분
5. **불필요한 추상화** - BaseService 등 · `CORE-PROH-05` · 리뷰
6. **문서 갱신 없이 코드 커밋** · `CORE-PROH-06` · 리뷰
7. **근거 없는 추정** - 증거 없이 "~일 것 같음" 금지 · `CORE-PROH-07` · 리뷰
8. **요청하지 않은 컨테이너 래핑** - 컨트롤 요청 시 컨트롤만 생성 · `CORE-PROH-08` · 리뷰
9. **디렉토리명 접두사 파일명 중복** - `editor/EditorToolbar.tsx` 금지 · `CORE-PROH-09` · 부분
10. **사용자 요청의 무조건적 수용/긍정** - 기술적 타당성 검증 없이 그대로 수행 · `CORE-PROH-10` · 리뷰
11. **기존 기능·동작·UI 외형의 왜곡/축소/변형** - 새 작업이 기존 결과물을 훼손 · `CORE-PROH-11` · 리뷰
12. **역할/책임 경계 무시한 비대 모듈** - 하나의 파일/컴포넌트에 과도한 책임 집중 · `CORE-PROH-12` · 리뷰
13. **DMS에서 `@ssoo/database` 직접 import 또는 Next API 프록시 경계 우회** - DMS는 웹 앱이며 DB 접근은 서버/플랫폼 경계를 통해 관리 · `CORE-PROH-13` · 부분
14. **사용자-visible 기능의 임의 제거/대체** - 명시 지시 없는 화면·버튼·복구 동선·상태 표현 제거는 Behavior Impact Gate 없이 수행 금지 · `CORE-PROH-14` · 리뷰
15. **Controller에서 Prisma 직접 사용** - `DatabaseService`는 서비스 계층에서만 사용 · `CORE-PROH-15` · 미강제
16. **공용 패키지로 흡수 가능한 기능의 앱별 중복 구현** - 인증 `@ssoo/web-auth`, 셸 `@ssoo/web-shell`, UI `@ssoo/web-ui`, 계약 `@ssoo/types`를 우선 확장 · `CORE-PROH-16` · 리뷰
17. **BigInt ID를 API/공유 타입 경계에서 number로 다루기** - 응답에서는 string · `CORE-PROH-17` · 미강제
18. **PMS 새 페이지 path 추가 시 `ContentArea.tsx` 매핑 누락** · `CORE-PROH-18` · 부분
19. **Prisma schema에 도메인 스키마 간 직접 FK 추가** - 도메인(pms·dms·sns·bms) 사이는 애플리케이션 레벨 조인, 도메인 → common FK만 허용 · `CORE-PROH-19` · 강제
20. **규칙 정본 변경 후 생성·동기화 검사 누락** - `.github/standards/rules.json` 수정 뒤 `pnpm rules:write`, `pnpm run codex:verify-sync` · `CORE-PROH-20` · 강제
<!-- ssoo-rules:prohibitions:end -->

## 커밋 메시지 형식

```
<type>(<scope>): <subject>

Type: feat|fix|docs|style|refactor|perf|test|chore
Scope: server|web-pms|web-dms|database|types|docs
```

## UI 디자인 규칙

- 요청한 컨트롤만 생성, 요청하지 않은 컨테이너 감싸기 금지
- 컨트롤 높이 표준 준수 (세부 값은 각 도메인 design-system.md 참조)
- 폰트는 전역 정의 상속, 개별 폰트 정의 금지 (`font-mono`, `font-sans`만 허용)

## 품질 게이트 체크리스트

작업 완료 전 확인:

- [ ] 코드 변경 완료
- [ ] 관련 문서 Changelog 업데이트
- [ ] Dead Code 없음 확인
- [ ] any 타입 없음 확인
- [ ] 린트/빌드 오류 없음
- [ ] 검증 스크립트 통과

## 동기화 규칙

- 핵심 섹션은 `.codex/config/sync-manifest.json` 기준으로 자동 검증
- 불일치 발생 시 GitHubDocs 정본 → Codex 미러 → CLAUDE.md 미러 순서로 업데이트
- 검증 실패 상태에서 커밋/푸시 진행 금지

## 멀티 에이전트 동기화

- 정본: `.github/` (GitHub Copilot)
- 미러: `.codex/instructions/` (Codex CLI), `CLAUDE.md` (Claude Code)
- 규칙 변경 시: 정본 먼저 → 미러 반영 → `verify-codex-sync.js` 실행
- 검증 실패 시 커밋 차단

## Changelog

| 날짜 | 변경 내용 |
|------|-----------|
| 2026-07-10 | Behavior Impact Gate 추가: 사용자-visible 기능·복구 동선은 dead code로 간주하지 않고 명시 지시 없는 삭제/대체 전 사용자 확정 게이트를 요구 |
| 2026-02-27 | 핵심 원칙 3개 추가 (10.비판적 수용, 11.기존 결과 보존, 12.패턴 최우선+경계 관리), 금지 사항 3개 추가 |
| 2026-02-27 | 3-에이전트 하모나이제이션: 원칙 12개로 확장, 네이밍/레이어/금지 12개/UI/커밋/품질게이트/멀티에이전트 섹션 추가 |
| 2026-02-25 | 요청 해석 원칙 추가(지시 범위 준수, 모호 시 질문, 과대 해석 금지) |
| 2026-02-22 | Codex 전역 정본 신설 |
