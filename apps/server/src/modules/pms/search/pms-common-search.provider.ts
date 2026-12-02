import { Injectable, OnModuleInit } from '@nestjs/common';
import type { Prisma } from '@ssoo/database';
import type { CommonSearchResult } from '@ssoo/types/common';
import { DatabaseService } from '../../../database/database.service.js';
import { CommonSearchRegistryService } from '../../common/search/search-registry.service.js';
import type {
  CommonSearchProvider,
  CommonSearchProviderContext,
  CommonSearchProviderResult,
} from '../../common/search/search-provider.js';
import { shouldSkipEntityTypes } from '../../common/search/search-provider.js';
import { scoreCommonSearchValues } from '../../common/search/search-utils.js';
import { ProjectAccessService } from '../project/project-access.service.js';

const PHASE_LABELS: Record<string, string> = { request: '요청', proposal: '제안 참조', execution: '수행', transition: '전환' };
const STATE_LABELS: Record<string, string> = { waiting: '대기', in_progress: '진행중', done: '완료', not_started: '미시작', completed: '완료', cancelled: '취소', on_hold: '보류', open: '접수', resolved: '해결', closed: '종료' };

@Injectable()
export class PmsCommonSearchProvider implements CommonSearchProvider, OnModuleInit {
  readonly sourceApp = 'pms';
  readonly label = 'PMS';

  constructor(
    private readonly db: DatabaseService,
    private readonly registry: CommonSearchRegistryService,
    private readonly access: ProjectAccessService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async search({ query, currentUser, entityTypes }: CommonSearchProviderContext): Promise<CommonSearchProviderResult> {
    if (shouldSkipEntityTypes(entityTypes, ['project', 'task', 'projectIssue'])) {
      return { results: [] };
    }

    const userId = BigInt(currentUser.userId);
    const projectScope: Prisma.ProjectWhereInput = {
      isActive: true,
      OR: [
        { currentOwnerUserId: userId },
        { projectMembers: { some: { userId, isActive: true } } },
      ],
    };
    const contains = { contains: query, mode: 'insensitive' as const };
    const [projects, tasks, issues] = await Promise.all([
      shouldSkipEntityTypes(entityTypes, ['project']) ? Promise.resolve([]) : this.db.client.project.findMany({
      where: { ...projectScope, projectName: contains },
      take: 12,
      orderBy: { updatedAt: 'desc' },
      }),
      shouldSkipEntityTypes(entityTypes, ['task']) ? Promise.resolve([]) : this.db.client.task.findMany({
        where: { isActive: true, project: projectScope, OR: [{ taskName: contains }, { taskCode: contains }, { description: contains }] },
        include: { project: true }, take: 12, orderBy: { updatedAt: 'desc' },
      }),
      shouldSkipEntityTypes(entityTypes, ['projectIssue']) ? Promise.resolve([]) : this.db.client.projectIssue.findMany({
        where: { isActive: true, project: projectScope, OR: [{ issueTitle: contains }, { issueCode: contains }, { description: contains }] },
        include: { project: true }, take: 12, orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const projectIds = [...new Set([...projects.map(project => project.id), ...tasks.map(task => task.projectId), ...issues.map(issue => issue.projectId)])];
    const snapshots = await Promise.all(projectIds.map(id => this.access.getProjectAccess(id, currentUser)));
    const readable = new Set(projectIds.filter((_, index) => snapshots[index].features.canViewProject));
    return {
      capabilities: {
        keyword: true,
        metadata: true,
        semantic: false,
        vector: false,
        ragContext: false,
      },
      results: [...projects.filter(project => readable.has(project.id)).map((project): CommonSearchResult => ({
        id: `pms:project:${project.id.toString()}`,
        sourceApp: 'pms',
        entityType: 'project',
        title: project.projectName,
        summary: project.memo ?? `${PHASE_LABELS[project.statusCode] ?? project.statusCode} · ${STATE_LABELS[project.stageCode] ?? project.stageCode}`,
        snippets: [project.projectName, project.memo ?? ''].filter((value) => value.trim().length > 0),
        score: scoreCommonSearchValues(query, [project.projectName, project.memo]) + 8,
        ranker: 'keyword',
        matchReason: '프로젝트명',
        target: {
          sourceApp: 'pms',
          path: '/project/detail',
        },
        permissionState: 'readable',
        badges: [{ label: PHASE_LABELS[project.statusCode] ?? project.statusCode, tone: 'primary' }],
        updatedAt: project.updatedAt.toISOString(),
        metadata: {
          projectId: project.id.toString(),
          stageCode: project.stageCode,
          statusCode: project.statusCode,
        },
      })), ...tasks.filter(task => readable.has(task.projectId)).map((task): CommonSearchResult => ({
        id: `pms:task:${task.id}`, sourceApp: 'pms', entityType: 'task', title: task.taskName,
        summary: `${task.project.projectName} · ${task.taskCode} · ${STATE_LABELS[task.statusCode] ?? task.statusCode}`,
        snippets: [task.description ?? ''].filter(Boolean),
        score: scoreCommonSearchValues(query, [task.taskName, task.taskCode, task.description]) + 8,
        ranker: 'keyword', matchReason: '작업명·코드·내용', permissionState: 'readable',
        target: { sourceApp: 'pms', path: `/work?program=tasks&projectId=${task.projectId}&itemId=${task.id}` },
        updatedAt: task.updatedAt.toISOString(),
        metadata: { projectId: String(task.projectId), taskId: String(task.id), taskCode: task.taskCode },
      })), ...issues.filter(issue => readable.has(issue.projectId)).map((issue): CommonSearchResult => ({
        id: `pms:issue:${issue.projectIssueId}`, sourceApp: 'pms', entityType: 'projectIssue', title: issue.issueTitle,
        summary: `${issue.project.projectName} · ${issue.issueCode} · ${STATE_LABELS[issue.statusCode] ?? issue.statusCode}`,
        snippets: [issue.description ?? ''].filter(Boolean),
        score: scoreCommonSearchValues(query, [issue.issueTitle, issue.issueCode, issue.description]) + 8,
        ranker: 'keyword', matchReason: '이슈·피드백 제목·코드·내용', permissionState: 'readable',
        target: { sourceApp: 'pms', path: `/work?program=${issue.memo === 'review-feedback' ? 'feedback' : 'issues'}&projectId=${issue.projectId}&itemId=${issue.projectIssueId}` },
        updatedAt: issue.updatedAt.toISOString(),
        metadata: { projectId: String(issue.projectId), issueId: String(issue.projectIssueId), issueCode: issue.issueCode, ownerProgram: issue.memo === 'review-feedback' ? 'feedback' : 'issues' },
      }))],
    };
  }
}
