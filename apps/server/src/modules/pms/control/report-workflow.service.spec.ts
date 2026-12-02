import { jest } from '@jest/globals';
import type { DatabaseService } from '../../../database/database.service.js';
import { ControlService } from './control.service.js';
import { buildReportApproval } from './report-approval.js';
import type { CreateProjectEventDto } from '@ssoo/types';

const members = [
  { userId: 28n, accessLevel: 'owner', isPhaseOwner: false, user: { userName: 'approver', displayName: '지정 승인자' } },
  { userId: 29n, accessLevel: 'owner', isPhaseOwner: true, user: { userName: 'reviewer', displayName: '단계 책임자' } },
];

function setup() {
  const current: Record<string, unknown> = {
    eventId: 691n, projectId: 1n, eventName: '보고', eventTypeCode: 'report', isActive: true,
    ownerUserId: 28n, memo: 'pmr-prr-workflow', statusCode: 'approval_requested', summary: '결재선 정책: 단계 책임자 확인 후 지정 승인자 결재',
    approvalWorkflow: buildReportApproval('phase_owner_then_approver', 28n, members),
  };
  const update = jest.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(current, data));
  const client = {
    projectEvent: { findFirst: jest.fn(async () => current), update },
    projectMember: { findMany: jest.fn(async () => members) },
    $queryRaw: jest.fn(async () => []),
    $transaction: async <T>(callback: (tx: unknown) => Promise<T>) => callback(client),
  };
  const service = new ControlService({ client } as unknown as DatabaseService, { notifyMany: jest.fn(async () => undefined) } as never, {} as never);
  return { service, current, client, update };
}

describe('Report workflow persistence and bypass prevention', () => {
  it('does not record a publication time when a due reservation only requests approval', async () => {
    const { service, current, client } = setup();
    current.statusCode = 'planned'; current.occurredAt = null;
    const updateMany = jest.fn(async ({ data }: { data: Record<string, unknown> }) => { Object.assign(current, data); return { count: 1 }; });
    Object.assign(client.projectEvent, { findMany: async () => [current], updateMany, findUnique: async () => current });
    const result = await service.runDuePmrPrrWorkflowRollover({ projectId: 1n });
    expect(result.rolledOverCount).toBe(1);
    expect(current.statusCode).toBe('approval_requested');
    expect(current.occurredAt).toBeNull();
  });

  it('rejects the final approver before the reviewer without writing the event', async () => {
    const { service, update, client } = setup();
    await expect(service.updateEvent(1n, 691n, { statusCode: 'approved' }, 28n)).rejects.toThrow('현재 승인 순서');
    expect(client.$queryRaw).toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps approval_requested after the first decision and only approves after the final decision', async () => {
    const { service } = setup();
    await expect(service.updateEvent(1n, 691n, { statusCode: 'approved', summary: 'client claims full approval' }, 29n)).resolves.toMatchObject({ statusCode: 'approval_requested' });
    await expect(service.updateEvent(1n, 691n, { statusCode: 'completed' }, 28n)).rejects.toThrow('모든 결재 단계');
    const approved = await service.updateEvent(1n, 691n, { statusCode: 'approved' }, 28n);
    expect(approved.statusCode).toBe('approved');
    expect(approved.summary).not.toContain('client claims');
    await expect(service.updateEvent(1n, 691n, { statusCode: 'completed' }, 28n)).resolves.toMatchObject({ statusCode: 'completed' });
  });

  it('prevents bypass through workflow identity or approver edits', async () => {
    const { service, update } = setup();
    for (const data of [{ memo: null }, { eventTypeCode: 'general' as const }, { ownerUserId: '29' }]) {
      await expect(service.updateEvent(1n, 691n, data, 28n)).rejects.toThrow('일반 이벤트 편집');
    }
    expect(update).not.toHaveBeenCalled();
  });

  it('requires rechecking legacy unproven approval and resets rejected routes for a new request', async () => {
    const { service, current } = setup();
    current.approvalWorkflow = null; current.statusCode = 'approved';
    await expect(service.updateEvent(1n, 691n, { statusCode: 'completed' }, 28n)).rejects.toThrow('모든 결재 단계');
    await service.updateEvent(1n, 691n, { statusCode: 'approval_requested' }, 28n);
    await service.updateEvent(1n, 691n, { statusCode: 'rejected', approvalReason: '내용 보완' }, 29n);
    const requested = await service.updateEvent(1n, 691n, { statusCode: 'approval_requested' }, 28n);
    expect(requested).toMatchObject({ statusCode: 'approval_requested', approvalWorkflow: { steps: [{ status: 'pending' }, { status: 'pending' }] } });
  });
});

