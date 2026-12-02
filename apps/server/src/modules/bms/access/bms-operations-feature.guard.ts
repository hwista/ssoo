import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsAccessService, type BmsOperationsCapabilityKey } from './access.service.js';
import { BMS_REQUIRED_OPERATIONS_FEATURE_KEY } from './require-bms-operations-feature.decorator.js';

@Injectable()
export class BmsOperationsFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessService: BmsAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<BmsOperationsCapabilityKey>(
      BMS_REQUIRED_OPERATIONS_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!capability) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: TokenPayload }>();
    if (!request.user) {
      return false;
    }
    await this.accessService.assertOperationsCapability(request.user, capability);
    return true;
  }
}
