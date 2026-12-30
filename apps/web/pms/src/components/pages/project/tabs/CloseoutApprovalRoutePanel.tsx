'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';
import {
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  SsooWorkspaceDialogContent,
  SsooField,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooErrorNotice,
  SsooGridActions,
} from '@ssoo/web-shell';

import { useAuthStore } from '@/stores';


import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Route, Trash2, X } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeProps } from '@ssoo/web-ui';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type {
  CloseoutApprovalDecisionStatusCode,
  ProjectCloseoutApprovalStep,
  ProjectMember,
} from '@/lib/api/endpoints/projects';

const APPROVAL_STATUS_LABELS: Record<string, string> = {
  pending: '대기',
  approved: '승인',
  rejected: '반려',
  skipped: '건너뜀',
};

const APPROVAL_STATUS_VARIANTS: Record<string, BadgeProps['variant']> = {
  pending: 'info',
  approved: 'success',
  rejected: 'danger',
  skipped: 'accent',
};

interface ApprovalRouteMemberOption {
  value: string;
  label: string;
}

export interface CloseoutApprovalFailure { title: string; description: string; error: unknown }
export type CloseoutApprovalFailureHandler = (failure: CloseoutApprovalFailure) => boolean;

interface CloseoutApprovalRouteSource {
  recordKey: string;
  grid?: boolean;
  title: string;
  targetLabel?: string;
  steps: ProjectCloseoutApprovalStep[];
  members: ProjectMember[];
  disabled?: boolean;
  decisionDisabled?: boolean;
  isSaving?: boolean;
  isDeciding?: boolean;
  onSave: (approverUserIds: string[], onFailure?: CloseoutApprovalFailureHandler) => Promise<boolean>;
  onDecide: (approvalStepId: string, approvalStatusCode: CloseoutApprovalDecisionStatusCode, memo?: string, onFailure?: CloseoutApprovalFailureHandler) => Promise<boolean>;
}

interface CloseoutApprovalRoutePanelProps extends CloseoutApprovalRouteSource {
  onEdit: (key: string, stepId?: string) => void;
}

