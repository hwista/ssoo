import { forwardBmsJson } from '../../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ orgId: string }> };
export async function PUT(req: Request, { params }: Context) {
  const { orgId } = await params;
  return forwardBmsJson(req, `/bms/organization-units/${encodeURIComponent(orgId)}`, 'PUT');
}
