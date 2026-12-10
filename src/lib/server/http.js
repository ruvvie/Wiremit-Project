import { json } from '@sveltejs/kit';

/**
 * Wrap a route handler so an unexpected error becomes a clean 500 response.
 * The real error goes to the server log, never to the caller.
 * @param {(event: any) => Promise<Response> | Response} handler
 */
export function safe(handler) {
	return async (/** @type {any} */ event) => {
		try {
			return await handler(event);
		} catch (err) {
			console.error(err);
			return json({ message: 'Something went wrong on our side. Please try again.' }, { status: 500 });
		}
	};
}

/**
 * Read a JSON object from the request body.
 * @param {Request} request
 * @returns {Promise<{ body: any } | { response: Response }>}
 */
export async function readJson(request) {
	try {
		const body = await request.json();
		if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new Error();
		return { body };
	} catch {
		return { response: json({ message: 'Request body must be a JSON object.' }, { status: 400 }) };
	}
}

export const invalidInput = (/** @type {Record<string, string>} */ errors) =>
	json({ message: Object.values(errors)[0], errors }, { status: 400 });

export const notFound = (/** @type {string} */ what) => json({ message: `${what} not found.` }, { status: 404 });