export function CloseoutApprovalRoutePanel({
  recordKey,
  onEdit,
  grid = false,
  title,
  steps,
  members,
  disabled = false,
  decisionDisabled = false,
  isSaving = false,
  isDeciding = false,
  onSave,
  onDecide,
}: CloseoutApprovalRoutePanelProps) {
  const currentUserId = useAuthStore(state => state.user?.userId);
  const ActionGroup = grid ? SsooGridActions : 'div';
  const [saveFailed, setSaveFailed] = useState(false);
  const [decisionFailed, setDecisionFailed] = useState(false);
  const inFlight = useRef(false);
  const memberOptions = useMemo(() => buildMemberOptions(members), [members]);
  const isCurrentMember = memberOptions.some(option => option.value === String(currentUserId));
  const sortedSteps = [...steps].sort((a, b) => a.sequenceNo - b.sequenceNo);
  const pendingSteps = sortedSteps.filter(step => step.isActive && step.approvalStatusCode === 'pending' && String(step.approverUserId) === String(currentUserId));

  const decide = async (stepId: string, status: CloseoutApprovalDecisionStatusCode) => {
    if (inFlight.current || isDeciding || decisionDisabled || !isCurrentMember) return;
    inFlight.current = true; setDecisionFailed(false);
    try { setDecisionFailed(!await onDecide(stepId, status)); }
    catch { setDecisionFailed(true); }
    finally { inFlight.current = false; }
  };

  return (
    <div className="mt-3 border-t pt-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Route className="h-3.5 w-3.5" />
            {title}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sortedSteps.length === 0 ? (
              <Badge variant="muted">승인선 없음</Badge>
            ) : (
              sortedSteps.map((step) => (
                <div key={String(step.approvalStepId)} className="space-y-1"><Badge
                  variant={APPROVAL_STATUS_VARIANTS[step.approvalStatusCode] ?? 'muted'}
                >
                  {step.sequenceNo}. {formatApproverLabel(members, step.approverUserId)} · {APPROVAL_STATUS_LABELS[step.approvalStatusCode] ?? step.approvalStatusCode}
                </Badge>{step.memo && <p className="text-xs text-muted-foreground">{step.approvalStatusCode === 'rejected' ? '반려 사유' : '승인 의견'}: {step.memo}</p>}</div>
              ))
            )}
          </div>
        </div>
        <Button
          variant="outline"
          size={grid ? "gridAction" : "sm"}
          className="w-full shrink-0 sm:w-auto"
          data-pms-approval-trigger={`${recordKey}:route`}
          onClick={() => onEdit(recordKey)}
          disabled={disabled || isSaving || isDeciding || memberOptions.length === 0}
        >
          <Route className="h-4 w-4" />
          승인선 설정
        </Button>
      </div>

      {pendingSteps.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {pendingSteps.map((step) => (
            <ActionGroup key={String(step.approvalStepId)} className={grid ? undefined : "flex items-center gap-1"}>
              <Button
                variant="outline"
                size={grid ? "gridAction" : "sm"}
                onClick={() => decide(String(step.approvalStepId), 'approved')}
                disabled={decisionDisabled || !isCurrentMember || isDeciding}
              >
                <Check className="h-4 w-4" />
                {step.sequenceNo}단계 승인
              </Button>
              <Button
                variant="outline"
                size={grid ? "gridAction" : "sm"}
                data-pms-approval-trigger={`${recordKey}:${step.approvalStepId}`}
                onClick={() => onEdit(recordKey, String(step.approvalStepId))}
                disabled={decisionDisabled || !isCurrentMember || isDeciding}
              >
                <X className="h-4 w-4" />
                {step.sequenceNo}단계 반려
              </Button>
            </ActionGroup>
          ))}
        </div>
      )}

      {sortedSteps.some(step => step.approvalStatusCode === 'rejected') && !disabled && <div className="mt-2 space-y-1">
        <Button variant="outline" size={grid ? 'gridAction' : 'sm'} disabled={isSaving || isDeciding} onClick={async () => {
          if (inFlight.current || disabled || isSaving || isDeciding) return;
          inFlight.current = true; setSaveFailed(false);
          try { setSaveFailed(!await onSave(sortedSteps.map(step => String(step.approverUserId)))); }
          catch { setSaveFailed(true); }
          finally { inFlight.current = false; }
        }}>보완 후 승인 다시 요청</Button>
        <p className="text-xs text-muted-foreground">보완한 내용을 같은 승인자에게 다시 요청합니다. 모든 승인 단계가 대기로 돌아갑니다.</p>
        {saveFailed && <SsooErrorNotice compact>재승인 요청을 저장하지 못했습니다. 승인자의 현재 참여 상태를 확인한 뒤 다시 시도해 주세요.</SsooErrorNotice>}
      </div>}

      {pendingSteps.length > 0 && !isCurrentMember && <SsooErrorNotice as="p" compact>현재 참여 기간에 해당하지 않아 승인할 수 없습니다. 프로젝트 관리자에게 승인선 변경을 요청해 주세요.</SsooErrorNotice>}
      {decisionFailed && <SsooErrorNotice as="p" compact>승인 결과를 저장하지 못했습니다. 현재 지정 승인자와 참여 상태를 확인한 뒤 다시 시도해 주세요.</SsooErrorNotice>}

    </div>
  );
}

/** Own the editor beside the list: a removed row must not destroy its draft. */
export function useCloseoutApprovalEditor(sources: CloseoutApprovalRouteSource[]) {
  const latest = useRef(sources); latest.current = sources;
  const occupied = useRef(false);
  const sequence = useRef(0);
  const [request, setRequest] = useState<{ initial: CloseoutApprovalRouteSource; stepId?: string; sequence: number } | null>(null);
  return {
    open: (recordKey: string, stepId?: string) => {
      const initial = latest.current.find(source => source.recordKey === recordKey);
      if (!initial || occupied.current || initial.isSaving || initial.isDeciding || (stepId ? initial.decisionDisabled : initial.disabled)) return;
      occupied.current = true;
      setRequest({ initial, stepId, sequence: ++sequence.current });
    },
    dialog: request && <CloseoutApprovalEditor key={request.sequence} initial={request.initial} stepId={request.stepId}
      current={sources.find(source => source.recordKey === request.initial.recordKey)}
      read={() => latest.current.find(source => source.recordKey === request.initial.recordKey)}
      onClosed={() => { occupied.current = false; }} />,
  };
}

