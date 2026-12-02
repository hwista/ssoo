import type { DatabaseService } from '../../../database/database.service.js';
import type { CommonSearchRegistryService } from '../../common/search/search-registry.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import type { ProjectAccessService } from '../project/project-access.service.js';
import { PmsCommonSearchProvider } from './pms-common-search.provider.js';

function fixture() {
  const project = { id: 7n, projectName: '운영 전환', memo: null, statusCode: 'transition', stageCode: 'done', updatedAt: new Date('2026-11-23T00:00:00Z') };
  const rows: Record<string, unknown[]> = {
    project: [project],
    task: [{ id: 8n, projectId: 7n, project, taskCode: 'WORK-8', taskName: '인수 자료 준비', description: '설치 절차', statusCode: 'in_progress', updatedAt: project.updatedAt }],
    projectIssue: [{ projectIssueId: 9n, projectId: 7n, project, issueCode: 'ISSUE-9', issueTitle: '운영 확인', description: '검토 필요', memo: null, statusCode: 'open', updatedAt: project.updatedAt }],
  };
  const queries: { model: string; args: unknown }[] = [];
  const checks: bigint[] = [];
  const denied = new Set<bigint>();
  const client = Object.fromEntries(Object.keys(rows).map(model => [model, { findMany: async (args: unknown) => { queries.push({ model, args }); return rows[model]; } }]));
  const service = new PmsCommonSearchProvider({ client } as unknown as DatabaseService, {} as CommonSearchRegistryService,
    { getProjectAccess: async (id: bigint) => { checks.push(id); return { features: { canViewProject: !denied.has(id) } }; } } as unknown as ProjectAccessService);
  return { service, rows, queries, checks, denied };
}
const currentUser = { userId: '28' } as TokenPayload;

describe('PMS common search owner destinations', () => {
  it('returns the exact task and canonical issue, preserving the existing project result', async () => {
    const f = fixture();
    const result = await f.service.search({ query: '운영', currentUser });
    expect(result.results.map(item => item.entityType)).toEqual(['project', 'task', 'projectIssue']);
    expect(result.results[1]).toMatchObject({ target: { path: '/work?program=tasks&projectId=7&itemId=8' }, metadata: { projectId: '7', taskCode: 'WORK-8', taskId: '8' } });
    expect(result.results[2]).toMatchObject({ target: { path: '/work?program=issues&projectId=7&itemId=9' }, metadata: { issueId: '9', ownerProgram: 'issues' } });
    expect(f.checks).toEqual([7n]);
  });
  it('removes project and child records after the project permission is revoked', async () => {
    const f = fixture(); f.denied.add(7n);
    expect((await f.service.search({ query: '운영', currentUser })).results).toEqual([]);
  });
  it('routes review feedback to its own program', async () => {
    const f = fixture(); (f.rows.projectIssue[0] as { memo: string | null }).memo = 'review-feedback';
    const result = await f.service.search({ query: '운영', currentUser, entityTypes: ['projectIssue'] });
    expect(result.results[0]).toMatchObject({ target: { path: '/work?program=feedback&projectId=7&itemId=9' }, metadata: { ownerProgram: 'feedback' } });
    expect(f.queries.map(query => query.model)).toEqual(['projectIssue']);
  });
  it('limits child candidates to active records in the same existing ownership/membership scope', async () => {
    const f = fixture(); await f.service.search({ query: 'WORK-8', currentUser, entityTypes: ['task'] });
    expect(f.queries).toHaveLength(1);
    expect(f.queries[0]).toMatchObject({ model: 'task', args: { where: { isActive: true, project: { isActive: true, OR: [{ currentOwnerUserId: 28n }, { projectMembers: { some: { userId: 28n, isActive: true } } }] }, OR: [{ taskName: { contains: 'WORK-8' } }, { taskCode: { contains: 'WORK-8' } }, { description: { contains: 'WORK-8' } }] } } });
  });
  it('does not query or expose unrelated entity types', async () => {
    const f = fixture(); expect((await f.service.search({ query: '운영', currentUser, entityTypes: ['document'] })).results).toEqual([]); expect(f.queries).toEqual([]);
  });
});
