import { building } from '$app/env';
import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Environment variables the app uses, checked when the server starts.
 * In SvelteKit 3 a variable must be declared here before it can be imported.
 * None are public, so they can only be imported on the server, from $app/env/private.
 * Values come from .env locally (see .env.example), or from the host's settings
 * (Vercel project settings, docker compose) in production.
 *
 * SvelteKit also runs these checks while building. The build does not need the
 * values (none are inlined), so during the build missing values are allowed;
 * the running app still refuses to start without the required ones.
 */

/** A value that must be set when the app runs. @param {string} name */
const required = (name) => (/** @type {string | undefined} */ value) => {
	if (!value) {
		if (building) return '';
		throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`);
	}
	return value;
};

/** A value that may be left out or empty. */
const optional = (/** @type {string | undefined} */ value) => value || undefined;

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'PostgreSQL connection string, e.g. postgresql://user:password@host:5432/dbname',
		schema: (value) => {
			const url = required('DATABASE_URL')(value);
			if (url && !/^postgres(ql)?:\/\/\S+$/.test(url)) {
				throw new Error('DATABASE_URL must start with postgresql:// (a PostgreSQL connection string).');
			}
			return url;
		}
	},
	DATABASE_SSL: {
		description: 'Set to "true" to connect to the database over SSL (needed for Supabase).',
		schema: optional
	},

	// Back office sign-in uses Supabase Auth. Without both values the back office is switched off
	// (the customer page and the whole transfers API still work).
	SUPABASE_URL: {
		description: 'Supabase project URL, e.g. https://abcdefghijklmnop.supabase.co',
		schema: (value) => {
			const url = optional(value);
			if (url && !/^https?:\/\/\S+$/.test(url)) {
				throw new Error('SUPABASE_URL must be a full URL, e.g. https://abcdefghijklmnop.supabase.co');
			}
			return url;
		}
	},
	SUPABASE_PUBLISHABLE_KEY: {
		description: 'Supabase publishable key (sb_publishable_...), used on the server for staff sign-in.',
		schema: optional
	}
});
