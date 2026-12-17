import { forwardBmsJson } from '../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) { return forwardBmsJson(req, `/bms/labor-unit-prices${new URL(req.url).search}`, 'GET'); }
export async function POST(req: Request) { return forwardBmsJson(req, '/bms/labor-unit-prices', 'POST'); }
