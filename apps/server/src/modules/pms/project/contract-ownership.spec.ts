import { jest } from '@jest/globals';
import type { DatabaseService } from '../../../database/database.service.js';
import { ProjectService } from './project.service.js';
import { ProjectHandoffContractService } from './project-handoff-contract.service.js';

describe('BMS handoff snapshot ownership', () => {
  const snapshot = { contractId: 8n, projectId: 1n, isPrimary: true, isActive: true, billingTypeCode: 'bms-billing-plan', deliveryMethodCode: 'domestic' };

  function setup() {
    const upsert = jest.fn(async ({ update }: { update: Record<string, unknown> }) => ({ contractSignedAt: null, contractAmount: 1300000n, contractUnitCode: 'KRW', billingTypeCode: 'bms-billing-plan', deliveryMethodCode: 'domestic', ...update }));
    const update = jest.fn();
    const client = {
      project: { findUnique: jest.fn(async () => ({ id: 1n })) },
      projectExecutionDetail: { upsert },
      projectContract: { findFirst: jest.fn(async () => snapshot), update },
      $transaction: async <T>(callback: (tx: unknown) => Promise<T>) => callback(client),
    };
    const db = { client, project: client.project } as unknown as DatabaseService;
    const project = new ProjectService(db, {} as never, {} as never, { syncCompatibilityProjectRelations: jest.fn(async () => undefined) } as never, { queueJob: jest.fn(async () => undefined) } as never, {} as never);
    const handoff = new ProjectHandoffContractService(db, {} as never, {} as never, {} as never);
    return { project, handoff, upsert, update };
  }

  it('changes PMS delivery information without rewriting the accepted contract snapshot', async () => {
    const { project, update, upsert } = setup();
    const result = await project.upsertExecutionDetail(1n, { deliveryMethodCode: 'cloud', memo: '실행 메모', nextProjectId: '' });
    expect(upsert).toHaveBeenCalled();
    expect(result).toMatchObject({ deliveryMethodCode: 'cloud', nextProjectId: null });
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects contract field edits through the execution endpoint before writing', async () => {
    const { project, upsert, update } = setup();
    await expect(project.upsertExecutionDetail(1n, { contractAmount: '999' })).rejects.toThrow('BMS 계약 정보');
    expect(upsert).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects direct snapshot and payment editing, including primary-contract replacement', async () => {
    const { handoff, update } = setup();
    await expect(handoff.updateContract(1n, 8n, { totalAmount: '999' })).rejects.toThrow('직접 변경');
    await expect(handoff.createContractPayment(1n, 8n, { amount: '999' }, 28n)).rejects.toThrow('직접 변경');
    await expect(handoff.updateContractPayment(1n, 8n, 1n, { amount: '999' })).rejects.toThrow('직접 변경');
    await expect(handoff.createContract(1n, { contractCode: 'LOCAL', title: 'local', isPrimary: true })).rejects.toThrow('직접 변경');
    expect(update).not.toHaveBeenCalled();
  });
});
