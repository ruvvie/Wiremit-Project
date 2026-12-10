import { building } from '$app/env';
import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Environment variables the app needs, checked when the server starts.
 * In SvelteKit 3 a variable must be declared here before it can be imported.
 * None are public, so they can only be imported on the server, from $app/env/private.
 * Values come from .env locally (see .env.example), or from the host's settings
 * (Vercel project settings, Docker environment) in production.
 *
 * SvelteKit also runs these checks while building. The build does not need the
 * secrets (none are inlined), so during the build missing values are allowed;
 * the running app still refuses to start without them.
 */

/** @param {string} name */
const required = (name) => (/** @type {string | undefined} */ value) => {
	if (!value) {
		if (building) return '';
		throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`);
	}
	return value;
};

export const variables = defineEnvVars({
	SUPABASE_URL: {
		description: 'Supabase project URL, e.g. https://abcdefghijklmnop.supabase.co',
		schema: (value) => {
			const url = required('SUPABASE_URL')(value);
			if (url && !/^https?:\/\/\S+$/.test(url)) {
				throw new Error('SUPABASE_URL must be a full URL, e.g. https://abcdefghijklmnop.supabase.co');
			}
			return url;
		}
	},
	SUPABASE_SECRET_KEY: {
		description: 'Server-only secret key (sb_secret_...). Never sent to the browser.',
		schema: (value) => {
			const key = required('SUPABASE_SECRET_KEY')(value);
			if (key.startsWith('sb_publishable_')) {
				throw new Error('SUPABASE_SECRET_KEY holds a publishable key: use the secret key (sb_secret_...).');
			}
			return key;
		}
	},
	SUPABASE_PUBLISHABLE_KEY: {
		description: 'Publishable key (sb_publishable_...), used on the server for staff sign-in.',
		schema: required('SUPABASE_PUBLISHABLE_KEY')
	}
});
