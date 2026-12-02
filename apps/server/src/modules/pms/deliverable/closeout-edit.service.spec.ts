import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DatabaseService } from '../../../database/database.service.js';
import type { CloseoutApprovalService } from './closeout-approval.service.js';
import { DeliverableService } from './deliverable.service.js';
import { CloseConditionService } from './close-condition.service.js';
import { UpdateDeliverableMemoDto, UpdateCloseConditionDetailsDto } from './dto/deliverable.dto.js';

interface Row {
  projectId: bigint; statusCode: string; deliverableCode?: string; conditionCode?: string;
  isActive: boolean; memo: string; submissionStatusCode: string; submittedBy: bigint;
  isChecked: boolean; checkedBy: bigint; requiresDeliverable: boolean; sortOrder: number;
}
function fixture(kind: 'deliverable' | 'condition') {
  let row: Row | null = { projectId: 42n, statusCode: 'execution', [kind === 'deliverable' ? 'deliverableCode' : 'conditionCode']: 'DOC',
    isActive: true, memo: 'original', submissionStatusCode: 'confirmed', submittedBy: 7n,
    isChecked: true, checkedBy: 8n, requiresDeliverable: true, sortOrder: 2 };
  let beforeWrite: (() => void) | undefined;
  const model = {
    updateMany: async ({ where, data }: { where: Partial<Row>; data: Partial<Row> }) => {
      beforeWrite?.();
      if (!row || !Object.entries(where).every(([key, value]) => row?.[key as keyof Row] === value)) return { count: 0 };
      row = { ...row, ...data }; return { count: 1 };
    },
    findUniqueOrThrow: async () => { if (!row) throw new Error('missing'); return row; },
    create: () => { throw new Error('Editing must not create'); },
    upsert: () => { throw new Error('Editing must not upsert'); },
  };
  const tx = { projectDeliverable: model, projectCloseCondition: model };
  const db = { client: { $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) } } as unknown as DatabaseService;
  const approval = {} as CloseoutApprovalService;
  return {
    row: () => row,
    remove: () => { row = null; },
    beforeWrite: (action: () => void) => { beforeWrite = action; },
    deactivate: () => { if (row) row.isActive = false; },
    save: (projectId = 42n, statusCode = 'execution', code = 'DOC') => kind === 'deliverable'
      ? new DeliverableService(db, approval).updateMemo(projectId, statusCode, code, { memo: 'edited' })
      : new CloseConditionService(db, approval).updateDetails(projectId, statusCode, code, { memo: 'edited', requiresDeliverable: false, sortOrder: 3 }),
  };
}

describe.each(['deliverable', 'condition'] as const)('Existing %s editing', kind => {
  it('changes only metadata while retaining status, approval attribution and activation', async () => {
    const f = fixture(kind); await f.save();
    expect(f.row()).toMatchObject({ memo: 'edited', isActive: true, submissionStatusCode: 'confirmed', submittedBy: 7n, isChecked: true, checkedBy: 8n });
  });
  it.each(['project', 'stage', 'code'])('rejects another %s without changing the existing row', async mismatch => {
    const f = fixture(kind);
    await expect(f.save(mismatch === 'project' ? 99n : 42n, mismatch === 'stage' ? 'request' : 'execution', mismatch === 'code' ? 'OTHER' : 'DOC')).rejects.toBeInstanceOf(NotFoundException);
    expect(f.row()?.memo).toBe('original');
  });
  it('rejects a missing target without creating it', async () => {
    const f = fixture(kind); f.remove(); await expect(f.save()).rejects.toBeInstanceOf(NotFoundException); expect(f.row()).toBeNull();
  });
  it('rejects deletion immediately before the write without reactivation', async () => {
    const f = fixture(kind); f.beforeWrite(f.deactivate);
    await expect(f.save()).rejects.toBeInstanceOf(NotFoundException); expect(f.row()).toMatchObject({ isActive: false, memo: 'original' });
  });
});

describe('Closeout edit validation', () => {
  it('requires explicit text, boolean and nonnegative integer fields', async () => {
    expect(await validate(plainToInstance(UpdateDeliverableMemoDto, { memo: '' }))).toHaveLength(0);
    expect(await validate(plainToInstance(UpdateDeliverableMemoDto, {}))).not.toHaveLength(0);
    expect(await validate(plainToInstance(UpdateCloseConditionDetailsDto, { memo: '', requiresDeliverable: false, sortOrder: 0 }))).toHaveLength(0);
    for (const payload of [{ memo: null, requiresDeliverable: true, sortOrder: 0 }, { memo: '', requiresDeliverable: 'false', sortOrder: 0 }, { memo: '', requiresDeliverable: true, sortOrder: -1 }]) {
      expect(await validate(plainToInstance(UpdateCloseConditionDetailsDto, payload))).not.toHaveLength(0);
    }
  });
});