describe('Atomic report reservations', () => {
  function reservations() {
    return [1, 2, 3, 4].map(index => ({ eventCode: `REPORT-${index}`, eventName: `보고 ${index}`, memo: 'pmr-prr-workflow', eventTypeCode: 'report', statusCode: 'planned', ownerUserId: '28', scheduledAt: `2027-01-${String(index).padStart(2, '0')}T05:00:00Z`, approvalPolicy: 'phase_owner_then_approver' })) as CreateProjectEventDto[];
  }
  function batchSetup() {
    let persisted: Array<Record<string, unknown>> = [];
    let failOnCode: string | null = null;
    const notifications = { notifyMany: jest.fn(async () => undefined) };
    const client = {
      projectMember: { findMany: jest.fn(async () => members) },
      $transaction: async <T>(callback: (tx: unknown) => Promise<T>) => {
        const pending = [...persisted];
        const result = await callback({
          $queryRaw: jest.fn(async () => []),
          projectEvent: {
            findMany: async () => pending,
            create: async ({ data }: { data: Record<string, unknown> }) => {
              if (data.eventCode === failOnCode) throw new Error('storage unavailable');
              const event = { ...data, eventId: BigInt(pending.length + 1), isActive: true };
              pending.push(event);
              return event;
            },
          },
        });
        persisted = pending;
        return result;
      },
    };
    const service = new ControlService({ client } as unknown as DatabaseService, notifications as never, {} as never);
    return { service, notifications, persisted: () => persisted, fail: (code: string | null) => { failOnCode = code; } };
  }

  it('rolls back the entire repetition when a later write fails; retry creates one complete set', async () => {
    const context = batchSetup();
    context.fail('REPORT-2');
    await expect(context.service.createReportReservations(1n, reservations())).rejects.toThrow('storage unavailable');
    expect(context.persisted()).toHaveLength(0);
    expect(context.notifications.notifyMany).not.toHaveBeenCalled();
    context.fail(null);
    await expect(context.service.createReportReservations(1n, reservations())).resolves.toHaveLength(4);
    expect(context.persisted()).toHaveLength(4);
  });

  it('replays the original IDs after a lost response without extra rows or notifications', async () => {
    const context = batchSetup();
    const first = await context.service.createReportReservations(1n, reservations());
    const calls = context.notifications.notifyMany.mock.calls.length;
    const retry = await context.service.createReportReservations(1n, reservations());
    expect(retry.map(event => event.eventId)).toEqual(first.map(event => event.eventId));
    expect(context.persisted()).toHaveLength(4);
    expect(context.notifications.notifyMany).toHaveBeenCalledTimes(calls);
    const changed = reservations(); changed[0].eventName = 'different request';
    await expect(context.service.createReportReservations(1n, changed)).rejects.toThrow('같은 예약 코드');
    expect(context.persisted()).toHaveLength(4);
  });

  it('rejects malformed input before opening a transaction', async () => {
    const { service, persisted } = batchSetup();
    const malformed = reservations(); malformed[0].eventCode = 42 as unknown as string;
    await expect(service.createReportReservations(1n, malformed)).rejects.toThrow('1~12차수');
    const invalidOwner = reservations(); invalidOwner[0].ownerUserId = 'invalid';
    await expect(service.createReportReservations(1n, invalidOwner)).rejects.toThrow('지정 승인자');
    expect(persisted()).toHaveLength(0);
  });
});
