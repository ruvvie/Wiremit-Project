import { redirect } from '@sveltejs/kit';
import { authClient } from '#lib/server/auth.js';

/** POST /backoffice/logout: end the staff session and clear its cookies. */
export async function POST({ cookies }) {
	await authClient(cookies).auth.signOut();
	redirect(303, '/backoffice/login');
}
