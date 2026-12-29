import { jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import type { DmsFeatureKey } from '../../src/modules/dms/access/access.service.js';
import type { TokenPayload } from '../../src/modules/common/auth/interfaces/auth.interface.js';
import { GitController } from '../../src/modules/dms/git/git.controller.js';
import { configService } from '../../src/modules/dms/runtime/dms-config.service.js';
import { gitService } from '../../src/modules/dms/runtime/git.service.js';

// DMS 보안 #4(4차 진단): 일괄 커밋·폐기는 변경된 모든 문서에 쓰기 권한이 있어야 하고,
// 커밋 작성자는 요청 본문이 아니라 로그인 사용자다.
const ROOT = '/tmp/dms-git-acl-test-root';

const user = {
  userId: 'u-1',
  loginId: 'alice',
  userName: 'Alice',
  sessionId: 's-1',
  type: 'access',
} as TokenPayload;

describe('GitController bulk actions ACL', () => {
  let writable: Set<string>;
  let readable: Set<string>;
  let canManageSettings: boolean;
  let getHistory: jest.SpiedFunction<typeof gitService.getHistory>;
  let controller: GitController;
  let commitAll: jest.SpiedFunction<typeof gitService.commitAll>;
  let commitFiles: jest.SpiedFunction<typeof gitService.commitFiles>;
  let discardAll: jest.SpiedFunction<typeof gitService.discardAll>;

  beforeEach(() => {
    writable = new Set();
    readable = new Set(['team/a.md', 'team/new.md', 'private/old.md', 'team/gone.md']);
    canManageSettings = false;
    getHistory = jest.spyOn(gitService, 'getHistory').mockResolvedValue({ success: true, data: [] });
    jest.spyOn(configService, 'getDocDir').mockReturnValue(ROOT);
    jest.spyOn(gitService, 'isAvailable', 'get').mockReturnValue(true);
    jest.spyOn(gitService, 'getChanges').mockResolvedValue({
      success: true,
      data: [
        { path: 'team/a.md', status: 'modified' },
        { path: 'team/new.md', status: 'renamed', oldPath: 'private/old.md' },
        { path: 'team/gone.md', status: 'deleted' },
      ],
    });
    commitAll = jest.spyOn(gitService, 'commitAll').mockResolvedValue({ success: true, data: { hash: 'abc' } });
    commitFiles = jest.spyOn(gitService, 'commitFiles').mockResolvedValue({ success: true, data: { hash: 'def' } });
    discardAll = jest.spyOn(gitService, 'discardAll').mockResolvedValue({ success: true, data: { message: 'ok' } });

    const acl = {
      assertCanWriteAbsolutePath: (_user: TokenPayload, absolutePath: string) => {
        if (!writable.has(absolutePath.slice(ROOT.length + 1))) throw new ForbiddenException('no write');
      },
      assertCanReadAbsolutePath: () => undefined,
      isReadableAbsolutePath: (_user: TokenPayload, absolutePath: string) => readable.has(absolutePath.slice(ROOT.length + 1)),
    } as unknown as ConstructorParameters<typeof GitController>[0];
    const accessRequest = {
      ensureRepoControlPlaneSynced: async () => undefined,
    } as unknown as ConstructorParameters<typeof GitController>[1];
    const access = {
      assertFeatures: async (_user: TokenPayload, features: DmsFeatureKey[]) => {
        if (features.includes('canManageSettings') && !canManageSettings) throw new ForbiddenException('no settings');
        return undefined;
      },
    } as unknown as ConstructorParameters<typeof GitController>[2];
    controller = new GitController(acl, accessRequest, access);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects commit when any changed document (including rename source and deleted file) is not writable', async () => {
    writable = new Set(['team/a.md', 'team/new.md', 'team/gone.md']);
    await expect(controller.action({ action: 'commit', message: 'm' }, user)).rejects.toBeInstanceOf(ForbiddenException);
    expect(commitAll).not.toHaveBeenCalled();
  });

  it('rejects discardAll when any changed document is not writable', async () => {
    writable = new Set(['team/a.md']);
    await expect(controller.action({ action: 'discardAll' }, user)).rejects.toBeInstanceOf(ForbiddenException);
    expect(discardAll).not.toHaveBeenCalled();
  });

  it('commits with the logged-in user as author when every change is writable', async () => {
    writable = new Set(['team/a.md', 'team/new.md', 'private/old.md', 'team/gone.md']);
    const forged = { action: 'commit', message: 'm', author: 'mallory' } as Parameters<GitController['action']>[0];
    await controller.action(forged, user);
    expect(commitAll).toHaveBeenCalledWith('m', { name: 'Alice', email: 'alice@dms', loginId: 'alice', userId: 'u-1' });
  });

  it('discards all when every change is writable', async () => {
    writable = new Set(['team/a.md', 'team/new.md', 'private/old.md', 'team/gone.md']);
    await controller.action({ action: 'discardAll' }, user);
    expect(discardAll).toHaveBeenCalledTimes(1);
  });

  it('uses the logged-in user as author for commitFiles as well', async () => {
    jest.spyOn(gitService, 'getChanges').mockResolvedValue({ success: true, data: [] });
    const fs = await import('fs');
    jest.spyOn(fs.default, 'existsSync').mockReturnValue(true);
    writable = new Set(['team/a.md']);
    const forged = { action: 'commitFiles', message: 'm', files: ['team/a.md'], author: 'mallory' } as Parameters<GitController['action']>[0];
    await controller.action(forged, user);
    expect(commitFiles).toHaveBeenCalledWith(['team/a.md'], 'm', { name: 'Alice', email: 'alice@dms', loginId: 'alice', userId: 'u-1' });
  });

  it('lists only changes whose paths (including rename source) are readable', async () => {
    readable = new Set(['team/a.md', 'team/new.md', 'team/gone.md']);
    const viaGet = await controller.status(user);
    const viaPost = await controller.action({ action: 'status' }, user);
    const expected = [
      { path: 'team/a.md', status: 'modified' },
      { path: 'team/gone.md', status: 'deleted' },
    ];
    expect(viaGet.data).toEqual(expected);
    expect(viaPost.data).toEqual(expected);
  });

  it('allows repository-wide history only for settings managers', async () => {
    await expect(controller.action({ action: 'history' }, user)).rejects.toBeInstanceOf(ForbiddenException);
    expect(getHistory).not.toHaveBeenCalled();
    canManageSettings = true;
    await controller.action({ action: 'history', maxCount: 5 }, user);
    expect(getHistory).toHaveBeenCalledWith(5);
  });
});
