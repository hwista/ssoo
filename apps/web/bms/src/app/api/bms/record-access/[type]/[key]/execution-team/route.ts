import { forwardBmsJson } from '../../../../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ type: string; key: string }> };
export async function PUT(req: Request, { params }: Context) {
  const { type, key } = await params;
  return forwardBmsJson(req, `/bms/record-access/${encodeURIComponent(type)}/${encodeURIComponent(key)}/execution-team`, 'PUT');
}
