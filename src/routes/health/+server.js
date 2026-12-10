import { json } from '@sveltejs/kit';
import { db } from '#lib/server/db.js';

/** GET /health: {"status":"ok"}, or 503 if the database cannot be reached. */
export async function GET() {
	try {
		await db().query('select 1');
		return json({ status: 'ok' });
	} catch (err) {
		console.error('Health check failed:', err);
		return json({ status: 'error', message: 'Database unreachable.' }, { status: 503 });
	}
}
