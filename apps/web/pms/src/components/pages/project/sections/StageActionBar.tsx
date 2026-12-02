'use client';
import { SsooErrorNotice } from '@ssoo/web-shell';

import { useState } from 'react';
import { Play, CheckCircle2, ChevronDown, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAdvanceStage, useProjectAccess, useTransitionReadiness } from '@/hooks/queries/useProjects';
import type { DoneResultCode } from '@/lib/api/endpoints/projects';

const DONE_RESULT_OPTIONS: Record<string, { value: DoneResultCode; label: string }[]> = {
  request: [
    { value: 'accepted', label: '실행 검토 수락 (제안 참조 단계로)' },
    { value: 'rejected', label: '거절' },
    { value: 'hold', label: '보류' },
  ],
  proposal: [
    { value: 'won', label: '착수 확정 (수행 단계로)' },
    { value: 'lost', label: '미착수' },
    { value: 'hold', label: '보류' },
  ],
  execution: [
    { value: 'completed', label: '완료' },
    { value: 'transfer_pending', label: '전환 필요 (전환 단계로)' },
    { value: 'linked', label: '프로젝트 연계' },
    { value: 'cancelled', label: '취소' },
    { value: 'hold', label: '보류' },
  ],
  transition: [
    { value: 'transferred', label: '전환 완료' },
    { value: 'cancelled', label: '취소' },
  ],
};

const STATUS_LABELS: Record<string, string> = {
  request: '요청',
  proposal: '제안',
  execution: '수행',
  transition: '전환',
};

const STAGE_LABELS: Record<string, string> = {
  waiting: '대기',
  in_progress: '진행중',
  done: '완료',
};

const RESULT_LABELS: Record<string, string> = {
  accepted: '실행 검토 수락',
  rejected: '거절',
  won: '착수 확정',
  lost: '미착수',
  completed: '완료',
  transfer_pending: '전환 필요',
  linked: '연계',
  cancelled: '취소',
  transferred: '전환완료',
  hold: '보류',
};

interface StageActionBarProps {
  projectId: number;
  statusCode: string;
  stageCode: string;
  doneResultCode?: string | null;
  onTransitioned: () => void;
}

export function StageActionBar({
  projectId,
  statusCode,
  stageCode,
  doneResultCode,
  onTransitioned,
}: StageActionBarProps) {
  const [showResultPicker, setShowResultPicker] = useState(false);
  const advanceMutation = useAdvanceStage();
  const accessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = accessQuery;
  const readinessQuery = useTransitionReadiness(
    stageCode === 'in_progress' ? projectId : undefined,
  );
  const { data: readinessResponse } = readinessQuery;
  const canAdvanceStage = !accessQuery.isError && (accessResponse?.data?.features.canAdvanceStage ?? false);
  const readiness = readinessResponse?.data ?? null;
  const completedDeliverables = readiness?.deliverables.completed ?? readiness?.deliverables.approved ?? 0;

  const handleStart = async () => {
    try {
      await advanceMutation.mutateAsync({
        id: projectId,
        data: { targetStage: 'in_progress' },
      });
      onTransitioned();
    } catch {
      setShowResultPicker(false);
    }
  };

  const handleComplete = async (resultCode: DoneResultCode) => {
    try {
      await advanceMutation.mutateAsync({
        id: projectId,
        data: { targetStage: 'done', doneResultCode: resultCode },
      });
      setShowResultPicker(false);
      onTransitioned();
    } catch {
      setShowResultPicker(false);
    }
  };

  const stageBadgeClass =
    stageCode === 'waiting'
      ? 'bg-muted text-muted-foreground'
      : stageCode === 'in_progress'
        ? 'bg-ssoo-info-bg text-ssoo-info'
        : 'bg-ssoo-success-bg text-ssoo-success';

  return (
    <div className="flex flex-wrap items-center gap-3 bg-muted/30 rounded-lg px-4 py-2.5">
      {(accessQuery.isError || (stageCode === 'in_progress' && readinessQuery.isError)) && <SsooErrorNotice>단계 처리 조건을 확인하지 못했습니다.
        <Button size="sm" variant="outline" onClick={() => Promise.all([accessQuery.refetch(), readinessQuery.refetch()])}>조건 다시 확인</Button>
      </SsooErrorNotice>}
      {advanceMutation.isError && <SsooErrorNotice className="w-full">
        {advanceMutation.error.message}
        <Button size="sm" variant="outline" onClick={() => Promise.all([accessQuery.refetch(), readinessQuery.refetch()])}>조건 다시 확인</Button>
      </SsooErrorNotice>}
      {/* Current state display */}
      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium">
          {STATUS_LABELS[statusCode] || statusCode}
        </span>
        <span className="text-muted-foreground">·</span>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${stageBadgeClass}`}
        >
          {STAGE_LABELS[stageCode] || stageCode}
        </span>
        {doneResultCode && (
          <>
            <span className="text-muted-foreground">→</span>
            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-ssoo-accent-bg text-ssoo-accent">
              {RESULT_LABELS[doneResultCode] || doneResultCode}
            </span>
          </>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        {stageCode === 'waiting' && canAdvanceStage && (
          <Button
            size="sm"
            onClick={handleStart}
            disabled={advanceMutation.isPending}
            className="gap-1.5"
          >
            <Play className="h-3.5 w-3.5" />
            시작
          </Button>
        )}

        {stageCode === 'in_progress' && canAdvanceStage && (
          <div className="flex items-center gap-2">
            {readiness && !readiness.canComplete && (
              <div className="flex items-center gap-2 text-sm">
                {readiness.deliverables.pending > 0 && (
                  <span className="text-ssoo-warning flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    산출물 {completedDeliverables}/{readiness.deliverables.total}
                  </span>
                )}
                {readiness.closeConditions.unchecked > 0 && (
                  <span className="text-ssoo-warning flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    종료조건 {readiness.closeConditions.checked}/{readiness.closeConditions.total}
                  </span>
                )}
              </div>
            )}
            <div className="relative">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowResultPicker(!showResultPicker)}
                disabled={advanceMutation.isPending || (stageCode === 'in_progress' && (!readiness || readinessQuery.isError))}
                className="gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                완료
                <ChevronDown className="h-3 w-3" />
              </Button>

              {showResultPicker && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setShowResultPicker(false)}
                  />
                  <div className="absolute right-0 top-full mt-1 z-20 w-56 rounded-md border bg-card shadow-lg py-1">
                    {(DONE_RESULT_OPTIONS[statusCode] || []).map((option) => (
                      <Button variant="plain" size="plain"
                        key={option.value}
                        onClick={() => handleComplete(option.value)}
                        disabled={advanceMutation.isPending || (stageCode === 'in_progress' && (!readiness || readinessQuery.isError))}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 disabled:opacity-50"
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {stageCode === 'done' && (
          <span className="text-xs text-muted-foreground">단계 완료</span>
        )}

        {!canAdvanceStage && stageCode !== 'done' && (
          <span className="text-xs text-muted-foreground">단계 진행 권한 없음</span>
        )}
      </div>
    </div>
  );
}
