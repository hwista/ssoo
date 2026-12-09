export const dynamic = 'force-dynamic';

import { createServerApiProxyInit, createServerApiUrl } from '@/app/api/_shared/serverApiProxy';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.arrayBuffer();
  if (body.byteLength > 6 * 1024 * 1024) return Response.json({ success: false, message: 'XLSX 파일은 5MiB 이하여야 합니다.' }, { status: 413 });
  const response = await fetch(createServerApiUrl(`/bms/business-plan/plans/${encodeURIComponent(id)}/import/validate`),
    createServerApiProxyInit(req, { method: 'POST', headers: { 'Content-Type': req.headers.get('content-type') || 'application/octet-stream' }, body }));
  return new Response(await response.text(), { status: response.status, headers: { 'Content-Type': response.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store' } });
}
