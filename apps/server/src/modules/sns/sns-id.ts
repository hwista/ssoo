import { BadRequestException } from '@nestjs/common';

/** SNS identifiers use positive PostgreSQL bigint values, preserved as bigint. */
export function parseSnsId(value: string): bigint {
  if (!/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) {
    throw new BadRequestException('올바른 식별자가 필요합니다.');
  }
  return BigInt(value);
}
