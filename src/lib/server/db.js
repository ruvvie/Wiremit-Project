import pg from 'pg';
import { DATABASE_SSL, DATABASE_URL } from '$app/env/private';

/** @type {pg.Pool | undefined} */
let pool;

/**
 * The shared PostgreSQL connection pool, created on first use.
 * Works with any PostgreSQL: the docker compose database, or Supabase.
 * For Supabase use the "Transaction pooler" connection string and set DATABASE_SSL=true.
 */
export function db() {
	pool ??= new pg.Pool({
		connectionString: DATABASE_URL,
		// Supabase needs SSL. Its certificate is not in Node's trusted list, so it is not verified here.
		ssl: DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
		max: 5
	});
	return pool;
}

/** Close the pool (used by tests so the process can exit). */
export async function closeDb() {
	await pool?.end();
	pool = undefined;
}
