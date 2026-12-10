import { json } from '@sveltejs/kit';
import { safe } from '#lib/server/http.js';
import { listAllTransfers } from '#lib/server/transfers.js';

/** GET /backoffice/api/transfers: all transfers, newest first. Staff only (see hooks.server.js). */
export const GET = safe(async () => json({ transfers: await listAllTransfers() }));
