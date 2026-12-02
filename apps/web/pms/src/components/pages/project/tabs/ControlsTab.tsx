'use client';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { SsooErrorNotice } from '@ssoo/web-shell';
import { useLegacyIssueArchive, useRestoreLegacyIssueArchive } from '@/hooks/queries/useProjects';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabStore } from '@/stores';
import { WorkSectionTabs } from '@/components/pages/project/WorkSectionTabs';
import { useTabValue } from '@/hooks/useTabValue';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { Badge, type BadgeProps } from '@ssoo/web-ui';

import { useMemo, useState, type ReactNode } from 'react';
import { AlertCircle, Archive, GitCompareArrows } from 'lucide-react';
import {
  useProjectAccess,
  useProjectIssues,
  useProjectLegacyIssueCleanupSummary,
  useArchiveTerminalLegacyIssues,
  useCanonicalizePendingLegacyIssues,
  useUpdateIssue,
  useDeleteIssue,
} from '@/hooks/queries/useProjects';
import type { IssueItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ControlDomainPanels } from './control/DomainPanels';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

const STATUS_COLORS: Record<string, BadgeProps['variant']> = {
  open: 'danger',
  in_progress: 'info',
  resolved: 'success',
  closed: 'muted',
  deferred: 'warning',
};

const STATUS_LABELS: Record<string, string> = {
  open: '등록',
  in_progress: '처리중',
  resolved: '해결',
  closed: '종료',
  deferred: '보류',
};

const TERMINAL_LEGACY_ISSUE_STATUS_CODES = new Set(['resolved', 'closed']);

const TYPE_LABELS: Record<string, string> = {
  bug: '버그',
  requirement_change: '요구변경',
  risk: '위험',
  impediment: '장애',
  inquiry: '문의',
  improvement: '개선',
};

const CANONICAL_SURFACE_HINTS: Partial<Record<string, string>> = {
  bug: '정식: 이슈',
  impediment: '정식: 이슈',
  inquiry: '정식: 이슈',
  improvement: '정식: 이슈',
  risk: '정식: 리스크',
  requirement_change: '정식: 변경요청',
};

const PRIORITY_COLORS: Record<string, string> = {
  critical: 'text-ssoo-danger font-semibold',
  high: 'text-ssoo-warning',
  normal: 'text-muted-foreground',
  low: 'text-muted-foreground',
};

const PRIORITY_LABELS: Record<string, string> = {
  critical: '긴급',
  high: '높음',
  normal: '보통',
  low: '낮음',
};

type CanonicalControlTarget = 'issue' | 'risk' | 'change';

const CANONICAL_TARGET_BY_ISSUE_TYPE: Record<string, CanonicalControlTarget> = {
  bug: 'issue',
  impediment: 'issue',
  inquiry: 'issue',
  improvement: 'issue',
  risk: 'risk',
  requirement_change: 'change',
};

const CANONICAL_TARGET_LABELS: Record<CanonicalControlTarget, string> = {
  issue: '정식 이슈',
  risk: '정식 리스크',
  change: '정식 변경요청',
};

interface Props {
  projectId: number;
}

function LegacyIssueMetaField({
  label,
  children,
  className = '',
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-caption-2xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm text-foreground">{children}</div>
    </div>
  );
}

