import { json } from '@sveltejs/kit';
import { notFound, safe } from '#lib/server/http.js';
import { getTransfer } from '#lib/server/transfers.js';

/** GET /transfers/{id}: one transfer, or 404. */
export const GET = safe(async ({ params }) => {
	const transfer = await getTransfer(params.id);
	return transfer ? json({ transfer }) : notFound('Transfer');
});
