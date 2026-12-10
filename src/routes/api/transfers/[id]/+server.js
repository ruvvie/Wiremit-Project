import { json } from '@sveltejs/kit';
import { getTransfer, processTransfer } from '#lib/server/transfers.js';

// Staff only: hooks.server.js rejects these requests without a staff sign-in.

const SERVER_ERROR = { message: 'Something went wrong on our side. Please try again.' };
const NOT_FOUND = { message: 'Transfer not found.' };

/** GET /api/transfers/:id: fetch a single transfer. */
export async function GET({ params }) {
	try {
		const transfer = await getTransfer(params.id);
		if (!transfer) return json(NOT_FOUND, { status: 404 });
		return json({ transfer });
	} catch (err) {
		console.error(err);
		return json(SERVER_ERROR, { status: 500 });
	}
}

/** PATCH /api/transfers/:id with { status }: process a pending transfer. */
export async function PATCH({ params, request, locals }) {
	let body;
	try {
		body = await request.json();
	} catch {
		return json({ message: 'Request body must be valid JSON.' }, { status: 400 });
	}

	try {
		const result = await processTransfer(params.id, body?.status, /** @type {any} */ (locals.staff).id);
		if (result.errors) {
			return json({ message: result.errors.status, errors: result.errors }, { status: 422 });
		}
		if (result.notFound) return json(NOT_FOUND, { status: 404 });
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
	} catch (err) {
		console.error(err);
		return json(SERVER_ERROR, { status: 500 });
	}
}
