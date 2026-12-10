import { json } from '@sveltejs/kit';
import { invalidInput, notFound, readJson, safe } from '#lib/server/http.js';
import { processTransfer } from '#lib/server/transfers.js';

/**
 * PATCH /backoffice/api/transfers/{id}  { status: "PAID" | "FAILED" | "CANCELLED" }
 * Staff only (see hooks.server.js). Moves a PENDING transfer on; 409 if it is no longer PENDING.
 */
export const PATCH = safe(async ({ params, request, locals }) => {
	const read = await readJson(request);
	if ('response' in read) return read.response;

	const result = await processTransfer(params.id, read.body.status, locals.staff.id);
	if (result.errors) return invalidInput(result.errors);
	if (result.notFound) return notFound('Transfer');
	if (result.conflict) {
		return json(
			{
				message: `${result.conflict.reference} is already ${result.conflict.status}.`,
				transfer: result.conflict
			},
			{ status: 409 }
		);
	}
	return json({ transfer: result.transfer });
});
