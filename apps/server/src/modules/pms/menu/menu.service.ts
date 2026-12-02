import { Injectable } from '@nestjs/common';
import { NavigationService } from '../../common/navigation/navigation.service.js';

/** Compatibility entry point. Common navigation owns reads and favorite writes. */
@Injectable()
export class MenuService {
  constructor(private readonly navigation: NavigationService) {}
  private actor(userId: bigint) { return { userId: userId.toString(), loginId: userId.toString() }; }
  getMenuTreeByUserId(userId: bigint) { return this.navigation.snapshot('pms', this.actor(userId)); }
  async getFavoritesByUserId(userId: bigint) { return (await this.getMenuTreeByUserId(userId)).favorites; }
  addFavorite(userId: bigint, menuId: bigint) { return this.navigation.addFavorite('pms', this.actor(userId), menuId); }
  removeFavorite(userId: bigint, menuId: bigint) { return this.navigation.removeFavorite('pms', this.actor(userId), menuId); }
}
