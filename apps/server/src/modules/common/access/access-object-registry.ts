import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { SsooAppKey } from '@ssoo/types/common';

export interface AccessObjectDescriptor {
  application: SsooAppKey;
  type: string;
  label: string;
  /** Resolves authoritative existence/ownership; no user-supplied organization is trusted. */
  resolve: (id: string) => Promise<{ id: string; label: string; organizationId: string | null; inspectionObjectId?: string } | null>;
  search: (query: string) => Promise<{ id: string; label: string }[]>;
}

@Injectable()
export class AccessObjectRegistry {
  private readonly providers = new Map<string, AccessObjectDescriptor>();

  register(provider: AccessObjectDescriptor) {
    if (this.providers.has(provider.type)) throw new Error(`Duplicate access object provider: ${provider.type}`);
    this.providers.set(provider.type, provider);
  }

  types(application: SsooAppKey) {
    return [...this.providers.values()].filter(provider => provider.application === application)
      .map(({ type, label }) => ({ type, label }));
  }

  async resolve(application: SsooAppKey, type: string, id: string) {
    const provider = this.providers.get(type);
    if (!provider || provider.application !== application) throw new BadRequestException('이 앱에 등록된 권한 대상 유형을 선택해 주세요.');
    const object = await provider.resolve(id);
    if (!object) throw new NotFoundException('권한을 적용할 업무 대상을 찾을 수 없습니다.');
    return object;
  }

  async search(application: SsooAppKey, type: string, query: string) {
    const provider = this.providers.get(type);
    if (!provider || provider.application !== application) throw new BadRequestException('등록된 권한 대상 유형을 선택해 주세요.');
    return provider.search(query.slice(0, 100));
  }
}
