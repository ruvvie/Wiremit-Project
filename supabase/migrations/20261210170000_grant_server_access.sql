-- Let the SvelteKit server (which uses the secret key, i.e. the service_role)
-- read and write the app's tables through the Supabase Data API.
--
-- Newer Supabase projects do not grant table access automatically, so without
-- this every request fails with "permission denied for table ...".
-- Nothing is granted to anon or authenticated: the browser has no direct access.

grant usage on schema public to service_role;

grant select, insert, update, delete
	on public.customers, public.transfers, public.staff
	to service_role;
