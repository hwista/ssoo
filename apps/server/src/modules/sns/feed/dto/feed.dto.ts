import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, Max, IsIn, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class FeedQueryDto {
  @ApiPropertyOptional({ description: '이전 응답의 nextCursor (불투명 문자열, 기존 숫자 ID도 호환)' })
  @IsString()
  @IsOptional()
  cursor?: string;

  @ApiPropertyOptional({ description: '한 번에 가져올 개수', default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({ description: '피드 유형 (all, following, board, bookmarked)', default: 'all' })
  @IsIn(['all', 'following', 'board', 'bookmarked'])
  @IsOptional()
  feedType?: string;

  @ApiPropertyOptional({ description: '게시판 ID' })
  @IsOptional()
  @Matches(/^[1-9]\d{0,18}$/)
  boardId?: string;

  @ApiPropertyOptional({ description: '작성자 사용자 ID 필터' })
  @IsString()
  @IsOptional()
  authorUserId?: string;
}

export class ReactionDto {
  @ApiPropertyOptional({ description: '반응 유형 (like, love, celebrate)', default: 'like' })
  @IsString()
  @IsOptional()
  reactionType?: string;
}
