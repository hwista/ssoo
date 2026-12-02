import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DatabaseService } from '../../../database/database.service.js';
import { ProjectHandoffContractService } from './project-handoff-contract.service.js';

function fixture(status = 'pending') {
  const row = { handoffId: 3n, projectId: 42n, isActive: true, handoffStatusCode: status,
    handoffTypeCode: 'phase_transition', toPhaseCode: 'operation', toUserId: 7n, assignedRoleCode: null,
    requestedAt: new Date('2026-11-01'), respondedAt: null, respondedByUserId: null, memo: 'original' };
  let beforeWrite: (() => void) | undefined;
  const calls = { updates: 0, summaries: 0, ownerAssignments: 0 };
  const project = { currentOwnerUserId: 1n };
  const projectUpdates: Record<string, unknown>[] = [];
  const tx = {
    projectHandoff: {
      findFirst: async ({ where }: { where: Partial<typeof row> }) => Object.entries(where).every(([key, value]) => row[key as keyof typeof row] === value) ? { ...row } : null,
      updateMany: async ({ where, data }: { where: Partial<typeof row>; data: Partial<typeof row> }) => {
        beforeWrite?.();
        if (!Object.entries(where).every(([key, value]) => row[key as keyof typeof row] === value)) return { count: 0 };
        Object.assign(row, data); calls.updates++; return { count: 1 };
      },
      findUniqueOrThrow: async () => ({ ...row }),
    },
    project: { update: async ({ data }: { data: Record<string, unknown> }) => {
      calls.summaries++; projectUpdates.push(data); Object.assign(project, data);
    } },
    projectTransitionDetail: { upsert: async () => { calls.ownerAssignments++; } },
  };
  const db = { client: { ...tx, $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) } } as unknown as DatabaseService;
  return { row, calls, project, projectUpdates, service: new ProjectHandoffContractService(db), race: (action: () => void) => { beforeWrite = action; } };
}

describe('Handoff editor business preconditions', () => {
  it('edits pending metadata without assigning a new owner', async () => {
    const f = fixture(); await f.service.updateHandoff(42n, 3n, { memo: 'edited' }, 9n);
    expect(f.row.memo).toBe('edited'); expect(f.row.handoffStatusCode).toBe('pending'); expect(f.calls.ownerAssignments).toBe(0);
  });
  it('refreshes the pending type summary without changing the current owner', async () => {
    const f = fixture();
    await f.service.updateHandoff(42n, 3n, { handoffTypeCode: 'reassignment' }, 9n);
    expect(f.row.handoffTypeCode).toBe('reassignment');
    expect(f.projectUpdates.at(-1)).toMatchObject({ handoffTypeCode: 'reassignment', handoffStatusCode: 'pending' });
    expect(f.project.currentOwnerUserId).toBe(1n);
    expect(f.calls.ownerAssignments).toBe(0);
  });
  it.each(['accepted', 'rejected', 'cancelled'])('rejects metadata on %s handoffs without writes or reassignment', async status => {
    const f = fixture(status); await expect(f.service.updateHandoff(42n, 3n, { toUserId: '10', memo: 'edited' }, 9n)).rejects.toBeInstanceOf(ConflictException);
    expect(f.row.memo).toBe('original'); expect(f.calls).toEqual({ updates: 0, summaries: 0, ownerAssignments: 0 });
  });
  it.each(['accepted', 'cancelled', 'deleted'])('rejects a concurrent %s change immediately before editing', async state => {
    const f = fixture(); f.race(() => { if (state === 'deleted') f.row.isActive = false; else f.row.handoffStatusCode = state; });
    await expect(f.service.updateHandoff(42n, 3n, { memo: 'edited' }, 9n)).rejects.toBeInstanceOf(ConflictException);
    expect(f.row.memo).toBe('original'); expect(f.calls).toEqual({ updates: 0, summaries: 0, ownerAssignments: 0 });
  });
  it('keeps acceptance attribution and applies the owner only once for a status transition', async () => {
    const f = fixture(); await f.service.updateHandoff(42n, 3n, { handoffStatusCode: 'accepted' }, 9n);
    expect(f.row).toMatchObject({ handoffStatusCode: 'accepted', respondedByUserId: 9n }); expect(f.calls.ownerAssignments).toBe(1);
    await f.service.updateHandoff(42n, 3n, { handoffStatusCode: 'accepted' }, 10n);
    expect(f.row.respondedByUserId).toBe(9n); expect(f.calls.ownerAssignments).toBe(1);
    expect(f.calls.summaries).toBe(1);
  });
  it('does not restore an old owner when an accepted handoff is retried after another acceptance', async () => {
    const f = fixture();
    await f.service.updateHandoff(42n, 3n, { handoffStatusCode: 'accepted' }, 9n);
    const firstAccepted = { ...f.row };
    Object.assign(f.row, { handoffId: 4n, handoffStatusCode: 'pending', toUserId: 8n });
    await f.service.updateHandoff(42n, 4n, { handoffStatusCode: 'accepted' }, 9n);
    expect(f.project.currentOwnerUserId).toBe(8n);
    const updatesBeforeRetry = f.projectUpdates.length;
    Object.assign(f.row, firstAccepted);
    await f.service.updateHandoff(42n, 3n, { handoffStatusCode: 'accepted' }, 10n);
    expect(f.project.currentOwnerUserId).toBe(8n);
    expect(f.projectUpdates).toHaveLength(updatesBeforeRetry);
    expect(f.calls.ownerAssignments).toBe(2);
  });
  it('does not edit a different project or missing handoff', async () => {
    const f = fixture(); await expect(f.service.updateHandoff(99n, 3n, { memo: 'edited' }, 9n)).rejects.toBeInstanceOf(NotFoundException);
    await expect(f.service.updateHandoff(42n, 4n, { memo: 'edited' }, 9n)).rejects.toBeInstanceOf(NotFoundException); expect(f.calls.updates).toBe(0);
  });
});
