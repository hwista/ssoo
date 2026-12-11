import { forwardBmsJson } from '../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  return forwardBmsJson(req, `/bms/access/execution-teams${new URL(req.url).search}`, 'GET');
}
