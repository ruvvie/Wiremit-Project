import { createClient } from '@supabase/supabase-js';
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from '$app/env/private';

/** @type {import('@supabase/supabase-js').SupabaseClient | undefined} */
let client;

/**
 * Server-only Supabase client. It uses the secret key, so it must never be
 * imported from browser code (SvelteKit blocks that for files in lib/server).
 * The env values are checked at startup by src/env.js.
 */
export function supabase() {
	client ??= createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});
	return client;
}
