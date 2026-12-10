import { fail, redirect } from '@sveltejs/kit';
import { authClient, authConfigured, getStaffUser, isStaff } from '#lib/server/auth.js';

/** Already signed in as staff? Go straight to the back office. */
export async function load({ cookies }) {
	if (await getStaffUser(cookies)) redirect(303, '/backoffice');
	return { configured: authConfigured };
}

export const actions = {
	default: async ({ request, cookies }) => {
		if (!authConfigured) return fail(503, { email: '', message: 'Back office sign-in is not set up on this server.' });

		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, message: 'Enter your email and password.' });
		}

		const client = authClient(cookies);
		const { data, error } = await client.auth.signInWithPassword({ email, password });
		if (error || !data.user) {
			return fail(400, { email, message: 'Incorrect email or password.' });
		}

		// A valid account is not enough: it must also be in the staff table.
		if (!(await isStaff(data.user.id))) {
			await client.auth.signOut();
			return fail(403, { email, message: 'This account does not have back office access.' });
		}

		redirect(303, '/backoffice');
	}
};
