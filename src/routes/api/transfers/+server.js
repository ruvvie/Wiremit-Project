import { json } from '@sveltejs/kit';
import { createTransfer, listTransfers } from '#lib/server/transfers.js';

const SERVER_ERROR = { message: 'Something went wrong on our side. Please try again.' };

/** GET /api/transfers: list transfers, newest first. Staff only (see hooks.server.js). */
export async function GET() {
	try {
		return json({ transfers: await listTransfers() });
	} catch (err) {
		console.error(err);
		return json(SERVER_ERROR, { status: 500 });
	}
}

/** POST /api/transfers: create a transfer. Public: this is what the customer page uses. */
export async function POST({ request }) {
	let body;
	try {
		body = await request.json();
	} catch {
		return json({ message: 'Request body must be valid JSON.' }, { status: 400 });
	}

	try {
		const result = await createTransfer(body);
		if (result.errors) {
			return json(
				{ message: 'Please fix the highlighted fields.', errors: result.errors },
				{ status: 422 }
			);
		}
		return json({ transfer: result.transfer }, { status: 201 });
	} catch (err) {
		console.error(err);
		return json(SERVER_ERROR, { status: 500 });
	}
}
