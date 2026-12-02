import { BadRequestException } from '@nestjs/common';
import type { DatabaseService } from '../../../database/database.service.js';
import type { CloseoutApprovalService } from './closeout-approval.service.js';
import { DeliverableService } from './deliverable.service.js';
import { CloseConditionService } from './close-condition.service.js';

function fixture(known = true) {
  const writes: Array<{ update: Record<string, unknown> }> = [];
  const approvalChecks: boolean[] = [];
  const client = {
    deliverable: { findUnique: async () => known ? { deliverableCode: 'DOC' } : null },
    projectDeliverable: { findUnique: async () => null, upsert: async (args: { update: Record<string, unknown> }) => { writes.push(args); return args.update; } },
  };
  const approval = {
    withTargetStatusChange: async (_target: unknown, completed: boolean, write: (tx: unknown) => Promise<unknown>) => {
      approvalChecks.push(completed);
      return write(client);
    },
  };
  return { service: new DeliverableService({ client } as unknown as DatabaseService, approval as unknown as CloseoutApprovalService), writes, approvalChecks };
}

describe('Project deliverable input recovery', () => {
  it('rejects an unknown catalogue code as a recoverable input error before writing', async () => {
    const f = fixture(false);
    await expect(f.service.upsert(42n, { statusCode: 'request', deliverableCode: 'UNKNOWN', submissionStatusCode: 'not_submitted' }, 7n)).rejects.toBeInstanceOf(BadRequestException);
    expect(f.writes).toHaveLength(0);
  });

  it('preserves an omitted event and clears an explicitly empty event through the approval guard', async () => {
    const f = fixture();
    const input = { statusCode: 'request', deliverableCode: 'DOC', submissionStatusCode: 'not_submitted' };
    await f.service.upsert(42n, input, 7n);
    await f.service.upsert(42n, { ...input, eventId: '' }, 7n);
    await f.service.upsert(42n, { ...input, submissionStatusCode: 'approved' }, 7n);
    expect(f.writes[0].update).not.toHaveProperty('eventId');
    expect(f.writes[1].update.eventId).toBeNull();
    expect(f.approvalChecks).toEqual([false, false, true]);
    expect(f.writes[2].update.submittedBy).toBe(7n);
    expect(f.writes[2].update.submittedAt).toBeInstanceOf(Date);
  });
});

describe('Closeout action attribution', () => {
  it('preserves the original submitter when approving and clears submission attribution on withdrawal', async () => {
    const original = { submittedAt: new Date('2026-11-01T12:30:00Z'), submittedBy: 8n };
    const client = { projectDeliverable: { findUnique: async () => original, update: async ({ data }: { data: Record<string, unknown> }) => data } };
    const approval = { withTargetStatusChange: async (_target: unknown, _completed: boolean, write: (tx: unknown) => Promise<unknown>) => write(client) };
    const service = new DeliverableService({ client } as unknown as DatabaseService, approval as unknown as CloseoutApprovalService);
    const approved = await service.updateSubmission(42n, 'request', 'DOC', { submissionStatusCode: 'confirmed' }, 7n);
    expect(approved).toMatchObject(original);
    const withdrawn = await service.updateSubmission(42n, 'request', 'DOC', { submissionStatusCode: 'not_submitted' }, 7n);
    expect(withdrawn).toMatchObject({ submittedAt: null, submittedBy: null });
  });

  it('records the acting user for a condition check and clears that user when unchecked', async () => {
    const client = { projectCloseCondition: { findUnique: async () => ({ requiresDeliverable: false }), update: async ({ data }: { data: Record<string, unknown> }) => data } };
    const approval = { withTargetStatusChange: async (_target: unknown, _completed: boolean, write: (tx: unknown) => Promise<unknown>) => write(client) };
    const service = new CloseConditionService({ client } as unknown as DatabaseService, approval as unknown as CloseoutApprovalService);
    expect(await service.toggleCheck(42n, 'request', 'ACCEPT', { isChecked: true }, 7n)).toMatchObject({ isChecked: true, checkedBy: 7n });
    expect(await service.toggleCheck(42n, 'request', 'ACCEPT', { isChecked: false }, 7n)).toMatchObject({ isChecked: false, checkedBy: null, checkedAt: null });
  });
});
