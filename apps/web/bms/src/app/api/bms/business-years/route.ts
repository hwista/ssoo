import { forwardBmsJson } from '../_shared/forwardBmsJson';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) { return forwardBmsJson(req, '/bms/business-years', 'GET'); }
export async function POST(req: Request) { return forwardBmsJson(req, '/bms/business-years', 'POST'); }
