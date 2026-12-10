import { createServerClient } from '@supabase/ssr';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '$app/env/private';
import { supabase } from './supabase.js';

/**
 * A Supabase client for signing staff in and out. It keeps the session in
 * secure, httpOnly cookies on the response, so browser code never sees a token.
 * @param {import('@sveltejs/kit').Cookies} cookies
 */
export function authClient(cookies) {
	return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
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
	const { data, error } = await supabase()
		.from('staff')
		.select('user_id')
		.eq('user_id', userId)
		.maybeSingle();
	if (error) throw new Error(`Could not check staff access: ${error.message}`);
	return data !== null;
}

/**
 * The signed-in staff member, or null. getUser() asks Supabase Auth to verify
 * the session on every call, rather than trusting what is in the cookie.
 * @param {import('@sveltejs/kit').Cookies} cookies
 */
export async function getStaffUser(cookies) {
	const {
		data: { user }
	} = await authClient(cookies).auth.getUser();
	if (!user) return null;
	return (await isStaff(user.id)) ? { id: user.id, email: user.email ?? '' } : null;
}
