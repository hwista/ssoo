import { BadRequestException } from '@nestjs/common';
import { parseSnsId } from '../sns-id.js';

export interface FeedPosition { id: bigint; createdAt: Date }

export function encodeFeedCursor(position: FeedPosition): string {
  return `v1:${position.createdAt.toISOString()}:${position.id}`;
}

/** Values describe a position only. The service still applies current visibility and filters. */
export function parseFeedCursor(value: string): FeedPosition | bigint {
  const invalid = () => new BadRequestException('목록 위치를 확인할 수 없습니다. 목록을 새로고침해 주세요.');
  if (value.length > 64) throw invalid();
  try {
    if (/^[1-9]\d{0,18}$/.test(value)) return parseSnsId(value);
    const match = /^v1:(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z):([1-9]\d{0,18})$/.exec(value);
    if (!match) throw invalid();
    const createdAt = new Date(match[1]);
    if (!Number.isFinite(createdAt.getTime()) || createdAt.getUTCFullYear() < 1 || createdAt.toISOString() !== match[1]) throw invalid();
    return { createdAt, id: parseSnsId(match[2]) };
  } catch { throw invalid(); }
}
