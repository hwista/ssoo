import { SsooWorkspaceSection } from '@ssoo/web-shell';
import type { ProjectEventStatusCode } from '@ssoo/types/pms';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
export const PRIORITY_LABELS: Record<string, string> = {
  critical: '긴급',
  high: '높음',
  normal: '보통',
  low: '낮음',
};

export const PROJECT_ISSUE_STATUS_LABELS: Record<string, string> = {
  open: '등록',
  in_progress: '처리중',
  resolved: '해결',
  closed: '종료',
  deferred: '보류',
};

export const PROJECT_ISSUE_TYPE_LABELS: Record<string, string> = {
  bug: '버그',
  impediment: '장애',
  inquiry: '문의',
  improvement: '개선',
};

export const REQUIREMENT_STATUS_LABELS: Record<string, string> = {
  open: '열림',
  in_progress: '진행중',
  done: '완료',
  closed: '종료',
};

export const RISK_STATUS_LABELS: Record<string, string> = {
  identified: '식별',
  monitoring: '모니터링',
  mitigated: '대응완료',
  closed: '종결',
};

export const CHANGE_STATUS_LABELS: Record<string, string> = {
  requested: '요청',
  reviewing: '검토중',
  approved: '승인',
  rejected: '반려',
  implemented: '반영완료',
};

export const EVENT_STATUS_LABELS: Record<string, string> = {
  planned: '예정',
  completed: '완료',
  cancelled: '취소',
};

export const EVENT_CURRENT_STATUS_LABELS: Record<ProjectEventStatusCode, string> = {
  planned: '예정',
  completed: '완료',
  cancelled: '취소',
  approval_requested: '승인 요청',
  approved: '승인 완료',
  rejected: '반려',
};

export const EVENT_TYPE_LABELS: Record<string, string> = {
  general: '일반',
  meeting: '미팅',
  report: '보고',
  review: '검토',
  handoff: '인계',
};

export const SCALE_LABELS: Record<string, string> = {
  high: '높음',
  medium: '보통',
  low: '낮음',
};

export const INITIAL_PROJECT_ISSUE_FORM = {
  issueCode: '',
  issueTitle: '',
  issueTypeCode: 'bug',
  statusCode: 'open',
  priorityCode: 'normal',
  description: '',
};

export const INITIAL_REQUIREMENT_FORM = {
  requirementCode: '',
  requirementTitle: '',
  statusCode: 'open',
  priorityCode: 'normal',
  description: '',
};

export const INITIAL_RISK_FORM = {
  riskCode: '',
  riskTitle: '',
  statusCode: 'identified',
  impactCode: 'medium',
  likelihoodCode: 'medium',
  description: '',
  responsePlan: '',
};

export const INITIAL_CHANGE_FORM = {
  changeCode: '',
  changeTitle: '',
  statusCode: 'requested',
  priorityCode: 'normal',
  description: '',
};

export const INITIAL_EVENT_FORM = {
  eventCode: '',
  eventName: '',
  eventTypeCode: 'general',
  statusCode: 'planned',
  scheduledAt: '',
  summary: '',
};

export interface PanelFrameProps {
  title: string;
  description?: string;
  count: number;
  icon: React.ComponentType<{ className?: string }>;
  canManage: boolean;
  createLabel: string;
  onCreateClick: () => void;
  secondaryActions?: React.ReactNode;
  children: React.ReactNode;
}

export function PanelFrame({
  title,
  description,
  count,
  icon: Icon,
  canManage,
  createLabel,
  onCreateClick,
  secondaryActions,
  children,
}: PanelFrameProps) {
  return (
    <SsooWorkspaceSection layout="scroll" title={<span className="flex items-center gap-2"><Icon className="h-4 w-4" />{title} ({count})</span>}
      description={description} actions={<>
        {canManage && <Button size="sm" onClick={onCreateClick}><Plus className="h-4 w-4" />{createLabel}</Button>}
        {secondaryActions}
      </>}>
      {children}
    </SsooWorkspaceSection>
  );
}

export function ControlMetaField({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-caption-2xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm text-foreground">{children}</div>
    </div>
  );
}

export function ControlMobileCard({
  code,
  itemId,
  title,
  children,
  action,
}: {
  code: string;
  itemId: string;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div data-pms-item={code} data-pms-item-id={itemId} tabIndex={-1}>
      <SsooWorkspaceSection surface="panel" title={title} description={code} actions={action}>
        {children}
      </SsooWorkspaceSection>
    </div>
  );
}
