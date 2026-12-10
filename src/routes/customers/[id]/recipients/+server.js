import { json } from '@sveltejs/kit';
import { invalidInput, notFound, readJson, safe } from '#lib/server/http.js';
import { createRecipient, listRecipients } from '#lib/server/transfers.js';

/** GET /customers/{id}/recipients: the customer's saved recipients. (Extra to the brief.) */
export const GET = safe(async ({ params }) => {
	const result = await listRecipients(params.id);
	return result.notFound ? notFound('Customer') : json({ recipients: result.recipients });
});

/** POST /customers/{id}/recipients { name, phone, country }: save a new recipient. (Extra to the brief.) */
export const POST = safe(async ({ params, request }) => {
	const read = await readJson(request);
	if ('response' in read) return read.response;

	const result = await createRecipient(params.id, read.body);
	if (result.notFound) return notFound('Customer');
	if (result.errors) return invalidInput(result.errors);
	return json({ recipient: result.recipient }, { status: 201 });
});
