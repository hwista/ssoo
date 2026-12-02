import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { ReportApprovalPolicy, ReportApprovalWorkflow } from '@ssoo/types';

const POLICIES: ReportApprovalPolicy[] = ['single_approver', 'phase_owner_then_approver', 'project_owner_then_approver'];

export function reportApprovalPolicy(value?: string, legacySummary?: string | null): ReportApprovalPolicy {
  if (value !== undefined) {
    if (!POLICIES.includes(value as ReportApprovalPolicy)) throw new BadRequestException('지원하지 않는 보고 결재선 정책입니다.');
    return value as ReportApprovalPolicy;
  }
  if (legacySummary?.includes('결재선 정책: 단계 책임자 확인 후 지정 승인자 결재')) return 'phase_owner_then_approver';
  if (legacySummary?.includes('결재선 정책: 프로젝트 담당자 확인 후 지정 승인자 결재')) return 'project_owner_then_approver';
  return 'single_approver';
}

export interface ReportApprovalMember {
  userId: bigint;
  accessLevel: string;
  isPhaseOwner: boolean;
  user: { displayName: string | null; userName: string } | null;
}

/** The report owns an immutable request-time approval order, separate from display summaries. */
export function buildReportApproval(policy: ReportApprovalPolicy, approverId: bigint | null, members: ReportApprovalMember[]): ReportApprovalWorkflow {
  const approver = members.find(member => member.userId === approverId);
  if (!approver) throw new BadRequestException('지정 승인자는 현재 프로젝트의 유효한 멤버여야 합니다.');
  const reviewers = members.filter(member => policy === 'phase_owner_then_approver' ? member.isPhaseOwner : policy === 'project_owner_then_approver' ? member.accessLevel === 'owner' : false);
  if (policy !== 'single_approver' && reviewers.length === 0) throw new BadRequestException('선택한 결재선의 책임자가 없습니다. 프로젝트 멤버에서 담당을 지정해 주세요.');
  const ordered = [...reviewers.filter(member => member.userId !== approverId).sort((a, b) => a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0), approver];
  const distinct = [...new Map(ordered.map(member => [member.userId.toString(), member])).values()];
  return { version: 1, policy, steps: distinct.map(member => ({ userId: member.userId.toString(), userName: member.user?.displayName || member.user?.userName || '프로젝트 멤버', status: 'pending' })) };
}

export function readReportApproval(value: unknown): ReportApprovalWorkflow | null {
  if (value == null) return null;
  if (typeof value !== 'object' || !('version' in value) || value.version !== 1 || !('policy' in value) || !POLICIES.includes(value.policy as ReportApprovalPolicy) || !('steps' in value) || !Array.isArray(value.steps) || value.steps.length === 0) {
    throw new BadRequestException('보고 결재선 기록을 확인할 수 없습니다. 승인 요청을 다시 확인해 주세요.');
  }
  for (const step of value.steps) {
    if (!step || typeof step !== 'object' || typeof step.userId !== 'string' || !/^[1-9]\d*$/.test(step.userId) || typeof step.userName !== 'string' || !['pending', 'approved', 'rejected'].includes(step.status)) {
      throw new BadRequestException('보고 승인 단계 기록이 올바르지 않습니다.');
    }
  }
  return value as ReportApprovalWorkflow;
}

export function decideReportApproval(workflow: ReportApprovalWorkflow, actorId: bigint, decision: 'approved' | 'rejected', reason?: string, now = new Date()): ReportApprovalWorkflow {
  if (workflow.steps.some(step => step.status === 'rejected')) throw new ConflictException('반려된 보고는 승인 요청을 다시 해야 합니다.');
  const next = workflow.steps.findIndex(step => step.status === 'pending');
  if (next < 0) throw new ConflictException('이미 모든 승인 단계가 처리되었습니다.');
  if (workflow.steps[next].userId !== actorId.toString()) throw new ForbiddenException(`현재 승인 순서는 ${workflow.steps[next].userName}입니다. 앞 단계 확인 후 처리할 수 있습니다.`);
  if (decision === 'rejected' && !reason?.trim()) throw new BadRequestException('반려 사유를 입력해 주세요.');
  return { ...workflow, steps: workflow.steps.map((step, index) => index === next ? { ...step, status: decision, decidedBy: actorId.toString(), decidedAt: now.toISOString(), ...(reason?.trim() ? { reason: reason.trim() } : {}) } : { ...step }) };
}
