# 에이전트 문서 동기화 체크리스트

원칙·금지·코어 규칙은 `.github/standards/rules.json`만 고치고 `pnpm rules:write`로 `CLAUDE.md`·`.codex/instructions/codex-instructions.md`·`.github/copilot-instructions.md`의 생성 블록(`ssoo-rules:*`)을 갱신합니다. 생성 블록은 직접 고치지 않으며, `pnpm rules:verify`(preflight 포함)가 블록 일치와 강제 장치 존재를 검사합니다.

그 밖의 규칙은 정본(`.github/`) 수정 후 아래 순서로 미러를 반영합니다.

1. `.github/copilot-instructions.md` 또는 `.github/instructions/*` 수정
2. `CLAUDE.md` 미러 반영
3. `apps/web/dms/CLAUDE.md` 미러 반영 (DMS 관련 변경 시)
4. `.codex/instructions/*` 미러 반영 (필요 시)
5. `pnpm run codex:verify-sync` 실행
6. `pnpm run codex:preflight` 실행
