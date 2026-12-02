import { SetMetadata } from '@nestjs/common';
import type { BmsOperationsCapabilityKey } from './access.service.js';

export const BMS_REQUIRED_OPERATIONS_FEATURE_KEY = 'bms-required-operations-feature';

export const RequireBmsOperationsFeature = (capability: BmsOperationsCapabilityKey) =>
  SetMetadata(BMS_REQUIRED_OPERATIONS_FEATURE_KEY, capability);
