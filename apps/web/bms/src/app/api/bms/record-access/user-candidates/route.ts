import { forwardBmsJson } from '../../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  return forwardBmsJson(req, `/bms/record-access/user-candidates${new URL(req.url).search}`, 'GET');
}
