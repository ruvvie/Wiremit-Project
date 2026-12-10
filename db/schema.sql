-- Wiremit transfers: database schema (PostgreSQL 13 or newer).
--
-- Loaded automatically by docker compose, by CI, and by hand in the Supabase SQL editor.
-- To start again on a database that already has these tables, run db/reset.sql first.

-- ---------------------------------------------------------------------------
-- customers: people who send money.
-- Phone numbers are stored without spaces or dashes, e.g. +447700900123.
-- ---------------------------------------------------------------------------
create table customers (
	id         uuid primary key default gen_random_uuid(),
	full_name  text not null check (char_length(btrim(full_name)) between 2 and 80),
	phone      text not null unique check (phone ~ '^\+?[0-9]{7,15}$'),
	country    text not null check (char_length(btrim(country)) between 2 and 60),
	created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- recipients: people a customer has saved to send money to.
-- Each recipient belongs to exactly one customer.
-- ---------------------------------------------------------------------------
create table recipients (
	id          uuid primary key default gen_random_uuid(),
	customer_id uuid not null references customers (id) on delete cascade,
	full_name   text not null check (char_length(btrim(full_name)) between 2 and 80),
	phone       text not null check (phone ~ '^\+?[0-9]{7,15}$'),
	country     text not null check (char_length(btrim(country)) between 2 and 60),
	created_at  timestamptz not null default now(),

	-- A customer cannot save the same phone number twice.
	constraint recipients_customer_phone_key unique (customer_id, phone),
	-- Lets transfers prove (below) that the recipient belongs to the customer.
	constraint recipients_customer_id_id_key unique (customer_id, id)
);

-- ---------------------------------------------------------------------------
-- transfers: money sent by a customer to one of their recipients, in USD.
--   fee   = 3% of the amount, minimum 2.00 (calculated by the application)
--   total = amount + fee: what the customer pays
-- Money is numeric(12,2), never a float, so amounts are exact.
-- ---------------------------------------------------------------------------
create table transfers (
	id           uuid primary key default gen_random_uuid(),
	-- Short code the sender shares with the recipient, e.g. WM-7KQ2M9XA.
	reference    text not null unique check (reference ~ '^WM-[A-Z0-9]{8}$'),
	customer_id  uuid not null references customers (id) on delete restrict,
	recipient_id uuid not null,
	amount       numeric(12, 2) not null check (amount between 10 and 1000),
	fee          numeric(12, 2) not null check (fee >= 2),
	total        numeric(12, 2) not null,
	status       text not null default 'PENDING'
	             check (status in ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
	created_at   timestamptz not null default now(),
	-- Set when the transfer leaves PENDING (paid, failed or cancelled), by whom if staff did it.
	processed_at timestamptz,
	processed_by uuid,

	constraint transfers_total_is_amount_plus_fee check (total = amount + fee),
	-- PENDING means not processed yet; every other status has a processing time.
	constraint transfers_processed_at_matches_status check ((status = 'PENDING') = (processed_at is null)),
	-- The recipient must belong to this customer. Stops a transfer to someone else's recipient.
	constraint transfers_recipient_belongs_to_customer
		foreign key (customer_id, recipient_id) references recipients (customer_id, id) on delete restrict
);

-- A customer's transfers, newest first (GET /customers/{id}/transfers).
create index transfers_customer_created_idx on transfers (customer_id, created_at desc);
-- Finding old PENDING transfers quickly (see queries.sql, query a).
create index transfers_pending_created_idx on transfers (created_at) where status = 'PENDING';
-- Back office list and status filter.
create index transfers_status_idx on transfers (status);

-- ---------------------------------------------------------------------------
-- staff: accounts allowed into the back office. user_id is the Supabase Auth user id.
-- Only used when Supabase Auth is configured; harmless otherwise.
-- ---------------------------------------------------------------------------
create table if not exists staff (
	user_id    uuid primary key,
	created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row level security, with no policies.
-- On Supabase this blocks the public API key from reading or writing these tables.
-- The application connects directly as the table owner, which is not affected.
-- ---------------------------------------------------------------------------
alter table customers  enable row level security;
alter table recipients enable row level security;
alter table transfers  enable row level security;
alter table staff      enable row level security;
