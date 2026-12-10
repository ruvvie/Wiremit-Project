import { json } from '@sveltejs/kit';
import { getStaffUser } from '#lib/server/auth.js';

/**
 * Runs before every request. Guards the staff-only parts of the app:
 * - the back office pages (except the login page)
 * - every transfers API call except POST /api/transfers, which customers use
 * @type {import('@sveltejs/kit').Handle}
 */
export async function handle({ event, resolve }) {
	const { pathname } = event.url;

	const isCustomerCreate = pathname === '/api/transfers' && event.request.method === 'POST';
	const isStaffApi = pathname.startsWith('/api/transfers') && !isCustomerCreate;
	const isBackoffice =
		(pathname === '/backoffice' || pathname.startsWith('/backoffice/')) &&
		pathname !== '/backoffice/login';

	if (isStaffApi || isBackoffice) {
		const staff = await getStaffUser(event.cookies);
		if (!staff) {
			if (isStaffApi) return json({ message: 'Staff sign-in required.' }, { status: 401 });
			return new Response(null, { status: 303, headers: { location: '/backoffice/login' } });
		}
		event.locals.staff = staff;
	}

	return resolve(event);
}
