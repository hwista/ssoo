import { SetMetadata } from '@nestjs/common';
import type { BmsCustomerCapabilityKey } from './access.service.js';

export interface BmsCustomerFeatureRequirement {
  capability: BmsCustomerCapabilityKey;
  customerIdParam?: string;
}

export const BMS_REQUIRED_CUSTOMER_FEATURE_KEY = 'bms-required-customer-feature';

export const RequireBmsCustomerFeature = (
  capability: BmsCustomerCapabilityKey,
  options?: { customerIdParam?: string },
) =>
  SetMetadata(BMS_REQUIRED_CUSTOMER_FEATURE_KEY, {
    capability,
    customerIdParam: options?.customerIdParam,
  } satisfies BmsCustomerFeatureRequirement);
