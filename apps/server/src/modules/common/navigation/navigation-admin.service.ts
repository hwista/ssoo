import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service.js';
import { serializeBigInt } from '../../../common/utils/bigint.util.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { ApplicationAccessService } from '../access/application-access.service.js';
import { participationId } from '../onboarding/participation-write.service.js';
import type { CreateNavigationDto, UpdateNavigationDto } from './navigation.dto.js';

/** All entry points edit the same app-scoped tree under one application lock. */
@Injectable()
export class NavigationAdminService {
  constructor(private readonly db: DatabaseService, private readonly access: ApplicationAccessService) {}

  async list(applicationCode: string, actor: TokenPayload) {
    const application = await this.access.authorize(applicationCode, actor);
    const rows = await this.db.menu.findMany({ where: { applicationCode: application }, include: { parentMenu: { select: { menuName: true } } }, orderBy: [{ menuLevel: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }] });
    return rows.map(row => ({ ...serializeBigInt(row) as Record<string, unknown>, id: row.id.toString(), isActive: row.isActive, parentMenuName: row.parentMenu?.menuName ?? null, parentMenu: undefined, revision: menuRevision(row) }));
  }

  async save(applicationCode: string, actor: TokenPayload, id: string | null, dto: CreateNavigationDto | UpdateNavigationDto) {
    const application = await this.access.authorize(applicationCode, actor);
    const menuId = id ? participationId(id) : null;
    if (!dto.reason?.trim()) throw new BadRequestException('메뉴 변경 사유를 입력해 주세요.');
    if (dto.menuName !== undefined && !dto.menuName.trim()) throw new BadRequestException('메뉴 이름을 입력해 주세요.');
    try {
      return await this.db.client.$transaction(async tx => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`navigation.tree.${application}`}))`;
        const rows = await tx.menu.findMany({ where: { applicationCode: application } });
        const existing = menuId ? rows.find(row => row.id === menuId) : null;
        if (menuId && !existing) throw new NotFoundException('이 앱의 메뉴를 찾을 수 없습니다.');
        if (existing && dto.expectedRevision !== menuRevision(existing)) throw new ConflictException('메뉴가 변경됐습니다. 최신 내용을 조회하고 다시 저장해 주세요.');
        const parentId = dto.parentMenuId !== undefined ? dto.parentMenuId ? participationId(dto.parentMenuId) : null : existing?.parentMenuId ?? null;
        const parent = parentId ? rows.find(row => row.id === parentId && row.isActive) : null;
        if (parentId && !parent) throw new BadRequestException('같은 앱의 활성 상위 메뉴를 선택해 주세요.');
        if (parent && parent.menuType !== 'group') throw new BadRequestException('분류 메뉴 아래에만 메뉴를 배치할 수 있습니다.');
        if (menuId && parentId === menuId) throw new BadRequestException('자기 자신을 상위 메뉴로 지정할 수 없습니다.');
        const byId = new Map(rows.map(row => [row.id, row]));
        const seen = new Set<bigint>();
        let current = parent;
        while (current) {
          if (seen.has(current.id) || current.id === menuId) throw new BadRequestException('하위 메뉴를 상위로 지정할 수 없습니다.');
          seen.add(current.id); current = current.parentMenuId ? byId.get(current.parentMenuId) ?? null : null;
        }
        const level = parent ? parent.menuLevel + 1 : 1;
        const descendants = collectMenuDescendants(rows, menuId);
        const difference = level - (existing?.menuLevel ?? level);
        if (level > 3 || descendants.some(row => row.menuLevel + difference > 3)) throw new BadRequestException('메뉴 분류는 3단계까지 구성할 수 있습니다.');
        const menuType = dto.menuType ?? existing?.menuType ?? 'menu';
        if (menuType !== 'group' && descendants.length) throw new BadRequestException('하위 메뉴가 있는 분류는 프로그램 메뉴로 바꿀 수 없습니다.');
        const openType = dto.openType ?? existing?.openType ?? 'tab';
        const menuPath = dto.menuPath === undefined ? existing?.menuPath ?? null : dto.menuPath || null;
        validateNavigationPath(menuPath, openType);
        if ([existing, ...descendants].some(row => row?.requiredPermissionCode === 'system.override') && !await this.access.isPlatformAdministrator(actor)) throw new BadRequestException('플랫폼 관리 전용 메뉴를 포함하는 분류 변경은 플랫폼 관리자에게 요청해 주세요.');
        const requiredPermission = dto.requiredPermissionCode !== undefined ? dto.requiredPermissionCode || null : existing?.requiredPermissionCode ?? null;
        if (requiredPermission && !['system.override', 'common.requests.review', 'common.access.manage'].includes(requiredPermission)) {
          if (!await tx.permission.count({ where: { permissionCode: requiredPermission, domainCode: application, isActive: true } })) throw new BadRequestException('해당 앱의 활성 권한을 선택해 주세요.');
        }
        if ((requiredPermission === 'system.override' || existing?.requiredPermissionCode === 'system.override') && !await this.access.isPlatformAdministrator(actor)) {
          throw new BadRequestException('플랫폼 관리 전용 메뉴의 변경은 플랫폼 관리자에게 요청해 주세요.');
        }
        const audit = { updatedBy: BigInt(actor.userId), memo: dto.reason.trim(), lastSource: 'platform-navigation', lastActivity: existing ? 'menu.update' : 'menu.create' };
        const data = { menuName: dto.menuName ?? existing?.menuName ?? '', menuNameEn: dto.menuNameEn === undefined ? existing?.menuNameEn ?? null : dto.menuNameEn,
          menuType, openType, menuPath: menuType === 'group' ? null : menuPath,
          icon: dto.icon ?? existing?.icon ?? null, sortOrder: dto.sortOrder ?? existing?.sortOrder ?? 0,
          parentMenuId: parentId, menuLevel: level, isVisible: dto.isVisible ?? existing?.isVisible ?? true,
          isEnabled: dto.isEnabled ?? existing?.isEnabled ?? true, isAdminMenu: parent?.isAdminMenu ?? dto.isAdminMenu ?? existing?.isAdminMenu ?? false,
          description: dto.description === undefined ? existing?.description ?? null : dto.description,
          searchKeywords: dto.searchKeywords === undefined ? existing?.searchKeywords ?? null : dto.searchKeywords,
          defaultAccessType: dto.defaultAccessType ?? existing?.defaultAccessType ?? 'none', requiredPermissionCode: requiredPermission, ...audit };
        let result;
        if (existing) result = await tx.menu.update({ where: { id: existing.id }, data });
        else {
          const code = ('menuCode' in dto ? dto.menuCode : '') ?? '';
          if (!/^[a-z][a-z0-9._-]{0,100}$/.test(code)) throw new BadRequestException('메뉴 코드를 확인해 주세요.');
          result = await tx.menu.create({ data: { ...data, applicationCode: application, menuCode: `${application}.${code}`, createdBy: BigInt(actor.userId) } });
        }
        for (const child of descendants) await tx.menu.update({ where: { id: child.id }, data: { menuLevel: child.menuLevel + difference, isAdminMenu: data.isAdminMenu, ...audit } });
        return { ...serializeBigInt(result) as Record<string, unknown>, revision: menuRevision(result) };
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') throw new ConflictException('같은 코드의 메뉴가 있습니다.');
      throw error;
    }
  }

  async setActive(applicationCode: string, actor: TokenPayload, id: string, active: boolean, reason: string, expectedRevision: string) {
    const application = await this.access.authorize(applicationCode, actor);
    if (!reason.trim()) throw new BadRequestException('변경 사유를 입력해 주세요.');
    const menuId = participationId(id);
    return this.db.client.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`navigation.tree.${application}`}))`;
      const rows = await tx.menu.findMany({ where: { applicationCode: application } });
      const target = rows.find(row => row.id === menuId);
      if (!target) throw new NotFoundException('이 앱의 메뉴를 찾을 수 없습니다.');
      if (menuRevision(target) !== expectedRevision) throw new ConflictException('메뉴가 변경됐습니다. 최신 내용을 확인해 주세요.');
      if (active && target.parentMenuId && !rows.find(row => row.id === target.parentMenuId)?.isActive) throw new BadRequestException('상위 분류를 먼저 복구해 주세요.');
      const ids = active ? [menuId] : [menuId, ...collectMenuDescendants(rows, menuId).map(row => row.id)];
      if (rows.some(row => ids.includes(row.id) && row.requiredPermissionCode === 'system.override') && !await this.access.isPlatformAdministrator(actor)) throw new BadRequestException('플랫폼 관리 전용 메뉴의 상태 변경은 플랫폼 관리자에게 요청해 주세요.');
      await tx.menu.updateMany({ where: { id: { in: ids }, applicationCode: application }, data: { isActive: active, updatedBy: BigInt(actor.userId), memo: reason.trim(), lastSource: 'platform-navigation', lastActivity: active ? 'menu.restore' : 'menu.deactivate' } });
      return { changed: ids.length };
    });
  }
}

