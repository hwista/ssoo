# Git 원격 교통 정리 (GitLab 사내 정본 · GitHub 개인 백업)

> 최종 업데이트: 2026-12-29 · 규칙 `CORE-GATE-01`, `CORE-GATE-05`

## 역할

| 원격 | 위치 | 역할 | CI |
|------|------|------|----|
| `gitlab` `LSITC_WEB/LSWIKI` `development` | 사내망(`10.125.31.72:8010`)에서만 접근 | 팀 통합 정본, 배포 기준 | 정식 게이트 `pnpm verify:core` |
| `origin` GitHub | 어디서나 접근 | 개인 백업, 사외 작업 이어받기 | 없음(트리거를 두지 않는다) |

GitLab에 반영되지 않은 커밋은 CI를 통과하지 않은 상태다. GitHub에 올라갔다고 검증된 것이 아니다.

## 명령 하나로 처리: `pnpm run codex:workspace-publish`

스크립트(`.codex/scripts/workspace-publish.sh`)가 장소에 따라 알아서 나눈다.

| 순서 | 사내(GitLab 닿음) | 사외(GitLab 닿지 않음) |
|------|------------------|-----------------------|
| 0 | GitHub 브랜치에 로컬에 없는 커밋(다른 PC의 백업)이 있으면 중단 | 같음 |
| 1 | GitLab이 로컬보다 앞서 있으면 중단 → `codex:workspace-sync-from-gitlab` | 생략 |
| 2 | GitHub push | GitHub push |
| 3 | GitLab push 후 일치 확인, 반영 표시(`git config codex.gitlabLastPublished`) 기록 | 생략. 마지막 GitLab 반영 이후 대기 커밋 수를 출력 |

- GitLab에 닿는지는 TCP 연결로 판단한다(기본 5초, `WORKSPACE_GITLAB_PROBE_TIMEOUT`).
- 닿는데 인증·권한·fast-forward 문제로 실패하면 백업 모드로 넘어가지 않고 실패한다. 사내에서 GitLab 반영이 조용히 빠지는 것을 막기 위해서다.
- 반드시 GitLab까지 반영해야 하는 상황이면 `WORKSPACE_PUBLISH_REQUIRE_GITLAB=1`로 실행한다. 닿지 않으면 실패한다.
- `git push origin`을 직접 하면 push-guard가 막는다(HEAD가 GitLab 반영 표시와 다를 때). 사외에서도 publish 명령을 쓴다.

## 흐름

**사외에서 작업**

1. 다른 PC라면 GitHub에서 받는다: `git pull --ff-only origin <브랜치>`
2. 작업·커밋(pre-commit 검사는 장소와 무관하게 동작)
3. `pnpm run codex:workspace-publish` → GitHub만 push, "GitLab pending N" 출력

**사내로 돌아와서**

1. 사외에서 다른 PC로 작업했다면 `git pull --ff-only origin <브랜치>` (0단계가 빠뜨림을 막는다)
2. 팀 변경 반영: `pnpm run codex:workspace-sync-from-gitlab`
3. 로컬 확인: `pnpm verify:core`
4. `pnpm run codex:workspace-publish` → GitHub·GitLab 모두 push, GitLab CI 실행

## 주의

- GitHub `origin`은 공개 저장소다. 실제 조직·계정 데이터는 비공개 GitLab 저장소(`docs/common/guides/org-account-data.md`)에만 둔다.
- GitHub에서 다른 사람의 변경을 받는 흐름은 없다. 팀 변경은 언제나 GitLab에서 들어온다.

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-29 | 최초 작성. 사외(GitLab 불통) 백업 모드, GitHub 선행 커밋 확인, `CORE-GATE-05` 등록 |
