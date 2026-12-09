export const dynamic = 'force-dynamic';

import { createServerApiProxyInit, createServerApiUrl } from '@/app/api/_shared/serverApiProxy';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const response = await fetch(createServerApiUrl(`/bms/business-plan/plans/${encodeURIComponent(id)}/import/template`), createServerApiProxyInit(req, { method: 'GET' }));
  const headers = new Headers({ 'Content-Type': response.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'private, no-store' });
  const disposition = response.headers.get('content-disposition');
  if (disposition) headers.set('Content-Disposition', disposition);
  return new Response(await response.arrayBuffer(), { status: response.status, headers });
}