function CloseoutApprovalEditor({ initial, current, read, stepId, onClosed }: {
  initial: CloseoutApprovalRouteSource; current?: CloseoutApprovalRouteSource;
  read: () => CloseoutApprovalRouteSource | undefined; stepId?: string; onClosed: () => void;
}) {
  const currentUserId = useAuthStore(state => state.user?.userId);
  const { title, targetLabel } = initial;
  const members = current?.members ?? initial.members;
  const memberOptions = buildMemberOptions(members);
  const isCurrentMember = memberOptions.some(option => option.value === String(currentUserId));
  // 승인을 요청하는 본인은 승인자로 지정할 수 없다(서버와 같은 기준).
  const approverOptions = memberOptions.filter(option => option.value !== String(currentUserId));
  const [showDialog, setShowDialog] = useState(!stepId);
  const [rejectedStep, setRejectedStep] = useState<string | null>(stepId ?? null);
  const [decisionMemo, setDecisionMemo] = useState('');
  const [baseline] = useState(() => {
    const ids = [...initial.steps].sort((a, b) => a.sequenceNo - b.sequenceNo).filter(step => step.isActive).map(step => String(step.approverUserId));
    return ids.length ? ids : [approverOptions[0]?.value ?? ''];
  });
  const [approverUserIds, setApproverUserIds] = useState(baseline);
  const [saveFailed, setSaveFailed] = useState(false);
  const [decisionFailed, setDecisionFailed] = useState(false);
  const [saveFailure, setSaveFailure] = useState<CloseoutApprovalFailure | null>(null);
  const [decisionFailure, setDecisionFailure] = useState<CloseoutApprovalFailure | null>(null);
  const feedbackMounted = useRef(true);
  const feedbackOwner = useRef({ userId: currentUserId, recordKey: current?.recordKey ?? null });
  if (feedbackOwner.current.userId !== currentUserId || feedbackOwner.current.recordKey !== (current?.recordKey ?? null)) {
    feedbackOwner.current = { userId: currentUserId, recordKey: current?.recordKey ?? null };
  }
  const feedbackOpen = useRef(true);
  const saveFailureOwner = useRef<typeof feedbackOwner.current | null>(null);
  const decisionFailureOwner = useRef<typeof feedbackOwner.current | null>(null);
  useEffect(() => {
    feedbackMounted.current = true;
    return () => { feedbackMounted.current = false; };
  }, []);
  const ownsFailure = (owner: typeof feedbackOwner.current) => feedbackMounted.current && feedbackOpen.current && feedbackOwner.current === owner;
  const acceptFailure = (kind: 'save' | 'decision', owner: typeof feedbackOwner.current): CloseoutApprovalFailureHandler => failure => {
    if (!ownsFailure(owner)) return false;
    if (kind === 'save') setSaveFailure(failure); else setDecisionFailure(failure);
    return true;
  };
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const isSaving = pending || Boolean(current?.isSaving);
  const isDeciding = pending || Boolean(current?.isDeciding);
  const disabled = !current || Boolean(current.disabled);
  const decisionDisabled = !current || Boolean(current.decisionDisabled) || !current.steps.some(step => String(step.approvalStepId) === stepId && step.isActive && step.approvalStatusCode === 'pending' && String(step.approverUserId) === String(currentUserId));
  const dirty = (showDialog && JSON.stringify(approverUserIds) !== JSON.stringify(baseline)) || (Boolean(rejectedStep) && decisionMemo !== '');
  const busy = isSaving || isDeciding;
  useSsooUnsavedChanges(dirty, busy);
  const exit = useSsooEditorExit({ scopeKey: showDialog || rejectedStep ? initial.recordKey : null, dirty, busy });
  const finish = () => { feedbackOpen.current = false; setShowDialog(false); setRejectedStep(null); onClosed(); };
  const close = () => { void exit.requestExit(finish); };
  const updateApprover = (index: number, value: string) => setApproverUserIds(ids => ids.map((id, i) => i === index ? value : id));
  const addStep = () => setApproverUserIds(ids => [...ids, '']);
  const removeStep = (index: number) => setApproverUserIds(ids => ids.filter((_, i) => i !== index));
  const hasDuplicateApprover = new Set(approverUserIds.filter(Boolean)).size !== approverUserIds.filter(Boolean).length;
  const hasUnavailableApprover = approverUserIds.some(id => id && !approverOptions.some(option => option.value === id));
  const canSave = approverUserIds.length > 0 && approverUserIds.every(Boolean) && !hasDuplicateApprover && !hasUnavailableApprover;
  const saveRoute = async () => {
    const source = read();
    if (!source || source.disabled || source.isSaving || source.isDeciding || !canSave || inFlight.current) return;
    const available = buildMemberOptions(source.members).filter(option => option.value !== String(currentUserId));
    if (approverUserIds.some(id => !available.some(option => option.value === id))) { saveFailureOwner.current = feedbackOwner.current; setSaveFailure(null); setSaveFailed(true); return; }
    inFlight.current = true; setPending(true); setSaveFailed(false); setSaveFailure(null);
    const owner = feedbackOwner.current;
    saveFailureOwner.current = owner;
    try { if (await source.onSave(approverUserIds, acceptFailure('save', owner))) finish(); else if (ownsFailure(owner)) setSaveFailed(true); }
    catch { if (ownsFailure(owner)) setSaveFailed(true); }
    finally { inFlight.current = false; setPending(false); }
  };
  const reject = async () => {
    const source = read();
    if (!source || source.decisionDisabled || source.isSaving || source.isDeciding || !rejectedStep || !decisionMemo.trim() || inFlight.current) return;
    const member = buildMemberOptions(source.members).some(option => option.value === String(currentUserId));
    const step = source.steps.find(item => String(item.approvalStepId) === rejectedStep);
    if (!member || !step?.isActive || step.approvalStatusCode !== 'pending' || String(step.approverUserId) !== String(currentUserId)) { decisionFailureOwner.current = feedbackOwner.current; setDecisionFailure(null); setDecisionFailed(true); return; }
    inFlight.current = true; setPending(true); setDecisionFailed(false); setDecisionFailure(null);
    const owner = feedbackOwner.current;
    decisionFailureOwner.current = owner;
    try { if (await source.onDecide(rejectedStep, 'rejected', decisionMemo.trim(), acceptFailure('decision', owner))) finish(); else if (ownsFailure(owner)) setDecisionFailed(true); }
    catch { if (ownsFailure(owner)) setDecisionFailed(true); }
    finally { inFlight.current = false; setPending(false); }
  };
  const returnFocus = () => Array.from(document.querySelectorAll<HTMLElement>('[data-pms-approval-trigger]'))
    .find(element => element.dataset.pmsApprovalTrigger === `${initial.recordKey}:${stepId ?? 'route'}` && element.getClientRects().length && !element.matches(':disabled')) ?? null;
  return <>
      <Dialog open={Boolean(rejectedStep)} onOpenChange={open => { if (!open) close(); }}>
      <SsooWorkspaceDialogContent size="form" returnFocus={returnFocus}>
        <SsooWorkspaceDialogHeader><DialogTitle>{targetLabel ?? title} 반려</DialogTitle><DialogDescription>제출자가 보완할 내용을 남겨 주세요.</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <SsooField label="반려 사유" required><Textarea disabled={busy} value={decisionMemo} onChange={event => setDecisionMemo(event.target.value)} /></SsooField>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {decisionDisabled && <SsooErrorNotice compact>승인 대상 또는 권한이 변경되었습니다. 입력은 유지됩니다.</SsooErrorNotice>}
          {decisionFailed && decisionFailureOwner.current === feedbackOwner.current && <SsooErrorNotice error={decisionFailure?.error} message={decisionFailure ? <span>{decisionFailure.title}</span> : '반려 결과를 저장하지 못했습니다. 입력은 유지됩니다. 다시 시도해 주세요.'}>{decisionFailure && <p>{decisionFailure.description}</p>}</SsooErrorNotice>}
        </>}><Button variant="outline" onClick={close}>취소</Button><Button disabled={!decisionMemo.trim() || isDeciding || decisionDisabled || !isCurrentMember} onClick={reject}>반려 저장</Button></SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
      </Dialog>
      <Dialog open={showDialog} onOpenChange={open => { if (!open) close(); }}>
      <SsooWorkspaceDialogContent size="form" returnFocus={returnFocus}>
        <SsooWorkspaceDialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {targetLabel ? `${targetLabel} · ` : ''}현재 프로젝트 멤버를 순서대로 지정합니다.
          </DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={busy} className="space-y-3">
            {approverUserIds.map((approverUserId, index) => (
              <div key={`${index}-${approverUserId}`} className="flex items-center gap-2">
                <div className="w-14 text-xs font-medium text-muted-foreground">{index + 1}단계</div>
                <PmsEntityPicker label={`${index + 1}단계 승인자`} scopeKey={`${initial.recordKey}:approver:${index}`} value={approverUserId}
                  options={approverOptions} disabled={busy || disabled} clearable={false} onChange={value => updateApprover(index, value)} />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeStep(index)}
                  disabled={approverUserIds.length <= 1}
                >
                  <Trash2 className="h-4 w-4" /> 승인자 삭제
                </Button>
              </div>
            ))}
            {hasDuplicateApprover && (
              <SsooErrorNotice as="p" compact>같은 승인자는 한 승인선에 한 번만 지정할 수 있습니다.</SsooErrorNotice>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={addStep}
              disabled={approverUserIds.length >= 5}
            >
              <Plus className="h-4 w-4" />
              승인 단계 추가
            </Button>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {hasUnavailableApprover && <SsooErrorNotice as="p" compact>{approverUserIds.includes(String(currentUserId)) ? '본인은 승인자로 지정할 수 없습니다. 다른 멤버를 선택해 주세요.' : '참여가 끝난 승인자가 있습니다. 현재 멤버를 다시 선택해 주세요.'}</SsooErrorNotice>}
          {disabled && <SsooErrorNotice as="p" compact>승인선 편집 권한을 확인할 수 없습니다. 선택 내용은 유지됩니다.</SsooErrorNotice>}
          {saveFailed && saveFailureOwner.current === feedbackOwner.current && <SsooErrorNotice error={saveFailure?.error} message={saveFailure ? <span>{saveFailure.title}</span> : '승인선을 저장하지 못했습니다. 선택은 유지됩니다. 권한과 참여 기간을 확인하고 다시 시도해 주세요.'}>{saveFailure && <p>{saveFailure.description}</p>}</SsooErrorNotice>}
        </>}>
          <Button variant="outline" onClick={close}>
            취소
          </Button>
          <Button onClick={saveRoute} disabled={disabled || !canSave || busy}>
            저장
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
      </Dialog>
    {exit.dialog}
  </>;
}

function buildMemberOptions(members: ProjectMember[]): ApprovalRouteMemberOption[] {
  const options = new Map<string, ApprovalRouteMemberOption>();
  for (const member of members) {
    const now = Date.now();
    if (!member.isActive || new Date(member.assignedAt).getTime() > now
      || (member.releasedAt && new Date(member.releasedAt).getTime() < now)) {
      continue;
    }
    const value = String(member.userId);
    if (options.has(value)) {
      continue;
    }
    const displayName = member.user?.displayName?.trim()
      || member.user?.userName?.trim()
      || `사용자 ${value}`;
    options.set(value, {
      value,
      label: displayName,
    });
  }
  return [...options.values()];
}

function formatApproverLabel(members: ProjectMember[], userId: number | string) {
  const value = String(userId);
  const member = members.find(item => String(item.userId) === value);
  return member?.user?.displayName?.trim() || member?.user?.userName?.trim() || `사용자 ${value}`;
}
