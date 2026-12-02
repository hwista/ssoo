import { PATH_METADATA } from '@nestjs/common/constants.js';
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsAccessService, type BmsDomainAccessCapabilityKey } from './access.service.js';
import { BMS_REQUIRED_DOMAIN_FEATURE_KEY } from './require-bms-domain-feature.decorator.js';

@Injectable()
export class BmsDomainFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessService: BmsAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<BmsDomainAccessCapabilityKey>(
      BMS_REQUIRED_DOMAIN_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!capability) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: TokenPayload }>();
    if (!request.user) return false;

    const controllerPath = this.reflector.get<string>(PATH_METADATA, context.getClass());
    if (controllerPath === 'bms/contracts' && request.params.id) {
      await this.accessService.assertContractCapability(request.user, capability, String(request.params.id));
    } else {
      await this.accessService.assertDomainCapability(request.user, capability);
    }
    return true;
  }
}
