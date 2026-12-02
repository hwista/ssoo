import { forwardBmsJson } from '@/app/api/bms/_shared/forwardBmsJson';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return forwardBmsJson(req, '/bms/operations/launch-readiness', 'GET');
}
