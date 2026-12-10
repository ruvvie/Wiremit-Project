/** hooks.server.js has already checked the staff sign-in; pass the email to the page. */
export function load({ locals }) {
	return { staffEmail: locals.staff?.email ?? '' };
}
