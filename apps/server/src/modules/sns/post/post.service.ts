import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@ssoo/database';
import type { AiIndexJobType, AiIndexJsonObject } from '@ssoo/types/common';
import { DatabaseService } from '../../../database/database.service.js';
import type { CreatePostDto, UpdatePostDto, FindPostsDto } from './dto/post.dto.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { AccessService } from '../access/access.service.js';
import { AiIndexingService } from '../../common/ai-index/ai-indexing.service.js';
import { CommonNotificationService } from '../../common/notification/notification.service.js';

export type PostTransaction = Parameters<Parameters<DatabaseService['client']['$transaction']>[0]>[0];

interface PostAiIndexQueueResult {
  status: 'queued' | 'failed';
  errorMessage?: string;
}

@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly accessService: AccessService,
    private readonly notificationService: CommonNotificationService,
    private readonly aiIndexingService: AiIndexingService,
  ) {}

  async findAll(params: FindPostsDto, user: TokenPayload) {
    const pageValue = Number(params.page);
    const pageSizeValue = Number(params.pageSize);
    const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isFinite(pageSizeValue) && pageSizeValue > 0 ? pageSizeValue : 20;
    const skip = (page - 1) * pageSize;

    const visibilityWhere = await this.accessService.buildVisiblePostWhere(user);
    const filterWhere: Prisma.SnsPostWhereInput = {
      ...(params.boardId && { boardId: BigInt(params.boardId) }),
      ...(params.authorUserId && { authorUserId: BigInt(params.authorUserId) }),
      ...(params.search && {
        OR: [
          { title: { contains: params.search, mode: 'insensitive' as const } },
          { content: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };
    const where: Prisma.SnsPostWhereInput = {
      AND: [visibilityWhere, filterWhere],
    };

    const [data, total] = await Promise.all([
      this.db.client.snsPost.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: {
          postTags: { include: { tag: true } },
          attachments: { select: { id: true, fileName: true, mimeType: true, fileSize: true }, orderBy: { sortOrder: 'asc' } },
          _count: { select: { comments: true, reactions: true } },
        },
      }),
      this.db.client.snsPost.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async findOne(id: bigint, user: TokenPayload) {
    const visibilityWhere = await this.accessService.buildVisiblePostWhere(user);
    const post = await this.db.client.snsPost.findFirst({
      where: {
        AND: [{ id }, visibilityWhere],
      },
      include: {
        postTags: { include: { tag: true } },
        _count: { select: { comments: true, reactions: true, bookmarks: true } },
      },
    });
    if (!post) {
      throw new NotFoundException(`Post ${id} not found`);
    }

    // Increment view count
    await this.db.client.snsPost.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });

    return post;
  }

  async create(dto: CreatePostDto, user: TokenPayload) {
    const authorUserId = BigInt(user.userId);
    const visibility = await this.accessService.resolvePostVisibility(user, dto.visibilityScopeCode, dto.targetOrgId);

    const result = await this.db.client.$transaction((tx) => this.createInTransaction(tx, dto, authorUserId, visibility));
    if (result) await this.afterCreate(result.id, authorUserId);
    return result;
  }

  async createInTransaction(
    tx: PostTransaction,
    dto: CreatePostDto,
    authorUserId: bigint,
    visibility: { visibilityScopeCode: string; targetOrgId: bigint | null },
  ) {
    if (dto.boardId && !await tx.snsBoard.findFirst({ where: { id: BigInt(dto.boardId), isActive: true }, select: { id: true } })) {
      throw new NotFoundException('게시판을 볼 수 없습니다.');
    }
    const post = await tx.snsPost.create({
      data: {
        authorUserId,
        title: dto.title ?? null,
        content: dto.content,
        contentType: dto.contentType ?? 'text',
        boardId: dto.boardId ? BigInt(dto.boardId) : null,
        categoryId: dto.categoryId ? BigInt(dto.categoryId) : null,
        visibilityScopeCode: visibility.visibilityScopeCode,
        targetOrgId: visibility.targetOrgId,
      },
    });

    if (dto.tagNames && dto.tagNames.length > 0) {
      for (const tagName of dto.tagNames) {
        const tag = await tx.snsTag.upsert({
          where: { tagName },
          create: { tagName },
          update: { usageCount: { increment: 1 } },
        });
        await tx.snsPostTag.create({
          data: { postId: post.id, tagId: tag.id },
        });
      }
    }

    return tx.snsPost.findUnique({
      where: { id: post.id },
      include: {
        postTags: { include: { tag: true } },
      },
    });
  }

  async afterCreate(postId: bigint, authorUserId: bigint) {
    this.publishFeedChanged(authorUserId, postId, authorUserId);
    await this.queuePostAiIndexJob(postId, 'upsert', 'post_created', authorUserId);
  }

  async update(id: bigint, dto: UpdatePostDto, user: TokenPayload) {
    const existing = await this.db.client.snsPost.findUnique({ where: { id } });
    if (!existing || !existing.isActive) {
      throw new NotFoundException(`Post ${id} not found`);
    }

    if (existing.authorUserId !== BigInt(user.userId) && !await this.accessService.hasSystemOverride(user)) {
      await this.accessService.assertWritablePost(user, id);
      if (dto.visibilityScopeCode !== undefined || dto.targetOrgId !== undefined || dto.boardId !== undefined || dto.categoryId !== undefined) {
        throw new ForbiddenException('게시물 소유자만 공개 범위와 게시판을 변경할 수 있습니다.');
      }
    }

    const visibility =
      dto.visibilityScopeCode !== undefined || dto.targetOrgId !== undefined
        ? await this.accessService.resolvePostVisibility(user, dto.visibilityScopeCode ?? existing.visibilityScopeCode, dto.targetOrgId ?? existing.targetOrgId?.toString())
        : null;

    const result = await this.db.client.$transaction(async (tx) => {
      const post = await tx.snsPost.update({
        where: { id },
        data: {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.content !== undefined && { content: dto.content }),
          ...(dto.contentType !== undefined && { contentType: dto.contentType }),
          ...(dto.boardId !== undefined && { boardId: dto.boardId ? BigInt(dto.boardId) : null }),
          ...(dto.categoryId !== undefined && { categoryId: dto.categoryId ? BigInt(dto.categoryId) : null }),
          ...(visibility && {
            visibilityScopeCode: visibility.visibilityScopeCode,
            targetOrgId: visibility.targetOrgId,
          }),
        },
      });

      if (dto.tagNames !== undefined) {
        await tx.snsPostTag.deleteMany({ where: { postId: id } });
        for (const tagName of dto.tagNames) {
          const tag = await tx.snsTag.upsert({
            where: { tagName },
            create: { tagName },
            update: { usageCount: { increment: 1 } },
          });
          await tx.snsPostTag.create({
            data: { postId: id, tagId: tag.id },
          });
        }
      }

      return tx.snsPost.findUnique({
        where: { id: post.id },
        include: {
          postTags: { include: { tag: true } },
        },
      });
    });
    if (result) {
      const actorUserId = BigInt(user.userId);
      this.publishFeedChanged(actorUserId, result.id, result.authorUserId);
      await this.queuePostAiIndexJob(result.id, 'upsert', 'post_updated', actorUserId);
    }
    return result;
  }

  async softDelete(id: bigint, user: TokenPayload) {
    const existing = await this.db.client.snsPost.findUnique({ where: { id } });
    if (!existing || !existing.isActive) {
      throw new NotFoundException(`Post ${id} not found`);
    }

    await this.accessService.assertSameUserOrOverride(
      user,
      existing.authorUserId,
      '본인이 작성한 게시물만 삭제할 수 있습니다.',
    );

    const deletedPost = await this.db.client.snsPost.update({
      where: { id },
      data: { isActive: false },
    });
    const actorUserId = BigInt(user.userId);
    this.publishFeedChanged(actorUserId, id, existing.authorUserId, true);
    await this.queuePostAiIndexJob(id, 'delete', 'post_deleted', actorUserId);
    return deletedPost;
  }

  private publishFeedChanged(actorUserId: bigint, postId: bigint, authorUserId: bigint, deleted = false): void {
    this.notificationService.publishDomainEvent('sns', 'sns.feed.changed', {
      postId: postId.toString(),
      ...(deleted ? { deleted: true } : {
        actorUserId: actorUserId.toString(),
        userId: authorUserId.toString(),
      }),
    });
  }

  private async queuePostAiIndexJob(
    postId: bigint,
    jobType: AiIndexJobType,
    reasonCode: string,
    actorUserId: bigint,
  ): Promise<PostAiIndexQueueResult> {
    try {
      const payload = {
        source: 'sns.post',
        reasonCode,
        actorUserId: actorUserId.toString(),
      } satisfies AiIndexJsonObject;

      await this.aiIndexingService.queueJob({
        sourceApp: 'sns',
        entityType: 'post',
        entityId: postId.toString(),
        jobType,
        priority: this.resolvePostAiIndexJobPriority(jobType),
        payload,
      });
      return { status: 'queued' };
    } catch (error) {
      const errorMessage = this.getAiIndexErrorMessage(error);
      this.logger.warn(
        `SNS post AI index job queue failed (${postId.toString()}, ${reasonCode}): ${errorMessage}`,
      );
      return {
        status: 'failed',
        errorMessage,
      };
    }
  }

  private resolvePostAiIndexJobPriority(jobType: AiIndexJobType): number {
    if (jobType === 'delete') {
      return 10;
    }

    if (jobType === 'backfill') {
      return 30;
    }

    return 20;
  }

  private getAiIndexErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
