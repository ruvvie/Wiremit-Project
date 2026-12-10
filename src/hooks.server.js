import { json } from '@sveltejs/kit';
import { getStaffUser } from '#lib/server/auth.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Runs before every request. Guards the staff-only parts of the app:
 * everything under /backoffice except the login page.
 * The transfers API from the brief (/health, /transfers, /customers/...) is open: the brief
 * defines no sign-in for it. See the README for why that is a known gap.
 * @type {import('@sveltejs/kit').Handle}
 */
export async function handle({ event, resolve }) {
	const { pathname } = event.url;

	const inBackoffice = pathname === '/backoffice' || pathname.startsWith('/backoffice/');

	// CSRF protection for the back office (the only part with a login cookie): a request that changes
	// something must come from this site's own pages. Browsers always send Origin on such requests.
	if (inBackoffice && !SAFE_METHODS.has(event.request.method)) {
		if (event.request.headers.get('origin') !== event.url.origin) {
			return json({ message: 'Cross-site requests are not allowed.' }, { status: 403 });
		}
	}
	if (inBackoffice && pathname !== '/backoffice/login') {
		const staff = await getStaffUser(event.cookies);
		if (!staff) {
			if (pathname.startsWith('/backoffice/api/')) {
				return json({ message: 'Staff sign-in required.' }, { status: 401 });
			}
			return new Response(null, { status: 303, headers: { location: '/backoffice/login' } });
		}
		event.locals.staff = staff;
	}

	return resolve(event);
}
