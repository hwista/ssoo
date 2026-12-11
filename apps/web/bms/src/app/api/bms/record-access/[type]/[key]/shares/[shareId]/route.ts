import { forwardBmsJson } from '../../../../../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ type: string; key: string; shareId: string }> };
export async function DELETE(req: Request, { params }: Context) {
  const { type, key, shareId } = await params;
  return forwardBmsJson(req, `/bms/record-access/${encodeURIComponent(type)}/${encodeURIComponent(key)}/shares/${encodeURIComponent(shareId)}`, 'DELETE');
}
