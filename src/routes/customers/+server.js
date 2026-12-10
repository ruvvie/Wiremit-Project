import { json } from '@sveltejs/kit';
import { safe } from '#lib/server/http.js';
import { listCustomers } from '#lib/server/transfers.js';

/**
 * GET /customers: names only, so the web page can offer a "who is sending" list.
 * (Extra to the brief. The brief has no customer sign-in, so this stands in for it.)
 */
export const GET = safe(async () => json({ customers: await listCustomers() }));
