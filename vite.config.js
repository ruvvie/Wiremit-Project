import tailwindcss from '@tailwindcss/vite';
import adapterAuto from '@sveltejs/adapter-auto';
import adapterNode from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Vercel (and similar hosts) are detected automatically by adapter-auto.
			// The Dockerfile sets ADAPTER=node to build a standalone Node server instead.
			adapter: process.env.ADAPTER === 'node' ? adapterNode() : adapterAuto(),

			// SvelteKit's built-in CSRF check rejects any write request that has no Content-Type and no
			// matching Origin header in production, e.g. a plain `curl -X PATCH .../cancel`. The brief's API
			// is public and has no login, so there is nothing for a cross-site request to abuse, and
			// the check would break normal API clients. The back office, which does use a login cookie,
			// has its own strict Origin check in src/hooks.server.js.
			csrf: { trustedOrigins: ['*'] }
		})
	]
});
