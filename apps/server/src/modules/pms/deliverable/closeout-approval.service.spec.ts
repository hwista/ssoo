import type { DatabaseService } from '../../../database/database.service.js';
import { CloseoutApprovalService } from './closeout-approval.service.js';

const target = { projectId: 42n, statusCode: 'execution', targetTypeCode: 'deliverable' as const, targetCode: 'ACCEPT' };
function fixture() {
  const step = { ...target, approvalStepId: 1n, approverUserId: 2n, approvalStatusCode: 'pending', isActive: true, sequenceNo: 1, memo: null };
  let memberActive = true;
  let decisions = 0;
  const client = {
    $transaction: async (run: (tx: DatabaseService['client']) => Promise<unknown>) => run(client as unknown as DatabaseService['client']),
    $queryRaw: async () => [],
    projectMember: { findMany: async () => memberActive ? [{ userId: 2n }, { userId: 3n }] : [] },
    projectCloseoutApprovalStep: {
      findFirst: async () => ({ ...step }), findMany: async () => [{ ...step }],
      update: async ({ data }: { data: Partial<typeof step> }) => { decisions++; Object.assign(step, data); return step; },
    },
    projectDeliverable: { findUnique: async () => ({ projectId: 42n, isActive: true }), update: async () => ({}) },
    projectCloseCondition: { update: async () => ({}) },
  };
  return { service: new CloseoutApprovalService({ client } as unknown as DatabaseService), step, revoke: () => { memberActive = false; }, decisions: () => decisions };
}
describe('Closeout approval responsibility', () => {
  it('blocks direct completion for pending or rejected routes and allows it only after approval', async () => {
    const f = fixture();
    let writes = 0;
    const change = async () => ++writes;
    await expect(f.service.withTargetStatusChange(target, true, change)).rejects.toThrow('승인이 완료되지');
    f.step.approvalStatusCode = 'rejected';
    await expect(f.service.withTargetStatusChange(target, true, change)).rejects.toThrow('승인이 완료되지');
    expect(writes).toBe(0);
    f.step.approvalStatusCode = 'approved';
    await expect(f.service.withTargetStatusChange(target, true, change)).resolves.toBe(1);
  });
  it('accepts the designated active member and rejects a repeated decision', async () => {
    const f = fixture();
    await f.service.decideStep(target, 1n, { approvalStatusCode: 'approved' }, 2n);
    expect(f.step.approvalStatusCode).toBe('approved');
    await expect(f.service.decideStep(target, 1n, { approvalStatusCode: 'rejected' }, 2n)).rejects.toThrow('이미 처리');
    expect(f.decisions()).toBe(1);
  });
  it('rejects another member and a revoked designated member without changing the target', async () => {
    const f = fixture();
    await expect(f.service.decideStep(target, 1n, { approvalStatusCode: 'approved' }, 3n)).rejects.toThrow('지정 승인자');
    f.revoke();
    await expect(f.service.decideStep(target, 1n, { approvalStatusCode: 'approved' }, 2n)).rejects.toThrow('활성 멤버');
    expect(f.decisions()).toBe(0);
  });
});
