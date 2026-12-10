-- Wiremit transfers: initial schema.
-- Run in the Supabase SQL editor, or with the Supabase CLI: supabase db push

-- ---------------------------------------------------------------------------
-- Customers: anyone who sends or receives money.
-- A customer is identified by their phone number, stored in a normalised form
-- (digits with an optional leading +, no spaces or dashes).
-- ---------------------------------------------------------------------------
create table public.customers (
	id         uuid primary key default gen_random_uuid(),
	full_name  text not null check (char_length(full_name) between 2 and 80),
	phone      text not null unique check (phone ~ '^\+?[0-9]{7,15}$'),
	country    text not null check (char_length(country) between 2 and 60),
	created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Transfers: money sent from one customer to another.
-- Money is stored as numeric(12,2), never as a float, so amounts are exact.
-- ---------------------------------------------------------------------------
create table public.transfers (
	id          uuid primary key default gen_random_uuid(),
	reference   text not null unique check (reference ~ '^WM-[A-Z0-9]{8}$'),
	sender_id   uuid not null references public.customers (id) on delete restrict,
	receiver_id uuid not null references public.customers (id) on delete restrict,
	amount      numeric(12, 2) not null check (amount > 0 and amount <= 10000),
	fee         numeric(12, 2) not null default 0 check (fee >= 0),
	total       numeric(12, 2) generated always as (amount + fee) stored,
	currency    char(3) not null check (currency in ('USD', 'GBP', 'ZAR', 'KES', 'NGN', 'GHS')),
	note        text check (note is null or char_length(note) <= 140),
	status      text not null default 'pending'
	            check (status in ('pending', 'completed', 'failed', 'cancelled')),
	created_at  timestamptz not null default now(),
	updated_at  timestamptz not null default now(),

	constraint transfers_sender_is_not_receiver check (sender_id <> receiver_id)
);

-- Lookups by customer, and the "newest first" list on the web page.
create index transfers_sender_id_idx   on public.transfers (sender_id);
create index transfers_receiver_id_idx on public.transfers (receiver_id);
create index transfers_created_at_idx  on public.transfers (created_at desc);

-- Keep updated_at current whenever a transfer changes (e.g. its status).
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
	new.updated_at = now();
	return new;
end;
$$;

create trigger transfers_set_updated_at
before update on public.transfers
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Security: turn on row level security and add no policies.
-- The browser's public (anon) key can then neither read nor write these tables.
-- Only the SvelteKit server, using SUPABASE_SECRET_KEY, can reach them.
-- ---------------------------------------------------------------------------
alter table public.customers enable row level security;
alter table public.transfers enable row level security;
