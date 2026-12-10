import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests run without the SvelteKit plugin. The one SvelteKit-only module the server
// code imports, $app/env/private, is replaced by a stub that reads TEST_DATABASE_URL,
// so tests can never touch the database the app itself uses.
export default defineConfig({
	resolve: {
		alias: {
			'$app/env/private': fileURLToPath(new URL('./tests/stubs/env-private.js', import.meta.url))
		}
	},
	test: {
		include: ['src/**/*.test.js', 'tests/**/*.test.js']
	}
});
