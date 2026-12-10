import { json } from '@sveltejs/kit';
import { notFound, safe } from '#lib/server/http.js';
import { cancelTransfer } from '#lib/server/transfers.js';

/** PATCH /transfers/{id}/cancel: cancel a PENDING transfer. 404 if missing, 409 if not PENDING. */
export const PATCH = safe(async ({ params }) => {
	const result = await cancelTransfer(params.id);
	if (result.notFound) return notFound('Transfer');
	if (result.conflict) {
		return json(
			{
				message: `Only PENDING transfers can be cancelled. ${result.conflict.reference} is ${result.conflict.status}.`,
				transfer: result.conflict
			},
			{ status: 409 }
		);
	}
	return json({ transfer: result.transfer });
});
