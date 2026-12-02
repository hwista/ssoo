import { BadRequestException } from '@nestjs/common';
import { encodeFeedCursor, parseFeedCursor } from './feed-cursor.js';

describe('SNS feed cursor compatibility', () => {
  it('preserves millisecond precision and IDs above Number safe range', () => {
    const position = { id: 9223372036854775807n, createdAt: new Date('2026-11-26T00:00:00.123Z') };
    expect(parseFeedCursor(encodeFeedCursor(position))).toEqual(position);
  });
  it('accepts the previous numeric cursor without precision loss', () => {
    expect(parseFeedCursor('9007199254740993')).toBe(9007199254740993n);
  });
  it.each(['', '0', '01', '-1', 'abc', '9'.repeat(100), '9223372036854775808',
    'v2:2026-11-26T00:00:00.000Z:1', 'v1:0000-01-01T00:00:00.000Z:1', 'v1:2026-02-30T00:00:00.000Z:1',
    'v1:2026-11-26T00:00:00.000Z:9223372036854775808', 'v1:2026-11-26T00:00:00.0001Z:1',
    'v1:2026-11-26T00:00:00+00:00:1'])('rejects malformed or lossy position %s', value => {
    expect(() => parseFeedCursor(value)).toThrow(BadRequestException);
  });
});
