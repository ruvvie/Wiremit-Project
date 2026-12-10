import { createServerClient } from '@supabase/ssr';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '$app/env/private';
import { db } from './db.js';

/**
 * Back office sign-in uses Supabase Auth. It is only switched on when both values are set;
 * otherwise the back office is off and everything else keeps working.
 */
export const authConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/**
 * A Supabase client for signing staff in and out. It keeps the session in
 * secure, httpOnly cookies on the response, so browser code never sees a token.
 * @param {import('@sveltejs/kit').Cookies} cookies
 */
export function authClient(cookies) {
	return createServerClient(/** @type {string} */ (SUPABASE_URL), /** @type {string} */ (SUPABASE_PUBLISHABLE_KEY), {
		cookies: {
			getAll: () => cookies.getAll(),
			setAll: (cookiesToSet) => {
				for (const { name, value, options } of cookiesToSet) {
					cookies.set(name, value, { ...options, path: '/' });
				}
			}
		}
	});
}

/**
 * Is this Supabase Auth user listed in the staff table?
 * @param {string} userId
 */
export async function isStaff(userId) {
	const { rowCount } = await db().query('select 1 from staff where user_id = $1', [userId]);
	return rowCount === 1;
}

/**
 * The signed-in staff member, or null. getUser() asks Supabase Auth to verify
 * the session on every call, rather than trusting what is in the cookie.
 * @param {import('@sveltejs/kit').Cookies} cookies
 */
export async function getStaffUser(cookies) {
	if (!authConfigured) return null;
	const {
		data: { user }
	} = await authClient(cookies).auth.getUser();
	if (!user) return null;
	return (await isStaff(user.id)) ? { id: user.id, email: user.email ?? '' } : null;
}
