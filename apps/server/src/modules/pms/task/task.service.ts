import { PmsWorkNotificationService } from '../settings/work-notification.service.js';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { ExtendedPrismaClient } from '@ssoo/database';
import { DatabaseService } from '../../../database/database.service.js';
import type {
  CreateTaskEffortLogDto,
  CreateTaskDto,
  TaskAiIndexBackfillItem,
  TaskAiIndexBackfillRequest,
  TaskAiIndexBackfillResponse,
  UpdateTaskEffortLogDto,
  UpdateTaskDto,
} from '@ssoo/types';
import type { AiIndexJobType, AiIndexJsonObject } from '@ssoo/types/common';
import { AiIndexingService } from '../../common/ai-index/ai-indexing.service.js';

const DEFAULT_TASK_AI_INDEX_BACKFILL_LIMIT = 100;
const MAX_TASK_AI_INDEX_BACKFILL_LIMIT = 500;
const DEFAULT_TASK_AI_INDEX_BACKFILL_REASON = 'task_backfill_requested';
const TASK_EFFORT_LOG_SOURCE = 'pms.task.effort-log';
const TASK_EFFORT_LOG_INCLUDE = {
  task: {
    select: {
      id: true,
      taskCode: true,
      taskName: true,
    },
  },
  user: {
    select: {
      id: true,
      userName: true,
      displayName: true,
    },
  },
} as const;

interface TaskAiIndexQueueOptions {
  payload?: AiIndexJsonObject;
  priority?: number;
}

interface TaskAiIndexQueueResult {
  status: 'queued' | 'failed';
  errorMessage?: string;
}

