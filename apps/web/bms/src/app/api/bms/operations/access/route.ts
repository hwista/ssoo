export const dynamic = 'force-dynamic';

import { forwardBmsJson } from '@/app/api/bms/_shared/forwardBmsJson';

export async function GET(req: Request) {
  return forwardBmsJson(req, '/bms/operations/access', 'GET');
}
