// Stands in for SvelteKit's $app/env/private when tests run (see vitest.config.js).
// Tests use TEST_DATABASE_URL on purpose, never the app's own DATABASE_URL, so a test
// run can never write to a real database such as Supabase.
export const DATABASE_URL =
	process.env.TEST_DATABASE_URL ?? 'postgresql://wiremit:wiremit@localhost:5432/wiremit';
export const DATABASE_SSL = undefined;
export const SUPABASE_URL = undefined;
export const SUPABASE_PUBLISHABLE_KEY = undefined;
