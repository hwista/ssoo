import { Injectable, NotFoundException } from '@nestjs/common';
import { NavigationAdminService } from '../../common/navigation/navigation-admin.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import type { CreateMenuDto, UpdateMenuDto } from './dto/menu-admin.dto.js';

/** Legacy PMS URL adapter; common navigation is the sole mutation owner. */
@Injectable()
export class MenuAdminService {
  constructor(private readonly common: NavigationAdminService) {}
  async findAll(actor: TokenPayload) { return (await this.common.list('pms', actor)).filter(row => row.isActive); }
  async findOne(id: bigint, actor: TokenPayload) {
    const row = (await this.common.list('pms', actor)).find(item => item.id === id.toString());
    if (!row) throw new NotFoundException('메뉴를 찾을 수 없습니다.');
    return row;
  }
  create(dto: CreateMenuDto, actor: TokenPayload) { return this.common.save('pms', actor, null, { ...dto, reason: dto.description?.trim() || 'PMS 메뉴 등록' }); }
  async update(id: bigint, dto: UpdateMenuDto, actor: TokenPayload) {
    const current = await this.findOne(id, actor);
    return this.common.save('pms', actor, id.toString(), { ...dto, reason: dto.description?.trim() || 'PMS 메뉴 변경', expectedRevision: String(current.revision) });
  }
  async deactivate(id: bigint, actor: TokenPayload) {
    const current = await this.findOne(id, actor);
    return this.common.setActive('pms', actor, id.toString(), false, 'PMS 메뉴 비활성화', String(current.revision));
  }
}
