import { forwardCrmJson } from '../_shared/forwardCrmJson';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) { return forwardCrmJson(req, `/crm/labor-unit-prices${new URL(req.url).search}`, 'GET'); }
export async function POST(req: Request) { return forwardCrmJson(req, '/crm/labor-unit-prices', 'POST'); }
