import { SetMetadata } from '@nestjs/common';
import type { BmsOpportunityCapabilityKey } from './access.service.js';

export interface BmsOpportunityFeatureRequirement {
  capability: BmsOpportunityCapabilityKey;
  opportunityIdParam?: string;
}

export const BMS_REQUIRED_OPPORTUNITY_FEATURE_KEY = 'bms-required-opportunity-feature';

export const RequireBmsOpportunityFeature = (
  capability: BmsOpportunityCapabilityKey,
  options?: { opportunityIdParam?: string },
) =>
  SetMetadata(BMS_REQUIRED_OPPORTUNITY_FEATURE_KEY, {
    capability,
    opportunityIdParam: options?.opportunityIdParam,
  } satisfies BmsOpportunityFeatureRequirement);
