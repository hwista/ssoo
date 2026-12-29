import fs from 'fs';
import { BadRequestException, Controller, Get, Post, Body, NotFoundException, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiBearerAuth,
  ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/responses.js';
import { ApiError } from '../../../common/swagger/api-response.dto.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { AccessRequestService } from '../access/access-request.service.js';
import { AccessService } from '../access/access.service.js';
import { DocumentAclService } from '../access/document-acl.service.js';
import { DmsFeatureGuard } from '../access/dms-feature.guard.js';
import { RequireDmsFeature } from '../access/require-dms-feature.decorator.js';
import { contentService } from '../runtime/content.service.js';
import { isMarkdownFile } from '../runtime/file-utils.js';
import { gitService, type GitChangeEntry, type GitCommitAuthor } from '../runtime/git.service.js';

type GitActionBody = {
  action?:
    | 'status'
    | 'commit'
    | 'commitFiles'
    | 'discard'
    | 'discardAll'
    | 'history'
    | 'fileHistory'
    | 'restore'
    | 'diff'
    | 'init';
  message?: string;
  path?: string;
  files?: string[];
  commitHash?: string;
  maxCount?: number;
};

@ApiTags('dms')
@ApiBearerAuth()
@Controller('dms/git')
@UseGuards(DmsFeatureGuard)
@RequireDmsFeature('canUseGit')
export class GitController {
  constructor(
    private readonly documentAclService: DocumentAclService,
    private readonly accessRequestService: AccessRequestService,
    private readonly accessService: AccessService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'DMS Git 변경사항 조회' })
  @ApiOkResponse({ description: 'Git 상태 반환' })
  @ApiBadRequestResponse({ type: ApiError, description: '잘못된 요청' })
  @ApiInternalServerErrorResponse({ type: ApiError, description: '서버 오류' })
  async status(@CurrentUser() currentUser: TokenPayload) {
    await this.ensureInitialized();
    return success(await this.readableChanges(currentUser));
  }

  @Post()
  @ApiOperation({ summary: 'DMS Git 액션 실행' })
  @ApiOkResponse({ description: 'Git 액션 결과 반환' })
  @ApiBadRequestResponse({ type: ApiError, description: '잘못된 요청' })
  @ApiInternalServerErrorResponse({ type: ApiError, description: '서버 오류' })
  async action(
    @Body() body: GitActionBody,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    const action = body.action ?? 'status';

    if (action === 'init') {
      const initResult = await gitService.initialize();
      if (!initResult.success) {
        throw new BadRequestException(initResult.error);
      }
      return success(initResult.data);
    }

    await this.ensureInitialized();
    await this.accessRequestService.ensureRepoControlPlaneSynced();

    switch (action) {
      case 'status':
        return success(await this.readableChanges(currentUser));
      case 'commit':
        if (!body.message) throw new BadRequestException('Missing commit message');
        await this.assertCanWriteAllChanges(currentUser);
        return this.wrap(await gitService.commitAll(body.message, this.commitAuthor(currentUser)));
      case 'commitFiles':
        if (!body.files?.length) throw new BadRequestException('Missing files');
        if (!body.message) throw new BadRequestException('Missing commit message');
        return this.wrap(await gitService.commitFiles(
          this.resolveGitPaths(body.files, currentUser, 'write'),
          body.message,
          this.commitAuthor(currentUser),
        ));
      case 'discard':
        if (!body.path) throw new BadRequestException('Missing file path');
        return this.wrap(await gitService.discardFile(
          this.resolveGitPath(body.path, currentUser, 'write'),
        ));
      case 'discardAll':
        await this.assertCanWriteAllChanges(currentUser);
        return this.wrap(await gitService.discardAll());
      case 'history':
        // 저장소 전체 이력은 문서별 권한으로 거를 수 없어(커밋 메시지·작성자) 설정 관리자만 본다.
        await this.accessService.assertFeatures(currentUser, ['canManageSettings']);
        return this.wrap(await gitService.getHistory(body.maxCount));
      case 'fileHistory':
        if (!body.path) throw new BadRequestException('Missing file path');
        return this.wrap(await gitService.getFileHistory(
          this.resolveGitPath(body.path, currentUser, 'read'),
          body.maxCount,
        ));
      case 'restore':
        if (!body.path) throw new BadRequestException('Missing file path');
        if (!body.commitHash) throw new BadRequestException('Missing commit hash');
        return this.wrap(await gitService.restoreFile(
          this.resolveGitPath(body.path, currentUser, 'write'),
          body.commitHash,
        ));
      case 'diff':
        if (!body.path) throw new BadRequestException('Missing file path');
        return this.wrap(await gitService.getFileDiff(
          this.resolveGitPath(body.path, currentUser, 'read'),
        ));
      default:
        throw new BadRequestException(`Invalid action: ${action}`);
    }
  }

  private async ensureInitialized() {
    if (gitService.isAvailable) {
      return;
    }

    const result = await gitService.initialize();
    if (!result.success) {
      throw new BadRequestException(result.error);
    }
  }

  private wrap<T>(result: { success: true; data: T } | { success: false; error: string }) {
    if (!result.success) {
      throw new BadRequestException(result.error);
    }

    return success(result.data);
  }

  /**
   * 변경 목록은 읽을 수 있는 문서만 돌려준다. 이름 변경은 이전·새 경로를 모두 읽을 수 있어야 보인다.
   * 삭제된 파일은 메타데이터가 없어도 읽기 규칙(document-acl)이 그대로 판정한다.
   */
  private async readableChanges(currentUser: TokenPayload): Promise<GitChangeEntry[]> {
    const result = await gitService.getChanges();
    if (!result.success) {
      throw new BadRequestException(result.error);
    }
    const cache = new Map<string, boolean>();
    const canRead = (relativePath: string): boolean => {
      const { targetPath, valid } = contentService.resolveContentPath(relativePath);
      return valid && this.documentAclService.isReadableAbsolutePath(currentUser, targetPath, cache);
    };
    return result.data.filter((change) => canRead(change.path) && (!change.oldPath || canRead(change.oldPath)));
  }

  /** 커밋 작성자는 요청 본문이 아니라 로그인 사용자로 정한다. */
  private commitAuthor(currentUser: TokenPayload): GitCommitAuthor {
    const loginId = currentUser.loginId;
    return {
      name: currentUser.userName?.trim() || loginId,
      email: `${loginId}@dms`,
      loginId,
      userId: currentUser.userId,
    };
  }

  /**
   * 일괄 커밋·폐기 전에 변경된 모든 문서(삭제·이름변경 포함)에 쓰기 권한이 있는지 확인한다.
   * 하나라도 없으면 전체를 거부한다. 삭제된 파일도 검사해야 하므로 존재 여부는 보지 않는다.
   */
  private async assertCanWriteAllChanges(currentUser: TokenPayload): Promise<void> {
    const changes = await gitService.getChanges();
    if (!changes.success) {
      throw new BadRequestException(changes.error);
    }
    const changedPaths = changes.data.flatMap((change) => [change.path, change.oldPath])
      .filter((item): item is string => Boolean(item) && isMarkdownFile(item as string));
    for (const changedPath of new Set(changedPaths)) {
      const { targetPath, valid } = contentService.resolveContentPath(changedPath);
      if (!valid) {
        throw new BadRequestException('Invalid file path');
      }
      this.documentAclService.assertCanWriteAbsolutePath(currentUser, targetPath);
    }
  }

  private resolveGitPaths(
    filePaths: string[],
    currentUser: TokenPayload,
    access: 'read' | 'write',
  ): string[] {
    return Array.from(new Set(
      filePaths.map((filePath) => this.resolveGitPath(filePath, currentUser, access)),
    ));
  }

  private resolveGitPath(
    filePath: string,
    currentUser: TokenPayload,
    access: 'read' | 'write',
  ): string {
    const trimmedPath = filePath.trim();
    const { targetPath, valid, safeRelPath } = contentService.resolveContentPath(trimmedPath);
    if (!valid || safeRelPath.trim().length === 0) {
      throw new BadRequestException('Invalid file path');
    }
    if (!isMarkdownFile(safeRelPath)) {
      throw new BadRequestException('Git path must reference a markdown document');
    }

    if (!fs.existsSync(targetPath)) {
      throw new NotFoundException('Git path not found');
    }

    if (access === 'write') {
      this.documentAclService.assertCanWriteAbsolutePath(currentUser, targetPath);
    } else {
      this.documentAclService.assertCanReadAbsolutePath(currentUser, targetPath);
    }

    return safeRelPath;
  }
}