function LegacyIssueMobileCard({
  issue,
  canManageIssues,
  onConvert,
  onStatusChange,
  onDelete,
  isConverting,
  isDeleting,
}: {
  issue: IssueItem;
  canManageIssues: boolean;
  onConvert: (issue: IssueItem) => void;
  onStatusChange: (issue: IssueItem, value: string) => void;
  onDelete: (issueId: string) => void;
  isConverting: boolean;
  isDeleting: boolean;
}) {
  const canonicalHint = CANONICAL_SURFACE_HINTS[issue.issueTypeCode];
  const isTerminal = TERMINAL_LEGACY_ISSUE_STATUS_CODES.has(issue.statusCode);
  const canConvert = canManageIssues && !isTerminal;

  return (
    <div data-testid="pms-legacy-issue-card" className="space-y-3 rounded-md border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-caption-2xs text-muted-foreground">{issue.issueCode}</p>
          <p className="mt-1 break-words text-sm font-semibold text-foreground">{issue.issueTitle}</p>
        </div>
        {canManageIssues ? (
          <Button
            variant="ghost"
            size="gridAction"
            className="shrink-0 text-muted-foreground hover:text-destructive"
            disabled={isDeleting}
            onClick={() => onDelete(String(issue.id))}
            aria-label="기존 Issue 숨기기"
            title="기존 Issue 숨기기"
          >
            <Archive className="h-4 w-4" /> 숨기기
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <LegacyIssueMetaField label="유형">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>{TYPE_LABELS[issue.issueTypeCode] || issue.issueTypeCode}</span>
            {canonicalHint ? (
              <Badge variant="muted">
                {canonicalHint}
              </Badge>
            ) : null}
          </div>
        </LegacyIssueMetaField>
        <LegacyIssueMetaField label="우선순위">
          <span className={PRIORITY_COLORS[issue.priorityCode] || ''}>
            {PRIORITY_LABELS[issue.priorityCode] || issue.priorityCode}
          </span>
        </LegacyIssueMetaField>
        <LegacyIssueMetaField label="상태" className="col-span-2">
          <Select
            value={issue.statusCode}
            onValueChange={(value) => onStatusChange(issue, value)}
            disabled={!canManageIssues}
          >
            <SelectTrigger size="gridAction" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_LABELS).map(([code, label]) => (
                <SelectItem key={code} value={code}>
                  <Badge variant={STATUS_COLORS[code] ?? 'muted'}>
                    {label}
                  </Badge>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </LegacyIssueMetaField>
        <LegacyIssueMetaField label="기존 담당자" className="col-span-2">
          {issue.assignee?.displayName || issue.assignee?.userName || '-'}
        </LegacyIssueMetaField>
      </div>

      <Button
        variant="outline"
        size="sm"
        data-testid="pms-legacy-issue-canonicalize-action"
        className="w-full justify-start"
        disabled={!canConvert || isConverting}
        onClick={() => onConvert(issue)}
      >
        <GitCompareArrows className="h-4 w-4" />
        {canConvert ? '정식 통제 항목으로 전환' : '정리 완료 / 기본 숨김'}
      </Button>
    </div>
  );
}

function getCanonicalTarget(issueTypeCode: string): CanonicalControlTarget {
  return CANONICAL_TARGET_BY_ISSUE_TYPE[issueTypeCode] ?? 'issue';
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function ControlsTab({ projectId }: Props) {
  const tab = useCurrentTab();
  const archiveQuery = useLegacyIssueArchive(projectId);
  const restoreArchive = useRestoreLegacyIssueArchive();
  const [archivePage, setArchivePage] = useState(1);
  const archives = archiveQuery.data?.data ?? [];
  const [section, setSection] = useTabValue<'current' | 'legacy'>('controlRecords', 'current');
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectIssuesQuery = useProjectIssues(projectId);
  const { data, isLoading } = projectIssuesQuery;
  const projectLegacyIssueCleanupSummaryQuery = useProjectLegacyIssueCleanupSummary(projectId);
  const { data: cleanupSummaryResponse } = projectLegacyIssueCleanupSummaryQuery;
  const [showCompletedLegacyIssues, setShowCompletedLegacyIssues] = useState(false);
  const issues = useMemo(() => data?.data ?? [], [data?.data]);
  const pendingLegacyIssues = useMemo(
    () => issues.filter((issue) => !TERMINAL_LEGACY_ISSUE_STATUS_CODES.has(issue.statusCode)),
    [issues],
  );
  const completedLegacyIssues = useMemo(
    () => issues.filter((issue) => TERMINAL_LEGACY_ISSUE_STATUS_CODES.has(issue.statusCode)),
    [issues],
  );
  const visibleLegacyIssues = showCompletedLegacyIssues ? issues : pendingLegacyIssues;
  const cleanupSummary = cleanupSummaryResponse?.data;
  const activeCleanupCount = cleanupSummary?.activeCleanupCount ?? issues.length;
  const pendingCleanupCount = cleanupSummary?.pendingCleanupCount ?? pendingLegacyIssues.length;
  const terminalCleanupCount = cleanupSummary?.terminalCleanupCount ?? completedLegacyIssues.length;
  const archivedCleanupCount = cleanupSummary?.archivedCleanupCount ?? 0;
  const readyForPhysicalRemoval = cleanupSummary?.readyForPhysicalRemoval ?? false;
  const canManageIssues = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageIssues ?? false);

  const updateIssue = useUpdateIssue();
  const deleteIssue = useDeleteIssue();
  const archiveTerminalIssues = useArchiveTerminalLegacyIssues();
  const canonicalizePendingIssues = useCanonicalizePendingLegacyIssues();
  const isConvertingLegacyIssue =
    updateIssue.isPending ||
    canonicalizePendingIssues.isPending;

  const handleStatusChange = async (issue: IssueItem, newStatus: string) => {
    await updateIssue.mutateAsync({
      projectId,
      issueId: String(issue.id),
      data: { statusCode: newStatus },
    });
  };

  const handleDelete = async (issueId: string) => {
    await deleteIssue.mutateAsync({ projectId, issueId });
    toast.success('기존 Issue 호환 행을 숨김 처리했습니다.');
  };

  const handleArchiveCompletedLegacyIssues = async () => {
    try {
      const result = await archiveTerminalIssues.mutateAsync({ projectId });
      toast.success('완료된 기존 Issue 행을 숨김 처리했습니다.', {
        description: `${result.data?.archivedCount ?? 0}건 처리`,
      });
    } catch (error) {
      toast.error('완료된 기존 Issue 행을 숨김 처리하지 못했습니다.', {
        description: getErrorMessage(error, '잠시 후 다시 시도해주세요.'),
      });
    }
  };

  const handleCanonicalizePendingLegacyIssues = async () => {
    try {
      const result = await canonicalizePendingIssues.mutateAsync({ projectId });
      toast.success('열린 기존 Issue 행을 정식 통제 항목으로 전환했습니다.', {
        description: `${result.data?.convertedCount ?? 0}건 처리`,
      });
    } catch (error) {
      toast.error('열린 기존 Issue 행을 일괄 전환하지 못했습니다.', {
        description: getErrorMessage(error, '잠시 후 다시 시도해주세요.'),
      });
    }
  };

  const handleConvertLegacyIssue = async (issue: IssueItem) => {
    try {
      await canonicalizePendingIssues.mutateAsync({ projectId, issueId: String(issue.id) });
      toast.success(`${CANONICAL_TARGET_LABELS[getCanonicalTarget(issue.issueTypeCode)]}으로 전환했습니다.`);
    } catch (error) {
      toast.error('정식 통제 항목으로 전환하지 못했습니다.', { description: getErrorMessage(error, '다시 조회해 주세요.') });
    }
  };

  if (isLoading && section === 'legacy') {
    return <div className="p-4 text-muted-foreground">로딩 중...</div>;
  }

  return (
    <QueryReadState layout="workspace" queries={[projectAccessQuery]}>
    <SsooWorkspaceSection layout="workspace">
      <WorkSectionTabs label="통제 기록 선택" value={section} onChange={setSection} options={[
        { value: 'current', label: '현재 통제 업무' }, { value: 'legacy', label: `이전 이슈 전환·보존 (${activeCleanupCount + archivedCleanupCount})` },
      ]} />
      <SsooWorkspaceSection layout="workspace" hidden={section !== 'current'}><ControlDomainPanels projectId={projectId} canManage={canManageIssues} /></SsooWorkspaceSection>
      <div hidden={section !== 'legacy'} className="space-y-4"><QueryReadState layout="workspace" queries={[projectIssuesQuery, projectLegacyIssueCleanupSummaryQuery, archiveQuery]}>

      <section className="rounded-lg border bg-card p-3 space-y-3" aria-label="이전 이슈 보존 기록">
        <h3 className="font-semibold text-sm">보존 기록 ({archives.length})</h3>
        {archives.slice((archivePage - 1) * 20, archivePage * 20).map(item => <article key={item.archiveId} className="rounded border p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{item.issueTitle}</strong>
            {item.archivedReasonCode === 'canonicalized_cleanup' ? <Button size="sm" variant="outline" onClick={() => {
              const target = item.issueTypeCode === 'risk' ? 'risk' : item.issueTypeCode === 'requirement_change' ? 'change' : 'issue';
              if (tab) useTabStore.getState().updateTabParams(tab.id, { controlSection: JSON.stringify(target), controlScope: JSON.stringify('all'), targetItemCode: `${target === 'risk' ? 'RK' : target === 'change' ? 'CHG' : 'PI'}-LEG-${item.sourceIssueId}` });
              setSection('current');
            }}>전환된 {item.issueTypeCode === 'risk' ? '리스크' : item.issueTypeCode === 'requirement_change' ? '변경요청' : '이슈'} 열기</Button>
              : canManageIssues && <Button size="sm" variant="outline" disabled={restoreArchive.isPending} onClick={() => {
                restoreArchive.mutate({ projectId, archiveId: item.archiveId }, { onSuccess: () => setShowCompletedLegacyIssues(true) });
              }}>정리 대상으로 복구</Button>}
          </div>
          <details className="mt-2"><summary className="cursor-pointer">보존한 원문과 처리 결과</summary>
            <p className="mt-2 whitespace-pre-wrap">{item.description || '본문 없음'}</p>
            <p className="mt-2 whitespace-pre-wrap">{item.resolution || '처리 결과 없음'}</p>
            <p className="mt-2 text-xs text-muted-foreground">{item.issueCode} · {item.statusCode} · {item.archivedAt.slice(0, 10)}</p>
          </details>
        </article>)}
        {restoreArchive.isError && <SsooErrorNotice error={restoreArchive.error} />}
        {archives.length > 20 && <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={archivePage <= 1} onClick={() => setArchivePage(value => value - 1)}>이전 보존 기록</Button>
          <span>{archivePage}페이지</span><Button size="sm" variant="outline" disabled={archivePage * 20 >= archives.length} onClick={() => setArchivePage(value => value + 1)}>다음 보존 기록</Button>
        </div>}
      </section>
      <p className="text-sm text-muted-foreground">이전 이슈를 현재 이슈·리스크·변경요청으로 전환하거나 보존 기록을 확인합니다.</p>

      <div
        data-testid="pms-legacy-issue-cleanup-summary"
        className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-md border bg-background px-3 py-2">
          <p className="text-muted-foreground">전환 대상</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{activeCleanupCount}</p>
        </div>
        <div className="rounded-md border bg-background px-3 py-2">
          <p className="text-muted-foreground">열린 대상</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{pendingCleanupCount}</p>
          <p className="mt-1 text-caption-xs text-muted-foreground">완료 상태 {terminalCleanupCount}</p>
        </div>
        <div className="rounded-md border bg-background px-3 py-2">
          <p className="text-muted-foreground">숨김 보존</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{archivedCleanupCount}</p>
        </div>
        <div
          className={`rounded-md border px-3 py-2 ${
            readyForPhysicalRemoval ? 'bg-ssoo-success-bg text-ssoo-success' : 'bg-ssoo-warning-bg text-ssoo-warning'
          }`}
        >
          <p className="text-current/80">기존 자료 정리 상태</p>
          <p className="mt-1 text-lg font-semibold">{readyForPhysicalRemoval ? '충족' : '대기'}</p>
          <p className="mt-1 text-caption-xs text-current/80">전환 대상 0건 기준</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="h-4 w-4" />
            이전 이슈 ({pendingCleanupCount})
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            이전 기록의 처리 결과를 보존하고 현재 담당 업무로 전환합니다.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {canManageIssues && pendingCleanupCount > 0 ? (
            <Button
              variant="default"
              size="sm"
              data-testid="pms-legacy-issue-canonicalize-pending-action"
              className="w-full sm:w-auto"
              disabled={isConvertingLegacyIssue}
              onClick={handleCanonicalizePendingLegacyIssues}
            >
              <GitCompareArrows className="h-4 w-4" />
              열린 대상 일괄 전환 ({pendingCleanupCount})
            </Button>
          ) : null}
          {canManageIssues && terminalCleanupCount > 0 ? (
            <Button
              variant="outline"
              size="sm"
              data-testid="pms-legacy-issue-archive-completed-action"
              className="w-full sm:w-auto"
              disabled={archiveTerminalIssues.isPending}
              onClick={handleArchiveCompletedLegacyIssues}
            >
              <Archive className="h-4 w-4" />
              완료 일괄 숨김 ({terminalCleanupCount})
            </Button>
          ) : null}
          {completedLegacyIssues.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              data-testid="pms-legacy-issue-archive-toggle"
              className="w-full sm:w-auto"
              onClick={() => setShowCompletedLegacyIssues((value) => !value)}
            >
              {showCompletedLegacyIssues ? '완료 항목 숨기기' : `완료 항목 보기 (${completedLegacyIssues.length})`}
            </Button>
          ) : null}
        </div>
      </div>

      {visibleLegacyIssues.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground">
          {completedLegacyIssues.length > 0
            ? '열린 이전 이슈가 없습니다. 완료 항목과 보존 기록에서 과거 이력을 확인할 수 있습니다.'
            : (
                <>
                  정리할 기존 <code>Issue</code> 행이 없습니다.
                </>
              )}
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {visibleLegacyIssues.map((issue) => (
              <LegacyIssueMobileCard
                key={String(issue.id)}
                issue={issue}
                canManageIssues={canManageIssues}
                onConvert={handleConvertLegacyIssue}
                onStatusChange={handleStatusChange}
                onDelete={handleDelete}
                isConverting={isConvertingLegacyIssue}
                isDeleting={deleteIssue.isPending || archiveTerminalIssues.isPending || canonicalizePendingIssues.isPending}
              />
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <Table density="comfortable">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-left font-medium">코드</TableHead>
                  <TableHead className="text-left font-medium">제목</TableHead>
                  <TableHead className="text-center font-medium">유형</TableHead>
                  <TableHead className="text-center font-medium">상태</TableHead>
                  <TableHead className="text-center font-medium">우선순위</TableHead>
                  <TableHead className="text-left font-medium">기존 담당자</TableHead>
                  <TableHead className="w-32 text-left font-medium">정식 전환</TableHead>
                  <TableHead className="min-w-28 text-left font-medium">숨김</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {visibleLegacyIssues.map((issue) => (
                  <TableRow key={String(issue.id)} data-testid="pms-legacy-issue-row" className="hover:bg-muted/30">
                    <TableCell className="font-mono text-xs">{issue.issueCode}</TableCell>
                    <TableCell>{issue.issueTitle}</TableCell>
                    <TableCell className="text-center text-xs">
                      <div className="flex flex-col items-center gap-1">
                        <span>{TYPE_LABELS[issue.issueTypeCode] || issue.issueTypeCode}</span>
                        {CANONICAL_SURFACE_HINTS[issue.issueTypeCode] ? (
                          <Badge variant="muted">
                            {CANONICAL_SURFACE_HINTS[issue.issueTypeCode]}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell layout="control" className="text-center">
                      <Select
                        value={issue.statusCode}
                        onValueChange={(value) => handleStatusChange(issue, value)}
                        disabled={!canManageIssues}
                      >
                        <SelectTrigger size="gridAction" className="mx-auto w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(STATUS_LABELS).map(([code, label]) => (
                            <SelectItem key={code} value={code}>
                              <Badge variant={STATUS_COLORS[code] ?? 'muted'}>
                                {label}
                              </Badge>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className={`text-center text-xs ${PRIORITY_COLORS[issue.priorityCode] || ''}`}>
                      {PRIORITY_LABELS[issue.priorityCode] || issue.priorityCode}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {issue.assignee?.displayName || issue.assignee?.userName || '-'}
                    </TableCell>
                    <TableCell>
                      {canManageIssues ? (
                        <Button
                          variant="outline"
                          size="gridAction"
                          data-testid="pms-legacy-issue-canonicalize-action"
                          disabled={
                            isConvertingLegacyIssue || TERMINAL_LEGACY_ISSUE_STATUS_CODES.has(issue.statusCode)
                          }
                          onClick={() => handleConvertLegacyIssue(issue)}
                        >
                          <GitCompareArrows className="h-3.5 w-3.5" />
                          {TERMINAL_LEGACY_ISSUE_STATUS_CODES.has(issue.statusCode) ? '완료' : '전환'}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {canManageIssues ? (
                        <Button
                          variant="ghost"
                          size="gridAction"
                          className="text-muted-foreground hover:text-destructive"
                          disabled={deleteIssue.isPending || archiveTerminalIssues.isPending || canonicalizePendingIssues.isPending}
                          onClick={() => handleDelete(String(issue.id))}
                          aria-label="기존 Issue 숨기기"
                          title="기존 Issue 숨기기"
                        >
                          <Archive className="h-4 w-4" /> 숨기기
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      </QueryReadState>
      </div>
    </SsooWorkspaceSection>
    </QueryReadState>
  );
}
