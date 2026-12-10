-- Sample data: 4 customers, 6 recipients and 12 transfers. Everything here is made up.
-- Load after schema.sql.
--
-- Dates are relative to now(), so the queries in queries.sql always have something to show.
-- "This month" rows use greatest(start of month, ...) so they stay inside the current month
-- even in the first days of it.
--
-- Fees follow the rule: 3% of the amount rounded to the cent, minimum 2.00. total = amount + fee.

insert into customers (id, full_name, phone, country) values
	('11111111-1111-4111-8111-111111111111', 'Amara Okafor',   '+447700900123', 'United Kingdom'),
	('22222222-2222-4222-8222-222222222222', 'Kwame Mensah',   '+233241234567', 'Ghana'),
	('33333333-3333-4333-8333-333333333333', 'Lerato Dlamini', '+27821234567',  'South Africa'),
	-- Has never sent a transfer (shows up in queries.sql, query c).
	('44444444-4444-4444-8444-444444444444', 'Chipo Ncube',    '+263771112222', 'Zimbabwe');

insert into recipients (id, customer_id, full_name, phone, country) values
	('aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Tendai Moyo',   '+263771234567', 'Zimbabwe'),
	('aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '11111111-1111-4111-8111-111111111111', 'Rudo Moyo',     '+263772345678', 'Zimbabwe'),
	('bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '22222222-2222-4222-8222-222222222222', 'Ama Mensah',    '+233201234567', 'Ghana'),
	('ccccccc1-cccc-4ccc-8ccc-ccccccccccc1', '33333333-3333-4333-8333-333333333333', 'Thabo Dlamini', '+26876123456',  'Eswatini'),
	('ccccccc2-cccc-4ccc-8ccc-ccccccccccc2', '33333333-3333-4333-8333-333333333333', 'Sipho Dlamini', '+27831234567',  'South Africa'),
	('ddddddd1-dddd-4ddd-8ddd-ddddddddddd1', '44444444-4444-4444-8444-444444444444', 'Farai Ncube',   '+263773456789', 'Zimbabwe');

-- A processed transfer (PAID, FAILED or CANCELLED) was processed 10 minutes after it was created.
insert into transfers (reference, customer_id, recipient_id, amount, fee, total, status, created_at, processed_at)
select v.reference, v.customer_id, v.recipient_id, v.amount, v.fee, v.amount + v.fee, v.status, v.created_at,
       case when v.status = 'PENDING' then null else v.created_at + interval '10 minutes' end
from (values
	-- Amara Okafor
	('WM-AMARA001', '11111111-1111-4111-8111-111111111111'::uuid, 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid, 100.00::numeric,  3.00::numeric, 'PAID',      now() - interval '40 days'),
	('WM-AMARA002', '11111111-1111-4111-8111-111111111111'::uuid, 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid, 250.00::numeric,  7.50::numeric, 'PAID',      now() - interval '35 days'),
	('WM-AMARA003', '11111111-1111-4111-8111-111111111111'::uuid, 'aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaa2'::uuid,  50.00::numeric,  2.00::numeric, 'CANCELLED', now() - interval '12 days'),
	('WM-AMARA004', '11111111-1111-4111-8111-111111111111'::uuid, 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid, 150.00::numeric,  4.50::numeric, 'PAID',      greatest(date_trunc('month', now()), now() - interval '2 days')),
	('WM-AMARA005', '11111111-1111-4111-8111-111111111111'::uuid, 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid, 400.00::numeric, 12.00::numeric, 'PENDING',   greatest(date_trunc('month', now()), now() - interval '3 hours')),
	-- Kwame Mensah
	('WM-KWAME001', '22222222-2222-4222-8222-222222222222'::uuid, 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1'::uuid, 1000.00::numeric, 30.00::numeric, 'PAID',     greatest(date_trunc('month', now()), now() - interval '5 days')),
	('WM-KWAME002', '22222222-2222-4222-8222-222222222222'::uuid, 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1'::uuid,   20.00::numeric,  2.00::numeric, 'FAILED',   greatest(date_trunc('month', now()), now() - interval '1 day')),
	('WM-KWAME003', '22222222-2222-4222-8222-222222222222'::uuid, 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1'::uuid,   80.50::numeric,  2.42::numeric, 'PENDING',  now() - interval '2 hours'),
	-- Lerato Dlamini
	('WM-LERAT001', '33333333-3333-4333-8333-333333333333'::uuid, 'ccccccc2-cccc-4ccc-8ccc-ccccccccccc2'::uuid, 500.00::numeric, 15.00::numeric, 'PAID',      now() - interval '60 days'),
	('WM-LERAT002', '33333333-3333-4333-8333-333333333333'::uuid, 'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1'::uuid,  10.00::numeric,  2.00::numeric, 'PENDING',   now() - interval '45 days'),
	('WM-LERAT003', '33333333-3333-4333-8333-333333333333'::uuid, 'ccccccc2-cccc-4ccc-8ccc-ccccccccccc2'::uuid, 600.00::numeric, 18.00::numeric, 'PAID',      greatest(date_trunc('month', now()), now() - interval '4 days')),
	-- Less than an hour old, so it is not listed by query a.
	('WM-LERAT004', '33333333-3333-4333-8333-333333333333'::uuid, 'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1'::uuid,  75.00::numeric,  2.25::numeric, 'PENDING',   now() - interval '20 minutes')
) as v(reference, customer_id, recipient_id, amount, fee, status, created_at);
