import { BadRequestException } from '@nestjs/common';
import { parseSnsId } from './sns-id.js';

describe('SNS route identifiers', () => {
  it.each(['1', '900001', '9007199254740993', '9223372036854775807'])('preserves valid identifier %s without Number rounding', value => {
    expect(parseSnsId(value)).toBe(BigInt(value));
  });
  it.each(['', 'not-an-id', '0', '-1', '1.5', '1e3', ' 1', '01', '9223372036854775808', '999999999999999999999999'])('rejects %s before querying the database', value => {
    expect(() => parseSnsId(value)).toThrow(BadRequestException);
  });
});
