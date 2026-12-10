import { json } from '@sveltejs/kit';
import { invalidInput, notFound, safe } from '#lib/server/http.js';
import { listCustomerTransfers } from '#lib/server/transfers.js';

/**
 * GET /customers/{id}/transfers?status=PENDING
 * The customer's transfers, newest first. 404 if the customer does not exist,
 * 400 if ?status= is not one of PENDING, PAID, FAILED, CANCELLED.
 */
export const GET = safe(async ({ params, url }) => {
	const result = await listCustomerTransfers(params.id, url.searchParams.get('status'));
	if (result.notFound) return notFound('Customer');
	if (result.errors) return invalidInput(result.errors);
	return json({ transfers: result.transfers });
});
