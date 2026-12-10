-- Back office: staff accounts and transfer processing.

-- ---------------------------------------------------------------------------
-- Staff who may use the back office. Having a Supabase Auth account is not
-- enough on its own: the user must also be listed here.
-- ---------------------------------------------------------------------------
create table public.staff (
	user_id    uuid primary key references auth.users (id) on delete cascade,
	created_at timestamptz not null default now()
);

alter table public.staff enable row level security;

-- ---------------------------------------------------------------------------
-- Record who processed each transfer, and when.
-- ---------------------------------------------------------------------------
alter table public.transfers
	add column processed_by uuid references auth.users (id) on delete set null,
	add column processed_at timestamptz;

-- Transfers already processed before this migration get their last update time.
update public.transfers
set processed_at = updated_at
where status <> 'pending';

-- A pending transfer has no processed_at; every other status must have one.
alter table public.transfers
	add constraint transfers_processed_at_matches_status
	check ((status = 'pending') = (processed_at is null));

create index transfers_status_idx on public.transfers (status);