export function collectMenuDescendants<T extends { id: bigint; parentMenuId: bigint | null }>(rows: T[], id: bigint | null): T[] {
  if (!id) return [];
  const visited = new Set<bigint>([id]);
  const result: T[] = [];
  const pending = [id];
  while (pending.length) {
    const parent = pending.pop();
    for (const row of rows.filter(item => item.parentMenuId === parent)) {
      if (visited.has(row.id)) throw new BadRequestException('기존 메뉴 계층에 순환이 있습니다.');
      visited.add(row.id); result.push(row); pending.push(row.id);
    }
  }
  return result;
}

function menuRevision(row: Record<string, unknown>): string {
  const keys = ['id','menuCode','menuName','menuNameEn','searchKeywords','menuType','parentMenuId','menuPath','openType','icon','sortOrder','menuLevel','isVisible','isEnabled','isAdminMenu','isActive','description','defaultAccessType','requiredPermissionCode','updatedAt'];
  return createHash('sha256').update(JSON.stringify(keys.map(key => row[key]), (_key,value:unknown) => typeof value === 'bigint' ? value.toString() : value)).digest('hex');
}

export function validateNavigationPath(path: string | null, openType: string): void {
  if (!path) return;
  if (/[\\\r\n]/.test(path)) throw new BadRequestException('메뉴 경로를 확인해 주세요.');
  if (openType === 'external') {
    try { const url = new URL(path); if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return; } catch { /* Report the same validation below. */ }
    throw new BadRequestException('외부 메뉴는 http 또는 https 주소를 입력해 주세요.');
  }
  if (!path.startsWith('/') || path.startsWith('//')) throw new BadRequestException('앱 내부의 절대 경로를 입력해 주세요.');
}
