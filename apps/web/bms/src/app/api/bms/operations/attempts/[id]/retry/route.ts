export const dynamic = 'force-dynamic';

import { forwardBmsJson } from '@/app/api/bms/_shared/forwardBmsJson';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forwardBmsJson(req, `/bms/operations/attempts/${encodeURIComponent(id)}/retry`, 'POST');
}
