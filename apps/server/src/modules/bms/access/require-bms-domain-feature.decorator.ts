import { SetMetadata } from '@nestjs/common';
import type { BmsDomainAccessCapabilityKey } from './access.service.js';

export const BMS_REQUIRED_DOMAIN_FEATURE_KEY = 'bms-required-domain-feature';

export const RequireBmsDomainFeature = (capability: BmsDomainAccessCapabilityKey) =>
  SetMetadata(BMS_REQUIRED_DOMAIN_FEATURE_KEY, capability);
