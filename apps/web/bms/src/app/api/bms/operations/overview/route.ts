export const dynamic = 'force-dynamic';

import { forwardBmsJson } from '@/app/api/bms/_shared/forwardBmsJson';

export async function GET(req: Request) {
  const { search } = new URL(req.url);
  return forwardBmsJson(req, `/bms/operations/overview${search}`, 'GET');
}
