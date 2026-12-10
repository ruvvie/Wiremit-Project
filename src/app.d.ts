// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			/** Set by hooks.server.js on staff-only routes. */
			staff?: { id: string; email: string };
		}
	}
}

export {};
