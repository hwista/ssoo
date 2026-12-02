export const dynamic = 'force-dynamic';

import { forwardBmsJson } from '@/app/api/bms/_shared/forwardBmsJson';

export async function GET(req: Request) {
  return forwardBmsJson(req, '/bms/settings', 'GET');
}

export async function PUT(req: Request) {
  return forwardBmsJson(req, '/bms/settings', 'PUT');
}
