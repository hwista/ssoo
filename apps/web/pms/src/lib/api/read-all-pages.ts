import type { ApiResponse, PaginatedResponse } from './types';

/** Lookup options are published only after every server page has succeeded. */
export async function readAllPages<T>(getPage: (page: number) => Promise<ApiResponse<PaginatedResponse<T>>>) {
  const first = await getPage(1);
  if (!first.success || !first.data) throw new Error(first.message || '선택 목록을 불러오지 못했습니다.');
  const items = [...first.data.items];
  for (let page = 2; page <= first.data.totalPages; page++) {
    const next = await getPage(page);
    if (!next.success || !next.data) throw new Error(next.message || '선택 목록 일부를 불러오지 못했습니다.');
    if (next.data.total !== first.data.total) throw new Error('조회 중 목록이 변경되었습니다. 다시 조회해 주세요.');
    items.push(...next.data.items);
  }
  if (items.length !== first.data.total) throw new Error('전체 선택 목록을 확인하지 못했습니다. 다시 조회해 주세요.');
  return { ...first, data: { ...first.data, items } };
}
