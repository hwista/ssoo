import type { DatabaseService } from '../../../database/database.service.js';
import type { AiIndexingService } from '../../common/ai-index/ai-indexing.service.js';
import type { PmsWorkNotificationService } from '../settings/work-notification.service.js';
import { TaskService } from './task.service.js';

type Log = { effortLogId: bigint; taskId: bigint; projectId: bigint; actualHours: number; isActive: boolean; workDate: Date };
function fixture(manualHours = 0) {
  const task = { id: 1n, projectId: 42n, actualHours: manualHours as number | null, isActive: true, updatedAt: new Date() };
  const logs: Log[] = [];
  let serial = 0n;
  let transactions = 0;
  let locks = 0;
  const client = {
    $queryRaw: async () => { locks++; },
    $transaction: async (run: (tx: DatabaseService['client']) => Promise<unknown>) => { transactions++; return run(client as unknown as DatabaseService['client']); },
    task: {
      findFirst: async () => task, findUnique: async () => task,
      update: async ({ data }: { data: Partial<typeof task> }) => Object.assign(task, data),
    },
    taskEffortLog: {
      count: async () => logs.filter(l => l.isActive).length,
      create: async ({ data }: { data: Omit<Log, 'effortLogId' | 'isActive'> }) => { const log = { ...data, effortLogId: ++serial, isActive: true }; logs.push(log); return log; },
      findUnique: async ({ where }: { where: { effortLogId: bigint } }) => logs.find(l => l.effortLogId === where.effortLogId),
      update: async ({ where, data }: { where: { effortLogId: bigint }; data: Partial<Log> }) => Object.assign(logs.find(l => l.effortLogId === where.effortLogId)!, data),
      aggregate: async () => ({ _sum: { actualHours: logs.some(l => l.isActive) ? logs.filter(l => l.isActive).reduce((s,l) => s + l.actualHours, 0) : null } }),
    },
  };
  const service = new TaskService({ client } as unknown as DatabaseService, { queueJob: async () => ({ jobId: '1' }) } as unknown as AiIndexingService,
    { create: async () => [], publish: () => {} } as unknown as PmsWorkNotificationService);
  return { service, task, logs, counts: () => ({ transactions, locks }) };
}
const input = { taskId: '1', workDate: '2026-11-18', actualHours: 2 };
describe('Task effort ownership', () => {
  it('preserves the confirmed manual total before the first daily entry', async () => {
    const f = fixture(30);
    await expect(f.service.createEffortLog(42n, input)).rejects.toThrow('기존 직접 입력');
    expect(f.task.actualHours).toBe(30);
    expect(f.logs).toHaveLength(0);
    await f.service.createEffortLog(42n, { ...input, carryForwardManualHours: 30 });
    expect(f.task.actualHours).toBe(32);
    expect(f.logs).toHaveLength(2);
    expect(f.counts().locks).toBeGreaterThan(0);
  });
  it('rejects a stale manual conversion confirmation', async () => {
    const f = fixture(8);
    await expect(f.service.createEffortLog(42n, { ...input, carryForwardManualHours: 7 })).rejects.toThrow('기존 직접 입력');
    expect(f.task.actualHours).toBe(8);
  });
  it('derives totals on edit and delete and does not overwrite a later manual value on repeated delete', async () => {
    const f = fixture();
    const log = await f.service.createEffortLog(42n, input);
    await f.service.updateEffortLog(42n, log.effortLogId, { actualHours: 3 });
    expect(f.task.actualHours).toBe(3);
    await expect(f.service.update(1n, { actualHours: 20 }, 10n, 42n)).rejects.toThrow('공수 기록');
    await f.service.removeEffortLog(42n, log.effortLogId);
    expect(f.task.actualHours).toBeNull();
    f.task.actualHours = 7;
    await f.service.removeEffortLog(42n, log.effortLogId);
    expect(f.task.actualHours).toBe(7);
    await expect(f.service.updateEffortLog(42n, log.effortLogId, { isActive: true })).rejects.toThrow('기존 직접 입력');
  });
});
