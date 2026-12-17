export const dynamic = 'force-dynamic';

import { createServerApiProxyInit, createServerApiUrl } from '@/app/api/_shared/serverApiProxy';

/** 업체 견적서 파일을 서버로 넘겨 원가 품목 후보를 받는다(저장하지 않음). */
export async function POST(request: Request) {
  const contentType = request.headers.get('content-type');
  const response = await fetch(
    createServerApiUrl('/bms/opportunities/vendor-quote-extract'),
    createServerApiProxyInit(request, {
      method: 'POST',
      headers: contentType ? { 'Content-Type': contentType } : undefined,
      body: await request.arrayBuffer(),
    }),
  );
  return new Response(await response.text(), {
    status: response.status,
    headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' },
  });
}