@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly aiIndexingService: AiIndexingService,
    private readonly workNotifications: PmsWorkNotificationService,
  ) {}

  async findByProject(projectId: bigint) {
    return this.db.client.task.findMany({
      where: { projectId, isActive: true },
      include: {
        assignee: {
          select: { id: true, userName: true, displayName: true },
        },
      },
      orderBy: [{ depth: 'asc' }, { sortOrder: 'asc' }, { taskCode: 'asc' }],
    });
  }

  async findOne(id: bigint, projectId?: bigint) {
    const task = await this.db.client.task.findUnique({
      where: { id },
      include: {
        assignee: {
          select: { id: true, userName: true, displayName: true },
        },
        childTasks: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { taskCode: 'asc' }],
        },
      },
    });
    if (!task || (projectId !== undefined && task.projectId !== projectId)) throw new NotFoundException(`Task ${id} not found`);
    return task;
  }

  async findEffortLogsByProject(projectId: bigint) {
    return this.db.client.taskEffortLog.findMany({
      where: { projectId, isActive: true },
      include: TASK_EFFORT_LOG_INCLUDE,
      orderBy: [{ workDate: 'desc' }, { createdAt: 'desc' }, { effortLogId: 'desc' }],
    });
  }

  async createEffortLog(projectId: bigint, dto: CreateTaskEffortLogDto) {
    const log = await this.db.client.$transaction(async (tx) => {
      const task = await this.resolveTaskForEffortLog(projectId, dto.taskId, tx);
      await this.lockEffortTasks(tx, projectId, [task.id]);
      await this.preserveManualEffort(tx, projectId, task.id, dto.carryForwardManualHours);
      if (dto.workTypeCode === 'opening_balance') throw new BadRequestException('이전 누적 공수는 직접 입력 보존 절차로만 생성할 수 있습니다.');
      const userId = await this.resolveEffortLogUserId(dto.userId);
      const actualHours = this.normalizeEffortHours(dto.actualHours);

      const log = await tx.taskEffortLog.create({
        data: {
          projectId,
          taskId: task.id,
          userId,
          workDate: this.normalizeEffortWorkDate(dto.workDate),
          actualHours,
          workTypeCode: this.normalizeEffortWorkTypeCode(dto.workTypeCode),
          summary: this.normalizeOptionalText(dto.summary),
          memo: this.normalizeOptionalText(dto.memo),
          lastSource: TASK_EFFORT_LOG_SOURCE,
          lastActivity: 'task_effort_log_created',
        },
        include: TASK_EFFORT_LOG_INCLUDE,
      });

      await this.refreshTaskActualHours(task.id, tx);
      return log;
    });
    await this.queueTaskAiIndexJob(log.taskId, 'upsert', 'task_effort_log_created', projectId, {
      payload: {
        effortLogId: log.effortLogId.toString(),
        workDate: log.workDate.toISOString(),
        actualHours: Number(log.actualHours),
      },
    });

    return log;
  }

  async updateEffortLog(projectId: bigint, effortLogId: bigint, dto: UpdateTaskEffortLogDto) {
    const log = await this.db.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT effort_log_id FROM pms.pr_task_effort_log_m WHERE effort_log_id = ${effortLogId} AND project_id = ${projectId} FOR UPDATE`;
      const existing = await tx.taskEffortLog.findUnique({ where: { effortLogId } });
      if (!existing || existing.projectId !== projectId) {
        throw new NotFoundException(`Task effort log ${effortLogId} not found`);
      }

      const nextTask =
        dto.taskId !== undefined
          ? await this.resolveTaskForEffortLog(projectId, dto.taskId, tx)
          : null;
      const nextUserId =
        dto.userId !== undefined ? await this.resolveEffortLogUserId(dto.userId) : undefined;
      if (existing.workTypeCode === 'opening_balance' && dto.workTypeCode !== undefined && dto.workTypeCode !== existing.workTypeCode) throw new BadRequestException('이전 누적 공수의 유형은 변경할 수 없습니다.');
      const nextActualHours =
        dto.actualHours !== undefined ? this.normalizeEffortHours(dto.actualHours, existing.workTypeCode === 'opening_balance') : undefined;

      await this.lockEffortTasks(tx, projectId, [existing.taskId, ...(nextTask ? [nextTask.id] : [])]);
      if ((dto.isActive ?? existing.isActive) && ((!existing.isActive) || (nextTask && nextTask.id !== existing.taskId))) {
        await this.preserveManualEffort(tx, projectId, nextTask?.id ?? existing.taskId);
      }
      const log = await tx.taskEffortLog.update({
        where: { effortLogId },
        data: {
          ...(nextTask && { taskId: nextTask.id }),
          ...(nextUserId !== undefined && { userId: nextUserId }),
          ...(dto.workDate !== undefined && { workDate: this.normalizeEffortWorkDate(dto.workDate) }),
          ...(nextActualHours !== undefined && { actualHours: nextActualHours }),
          ...(dto.workTypeCode !== undefined && { workTypeCode: this.normalizeEffortWorkTypeCode(dto.workTypeCode) }),
          ...(dto.summary !== undefined && { summary: this.normalizeOptionalText(dto.summary) }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
          ...(dto.memo !== undefined && { memo: this.normalizeOptionalText(dto.memo) }),
          lastSource: TASK_EFFORT_LOG_SOURCE,
          lastActivity: 'task_effort_log_updated',
        },
        include: TASK_EFFORT_LOG_INCLUDE,
      });

      if (existing.isActive) await this.refreshTaskActualHours(existing.taskId, tx);
      if (log.isActive && (!existing.isActive || log.taskId !== existing.taskId)) {
        await this.refreshTaskActualHours(log.taskId, tx);
      }
      return log;
    });
    await this.queueTaskAiIndexJob(log.taskId, 'upsert', 'task_effort_log_updated', projectId, {
      payload: {
        effortLogId: log.effortLogId.toString(),
        active: log.isActive,
      },
    });

    return log;
  }

  async removeEffortLog(projectId: bigint, effortLogId: bigint) {
    const log = await this.db.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT effort_log_id FROM pms.pr_task_effort_log_m WHERE effort_log_id = ${effortLogId} AND project_id = ${projectId} FOR UPDATE`;
      const existing = await tx.taskEffortLog.findUnique({ where: { effortLogId } });
      if (!existing || existing.projectId !== projectId) {
        throw new NotFoundException(`Task effort log ${effortLogId} not found`);
      }

      if (!existing.isActive) return existing;
      await this.lockEffortTasks(tx, projectId, [existing.taskId]);
      const log = await tx.taskEffortLog.update({
        where: { effortLogId },
        data: {
          isActive: false,
          lastSource: TASK_EFFORT_LOG_SOURCE,
          lastActivity: 'task_effort_log_deleted',
        },
        include: TASK_EFFORT_LOG_INCLUDE,
      });

      await this.refreshTaskActualHours(existing.taskId, tx);
      return log;
    });
    await this.queueTaskAiIndexJob(log.taskId, 'upsert', 'task_effort_log_deleted', projectId, {
      payload: {
        effortLogId: log.effortLogId.toString(),
        active: false,
      },
    });

    return log;
  }

  async queueAiIndexBackfill(
    projectId: bigint,
    request: TaskAiIndexBackfillRequest = {},
  ): Promise<TaskAiIndexBackfillResponse> {
    const limit = this.normalizeAiIndexBackfillLimit(request.limit);
    const requestedTaskIds = this.normalizeAiIndexBackfillTaskIds(request.taskIds);
    const reasonCode = request.reasonCode?.trim() || DEFAULT_TASK_AI_INDEX_BACKFILL_REASON;
    const includeInactive = request.includeInactive === true;
    const limitedTaskIds = requestedTaskIds.slice(0, limit);
    const rows = await this.db.client.task.findMany({
      where: {
        projectId,
        ...(includeInactive ? {} : { isActive: true }),
        ...(limitedTaskIds.length > 0 ? { id: { in: limitedTaskIds } } : {}),
      },
      select: {
        id: true,
        projectId: true,
        updatedAt: true,
      },
      orderBy: [
        { updatedAt: 'desc' },
        { id: 'asc' },
      ],
      take: limit,
    });
    const items: TaskAiIndexBackfillItem[] = [];

    for (const row of rows) {
      const result = await this.queueTaskAiIndexJob(
        row.id,
        'backfill',
        reasonCode,
        row.projectId,
        {
          priority: 30,
          payload: {
            backfill: true,
            includeInactive,
            taskUpdatedAt: row.updatedAt.toISOString(),
            selectedLimit: limit,
          },
        },
      );
      items.push({
        taskId: row.id.toString(),
        status: result.status,
        ...(result.errorMessage ? { errorMessage: result.errorMessage } : {}),
      });
    }

    const queuedCount = items.filter((item) => item.status === 'queued').length;
    const failedCount = items.length - queuedCount;

    return {
      sourceApp: 'pms',
      entityType: 'task',
      jobType: 'backfill',
      projectId: projectId.toString(),
      requestedCount: requestedTaskIds.length,
      selectedCount: rows.length,
      queuedCount,
      failedCount,
      limit,
      includeInactive,
      reasonCode,
      items,
    };
  }

  async create(projectId: bigint, dto: CreateTaskDto, actorUserId: bigint) {
    if (dto.statusCode !== undefined && !['not_started', 'in_progress', 'completed', 'on_hold', 'cancelled'].includes(dto.statusCode)) throw new BadRequestException('작업 상태가 올바르지 않습니다.');
    if (dto.progressRate !== undefined && (!Number.isFinite(dto.progressRate) || dto.progressRate < 0 || dto.progressRate > 100)) throw new BadRequestException('진척률은 0부터 100 사이여야 합니다.');
    const wbsId = await this.resolveWbsId(projectId, dto.wbsId);

    const { task, notifications } = await this.db.client.$transaction(async (tx) => {
      const assigneeUserId = this.parseAssignee(dto.assigneeUserId);
      if (assigneeUserId) await this.workNotifications.assertAssignee(tx, projectId, assigneeUserId);
      const task = await tx.task.create({
        data: {
          projectId,
          wbsId,
          parentTaskId: dto.parentTaskId ? BigInt(dto.parentTaskId) : null,
          taskCode: dto.taskCode,
          taskName: dto.taskName,
          statusCode: dto.statusCode ?? 'not_started',
          progressRate: dto.progressRate ?? 0,
          description: dto.description,
          taskTypeCode: dto.taskTypeCode,
          priorityCode: dto.priorityCode ?? 'normal',
          assigneeUserId,
          plannedStartAt: dto.plannedStartAt ? new Date(dto.plannedStartAt) : null,
          plannedEndAt: dto.plannedEndAt ? new Date(dto.plannedEndAt) : null,
          estimatedHours: dto.estimatedHours,
          depth: dto.depth ?? 0,
          sortOrder: dto.sortOrder ?? 0,
          memo: dto.memo,
        },
        include: {
          assignee: {
            select: { id: true, userName: true, displayName: true },
          },
        },
      });
      const notifications = await this.workNotifications.create(tx, {
        projectId, actorUserId, recipients: [task.assigneeUserId], kind: 'task-assignment',
        referenceId: task.id, title: task.taskName,
      });
      return { task, notifications };
    }).catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('같은 코드의 작업이 이미 등록되어 있습니다. 목록을 확인해 주세요.');
      }
      throw error;
    });
    this.workNotifications.publish(notifications);
    await this.queueTaskAiIndexJob(task.id, 'upsert', 'task_created', task.projectId);
    return task;
  }

  async update(id: bigint, dto: UpdateTaskDto, actorUserId: bigint, projectId: bigint) {
    const { task, notifications } = await this.db.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT task_id FROM pms.pr_task_m WHERE task_id = ${id} AND project_id = ${projectId} FOR UPDATE`;
      const existing = await tx.task.findUnique({ where: { id } });
      if (!existing || existing.projectId !== projectId) throw new NotFoundException(`Task ${id} not found`);

      if (dto.actualHours != null && (!Number.isFinite(dto.actualHours) || dto.actualHours < 0)) throw new BadRequestException('실제 공수는 0 이상의 숫자여야 합니다.');
      if (dto.actualHours !== undefined && await tx.taskEffortLog.count({ where: { taskId: id, isActive: true } }) > 0) {
        throw new ConflictException('일일 공수가 있는 작업입니다. 실제 공수는 공수 기록을 수정해 주세요.');
      }
      const wbsId =
        dto.wbsId !== undefined
          ? await this.resolveWbsId(existing.projectId, dto.wbsId)
          : undefined;

      const assigneeUserId = dto.assigneeUserId !== undefined ? this.parseAssignee(dto.assigneeUserId) : existing.assigneeUserId;
      if (assigneeUserId && assigneeUserId !== existing.assigneeUserId) {
        await this.workNotifications.assertAssignee(tx, projectId, assigneeUserId);
      }
      const task = await tx.task.update({
        where: { id },
        data: {
          ...(wbsId !== undefined && { wbsId }),
          ...(dto.taskName !== undefined && { taskName: dto.taskName }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.taskTypeCode !== undefined && { taskTypeCode: dto.taskTypeCode }),
          ...(dto.statusCode !== undefined && { statusCode: dto.statusCode }),
          ...(dto.priorityCode !== undefined && { priorityCode: dto.priorityCode }),
          ...(dto.assigneeUserId !== undefined && { assigneeUserId }),
          ...(dto.plannedStartAt !== undefined && { plannedStartAt: dto.plannedStartAt ? new Date(dto.plannedStartAt) : null }),
          ...(dto.plannedEndAt !== undefined && { plannedEndAt: dto.plannedEndAt ? new Date(dto.plannedEndAt) : null }),
          ...(dto.actualStartAt !== undefined && { actualStartAt: dto.actualStartAt ? new Date(dto.actualStartAt) : null }),
          ...(dto.actualEndAt !== undefined && { actualEndAt: dto.actualEndAt ? new Date(dto.actualEndAt) : null }),
          ...(dto.progressRate !== undefined && { progressRate: dto.progressRate }),
          ...(dto.estimatedHours !== undefined && { estimatedHours: dto.estimatedHours }),
          ...(dto.actualHours !== undefined && { actualHours: dto.actualHours }),
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
          ...(dto.memo !== undefined && { memo: dto.memo }),
        },
        include: {
          assignee: {
            select: { id: true, userName: true, displayName: true },
          },
        },
      });
      const notifications = task.isActive && assigneeUserId !== existing.assigneeUserId
        ? await this.workNotifications.create(tx, {
            projectId, actorUserId, recipients: [assigneeUserId], kind: 'task-assignment',
            referenceId: task.id, title: task.taskName,
          }) : [];
      return { task, notifications };
    });
    this.workNotifications.publish(notifications);
    await this.queueTaskAiIndexJob(task.id, 'upsert', 'task_updated', task.projectId);
    return task;
  }

  async remove(id: bigint, projectId?: bigint) {
    const existing = await this.db.client.task.findUnique({ where: { id } });
    if (!existing || (projectId !== undefined && existing.projectId !== projectId)) throw new NotFoundException(`Task ${id} not found`);
    const task = await this.db.client.task.delete({ where: { id } });
    await this.queueTaskAiIndexJob(id, 'delete', 'task_deleted', existing.projectId);
    return task;
  }

  assignees(projectId: bigint) {
    return this.workNotifications.assignees(projectId);
  }

  private parseAssignee(value?: string | null): bigint | null {
    if (value === undefined || value === null || value === '') return null;
    if (!/^\d+$/.test(value) || BigInt(value) <= 0n) throw new BadRequestException('유효한 담당자 식별자가 필요합니다.');
    return BigInt(value);
  }

  private async queueTaskAiIndexJob(
    taskId: bigint,
    jobType: AiIndexJobType,
    reasonCode: string,
    projectId: bigint,
    options: TaskAiIndexQueueOptions = {},
  ): Promise<TaskAiIndexQueueResult> {
    try {
      const payload = {
        source: 'pms.task',
        ...options.payload,
        reasonCode,
        projectId: projectId.toString(),
      } satisfies AiIndexJsonObject;

      await this.aiIndexingService.queueJob({
        sourceApp: 'pms',
        entityType: 'task',
        entityId: taskId.toString(),
        jobType,
        priority: options.priority ?? this.resolveTaskAiIndexJobPriority(jobType),
        payload,
      });
      return { status: 'queued' };
    } catch (error) {
      const errorMessage = this.getAiIndexErrorMessage(error);
      this.logger.warn(
        `PMS task AI index job queue failed (${taskId.toString()}, ${reasonCode}): ${errorMessage}`,
      );
      return {
        status: 'failed',
        errorMessage,
      };
    }
  }

  private resolveTaskAiIndexJobPriority(jobType: AiIndexJobType): number {
    if (jobType === 'delete') {
      return 10;
    }

    if (jobType === 'backfill') {
      return 30;
    }

    return 20;
  }

  private normalizeAiIndexBackfillLimit(limit: number | undefined): number {
    const parsedLimit = Number(limit);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      return DEFAULT_TASK_AI_INDEX_BACKFILL_LIMIT;
    }

    return Math.min(Math.floor(parsedLimit), MAX_TASK_AI_INDEX_BACKFILL_LIMIT);
  }

  private normalizeAiIndexBackfillTaskIds(taskIds: string[] | undefined): bigint[] {
    if (!taskIds || taskIds.length === 0) {
      return [];
    }

    const normalizedIds = new Set<bigint>();
    for (const value of taskIds) {
      const trimmedValue = value.trim();
      if (!/^\d+$/.test(trimmedValue)) {
        throw new BadRequestException('유효한 태스크 식별자 목록이 아닙니다.');
      }
      normalizedIds.add(BigInt(trimmedValue));
    }

    return [...normalizedIds];
  }

  private getAiIndexErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private async resolveWbsId(projectId: bigint, wbsId?: string | null) {
    if (wbsId === undefined) {
      return undefined;
    }

    if (wbsId === null || wbsId === '') {
      return null;
    }

    const resolved = await this.db.client.wbs.findFirst({
      where: { id: BigInt(wbsId), projectId, isActive: true },
      select: { id: true },
    });

    if (!resolved) {
      throw new NotFoundException(`WBS ${wbsId} not found`);
    }

    return resolved.id;
  }

  private async resolveTaskForEffortLog(projectId: bigint, taskId: string | undefined, tx: Pick<ExtendedPrismaClient, 'task'> = this.db.client) {
    if (!taskId || !/^\d+$/.test(taskId.trim())) {
      throw new BadRequestException('유효한 태스크 식별자가 필요합니다.');
    }

    const resolved = await tx.task.findFirst({
      where: { id: BigInt(taskId), projectId, isActive: true },
      select: { id: true, projectId: true },
    });

    if (!resolved) {
      throw new NotFoundException(`Task ${taskId} not found`);
    }

    return resolved;
  }

  private async resolveEffortLogUserId(userId?: string | null) {
    if (userId === undefined || userId === null || userId.trim() === '') {
      return null;
    }

    if (!/^\d+$/.test(userId.trim())) {
      throw new BadRequestException('유효한 사용자 식별자가 필요합니다.');
    }

    const resolved = await this.db.client.user.findUnique({
      where: { id: BigInt(userId) },
      select: { id: true, isActive: true },
    });

    if (!resolved || !resolved.isActive) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    return resolved.id;
  }

  private normalizeEffortWorkDate(value: string) {
    const trimmedValue = value?.trim();
    if (!trimmedValue) {
      throw new BadRequestException('공수 작업일이 필요합니다.');
    }

    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedValue);
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch;
      const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
      if (date.toISOString().slice(0, 10) !== trimmedValue) throw new BadRequestException('존재하지 않는 작업일입니다.');
      return date;
    }

    const date = new Date(trimmedValue);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('공수 작업일 형식이 올바르지 않습니다.');
    }

    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private normalizeEffortHours(value: number, isOpeningBalance = false) {
    const hours = Math.round(Number(value) * 10) / 10;
    if (!Number.isFinite(hours) || hours <= 0 || (!isOpeningBalance && hours > 24)) {
      throw new BadRequestException('공수는 0보다 크고 24 이하의 숫자여야 합니다.');
    }

    return Math.round(hours * 10) / 10;
  }

  private normalizeEffortWorkTypeCode(value?: string | null) {
    const workTypeCode = value?.trim() || 'execution';
    if (workTypeCode.length > 50) {
      throw new BadRequestException('공수 유형 코드는 50자 이하여야 합니다.');
    }

    return workTypeCode;
  }

  private normalizeOptionalText(value?: string | null) {
    if (value === undefined || value === null) {
      return null;
    }

    const trimmedValue = value.trim();
    return trimmedValue.length > 0 ? trimmedValue : null;
  }

  private async lockEffortTasks(tx: Pick<ExtendedPrismaClient, '$queryRaw'>, projectId: bigint, ids: bigint[]) {
    for (const id of [...new Set(ids)].sort((a, b) => a < b ? -1 : 1)) {
      await tx.$queryRaw`SELECT task_id FROM pms.pr_task_m WHERE task_id = ${id} AND project_id = ${projectId} FOR UPDATE`;
    }
  }

  private async preserveManualEffort(tx: Pick<ExtendedPrismaClient, 'task' | 'taskEffortLog'>, projectId: bigint, taskId: bigint, confirmedHours?: number) {
    const task = await tx.task.findUnique({ where: { id: taskId } });
    if (!task?.isActive || task.projectId !== projectId) throw new NotFoundException('작업을 찾을 수 없습니다.');
    if (await tx.taskEffortLog.count({ where: { taskId, isActive: true } }) > 0) return;
    const manualHours = Number(task.actualHours ?? 0);
    if (manualHours <= 0) return;
    if (confirmedHours !== manualHours) throw new ConflictException(`기존 직접 입력 공수 ${manualHours}h를 확인해 주세요. 공수 기록에서 이전 입력 보존을 선택한 뒤 다시 저장하세요.`);
    await tx.taskEffortLog.create({ data: {
      projectId, taskId, userId: null, workDate: task.updatedAt, actualHours: manualHours,
      workTypeCode: 'opening_balance', summary: '이전 직접 입력 공수 (작업일별 배분 전)',
      memo: '일일 공수 전환 시 보존한 누적값입니다. 날짜는 이전 작업 수정일이며 특정 일자의 작업량이 아닙니다.',
      lastSource: TASK_EFFORT_LOG_SOURCE, lastActivity: 'manual_effort_preserved',
    } });
  }

  private async refreshTaskActualHours(taskId: bigint, tx: Pick<ExtendedPrismaClient, 'task' | 'taskEffortLog'>) {
    const aggregate = await tx.taskEffortLog.aggregate({
      where: { taskId, isActive: true },
      _sum: { actualHours: true },
    });
    const actualHours = aggregate._sum.actualHours === null
      ? null
      : Math.round(Number(aggregate._sum.actualHours) * 10) / 10;

    return tx.task.update({
      where: { id: taskId },
      data: {
        actualHours,
        lastSource: TASK_EFFORT_LOG_SOURCE,
        lastActivity: 'task_effort_log_aggregate',
      },
    });
  }
}
