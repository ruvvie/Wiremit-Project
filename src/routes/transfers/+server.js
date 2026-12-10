import { json } from '@sveltejs/kit';
import { invalidInput, readJson, safe } from '#lib/server/http.js';
import { createTransfer } from '#lib/server/transfers.js';

/**
 * POST /transfers  { customerId, recipientId, amount }
 * 201 with the new PENDING transfer (including its fee and total), or 400 with a clear message.
 */
export const POST = safe(async ({ request }) => {
	const read = await readJson(request);
	if ('response' in read) return read.response;

	const result = await createTransfer(read.body);
	if (result.errors) return invalidInput(result.errors);

	const { transfer } = result;
	return json({ transfer }, { status: 201, headers: { location: `/transfers/${transfer?.id}` } });
});
