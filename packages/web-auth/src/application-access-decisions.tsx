'use client';

import type { AccessDecision, AccessEvidenceReason } from '@ssoo/types/common';
import { SsooWorkspaceSection } from '@ssoo/web-shell';
import { Badge } from '@ssoo/web-ui';

const DECISIONS: Record<AccessDecision['reason'], string> = {
  granted: '범위 할당으로 허용', 'not-granted': '적용되는 기능 할당 없음',
  'not-admitted': '앱 이용 자격 없음', 'explicit-revoke': '명시적 제한 적용',
  'protected-platform-role': '플랫폼 관리자 전용 기능', 'admission-restriction': '이용 자격 또는 기존 제한 적용',
};
const EVIDENCE: Record<AccessEvidenceReason, string> = {
  applied: '적용', inactive: '회수됨', 'not-started': '시작 전', expired: '기간 만료',
  'invalid-period': '유효하지 않은 기간', 'different-principal': '다른 부여 대상',
  'different-scope': '다른 업무 범위', 'missing-role': '역할 없음', 'inactive-role': '비활성 역할',
  'different-application': '다른 앱', 'permission-not-in-role': '이 역할에 기능 없음',
  'different-permission': '다른 기능',
};

/** Read-only evidence from the common evaluator, without an app-specific interpretation. */
export function SharedApplicationAccessDecisions({ decisions }: { decisions?: Record<string, AccessDecision> }) {
  const entries = Object.entries(decisions ?? {});
  if (!entries.length) return null;
  return <SsooWorkspaceSection surface="panel" aria-label="공통 범위 할당 판정">
    <h4 className="text-sm font-semibold">공통 범위 할당 판정</h4>
    {entries.map(([code, decision]) => <details key={code} className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer"><span className="break-all">{code}</span> <Badge variant={decision.allowed ? 'success' : 'muted'}>{DECISIONS[decision.reason]}</Badge></summary>
      <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{decision.evidence.map((entry, index) => <li key={`${entry.kind}:${entry.id}:${index}`}>
        {entry.kind === 'role' ? '역할 할당' : '권한 예외'} {entry.id}{entry.roleId ? ` · 역할 ${entry.roleId}` : ''} · {entry.effect === 'grant' ? '허용' : '제한'} · {EVIDENCE[entry.reason]}
      </li>)}</ul>
    </details>)}
  </SsooWorkspaceSection>;
}
