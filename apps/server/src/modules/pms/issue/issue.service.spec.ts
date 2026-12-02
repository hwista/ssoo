import type { DatabaseService } from '../../../database/database.service.js';
import { IssueService } from './issue.service.js';

function fixture(reason = 'hidden_cleanup') {
  const archive = { archiveId: 7n, sourceIssueId: 9n, projectId: 42n, isActive: true, archivedReasonCode: reason, statusCode: 'resolved', resolvedAt: new Date(), resolution: '처리 결과' };
  const issue = { id: 9n, projectId: 42n, isActive: false, statusCode: 'closed', resolution: '' };
  let writes = 0;
  const tx = {
    $executeRaw: async () => 1,
    issue: {
      findUnique: async () => issue,
      update: async ({ data }: { data: Partial<typeof issue> }) => { writes++; return Object.assign(issue, data); },
    },
    legacyIssueArchive: {
      findFirst: async ({ where }: { where: { projectId: bigint } }) => archive.isActive && where.projectId === archive.projectId ? archive : null,
      update: async ({ data }: { data: Partial<typeof archive> }) => Object.assign(archive, data),
    },
  };
  const client = { ...tx, $transaction: async (run: (value: typeof tx) => Promise<unknown>) => run(tx) };
  return { service: new IssueService({ client } as unknown as DatabaseService), archive, issue, writes: () => writes };
}

describe('Legacy issue archive ownership', () => {
  it('restores the original state once and retains the archive snapshot', async () => {
    const f = fixture();
    await f.service.restoreArchive(42n, 7n);
    expect(f.issue).toMatchObject({ isActive: true, statusCode: 'resolved', resolution: '처리 결과' });
    expect(f.archive.isActive).toBe(false);
    await expect(f.service.restoreArchive(42n, 7n)).rejects.toThrow('보존 기록');
    expect(f.writes()).toBe(1);
  });
  it('keeps converted records owned by their canonical module', async () => {
    const f = fixture('canonicalized_cleanup');
    await expect(f.service.restoreArchive(42n, 7n)).rejects.toThrow('전환된 담당 화면');
    expect(f.writes()).toBe(0);
    expect(f.archive.isActive).toBe(true);
  });
  it('does not overwrite the archive or reopen converted work through the old update API', async () => {
    const f = fixture('canonicalized_cleanup');
    await expect(f.service.update(9n, { isActive: true }, 42n)).rejects.toThrow('보관·전환된 기록');
    await expect(f.service.remove(9n, 42n)).rejects.toThrow('이미 보관·전환');
    expect(f.issue.isActive).toBe(false);
    expect(f.writes()).toBe(0);
    expect(f.archive.resolution).toBe('처리 결과');
  });
  it('rejects reads, edits, deletion and restore through a different project', async () => {
    const f = fixture();
    await expect(f.service.findOne(9n, 99n)).rejects.toThrow('not found');
    await expect(f.service.update(9n, { issueTitle: 'wrong project' }, 99n)).rejects.toThrow('not found');
    await expect(f.service.remove(9n, 99n)).rejects.toThrow('not found');
    await expect(f.service.restoreArchive(99n, 7n)).rejects.toThrow('보존 기록');
    expect(f.writes()).toBe(0);
  });
});

describe('Legacy issue single and bulk conversion', () => {
  it('moves each source once to its owner and preserves the same archive snapshot in both entry points', async () => {
    const sources = [
      { id: 9n, projectId: 42n, issueCode: 'OLD-RISK', issueTitle: '기존 위험', description: '원문 보존', issueTypeCode: 'risk', statusCode: 'open', priorityCode: 'high', isActive: true },
      { id: 10n, projectId: 42n, issueCode: 'OLD-CHANGE', issueTitle: '기존 변경', description: '변경 원문', issueTypeCode: 'requirement_change', statusCode: 'open', priorityCode: 'medium', isActive: true },
    ];
    const canonical: Array<{ owner: string; data: Record<string, unknown> }> = [];
    const archives: Array<Record<string, unknown>> = [];
    const owner = (name: string) => ({
      findFirst: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => { canonical.push({ owner: name, data }); return data; },
    });
    const tx = {
      $executeRaw: async () => 1,
      issue: {
        findMany: async ({ where }: { where: { projectId: bigint; id?: bigint } }) => sources.filter(row => row.isActive && row.projectId === where.projectId && (where.id === undefined || where.id === row.id)),
        update: async ({ where, data }: { where: { id: bigint }; data: Partial<typeof sources[number]> }) => Object.assign(sources.find(row => row.id === where.id)!, data),
        count: async () => sources.filter(row => row.isActive).length,
        groupBy: async () => [],
      },
      projectIssue: owner('issue'), projectRisk: owner('risk'), projectChangeRequest: owner('change'),
      legacyIssueArchive: {
        upsert: async ({ create }: { create: Record<string, unknown> }) => { archives.push(create); return create; },
        count: async () => archives.length,
      },
    };
    const client = { ...tx, $transaction: async (arg: ((value: typeof tx) => Promise<unknown>) | Promise<unknown>[]) => typeof arg === 'function' ? arg(tx) : Promise.all(arg) };
    const service = new IssueService({ client } as unknown as DatabaseService);
    await expect(service.canonicalizePendingCleanupRows(42n, 9n)).resolves.toMatchObject({ convertedCount: 1, riskCount: 1 });
    await expect(service.canonicalizePendingCleanupRows(42n)).resolves.toMatchObject({ convertedCount: 1, changeRequestCount: 1 });
    await expect(service.canonicalizePendingCleanupRows(42n, 9n)).rejects.toThrow('전환 대상이 변경');
    expect(canonical.map(row => row.owner)).toEqual(['risk', 'change']);
    expect(archives).toEqual([
      expect.objectContaining({ sourceIssueId: 9n, description: '원문 보존', statusCode: 'open', archivedReasonCode: 'canonicalized_cleanup' }),
      expect.objectContaining({ sourceIssueId: 10n, description: '변경 원문', statusCode: 'open', archivedReasonCode: 'canonicalized_cleanup' }),
    ]);
    expect(sources.every(row => !row.isActive)).toBe(true);
  });
});
