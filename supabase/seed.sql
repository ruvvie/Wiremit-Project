-- Sample data for local development and review. All names and numbers are fictional.

insert into public.customers (id, full_name, phone, country) values
	('11111111-1111-4111-8111-111111111111', 'Amara Okafor',  '+447700900123', 'United Kingdom'),
	('22222222-2222-4222-8222-222222222222', 'Tendai Moyo',   '+263771234567', 'Zimbabwe'),
	('33333333-3333-4333-8333-333333333333', 'Lerato Dlamini', '+27821234567',  'South Africa'),
	('44444444-4444-4444-8444-444444444444', 'Kwame Mensah',  '+233241234567', 'Ghana');

insert into public.transfers (reference, sender_id, receiver_id, amount, fee, currency, note, status, processed_at) values
	('WM-7KQ2M9XA', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 150.00, 0, 'USD', 'School fees', 'completed', now()),
	('WM-H4D8P3RT', '33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 2500.00, 0, 'ZAR', null, 'pending', null),
	('WM-Z9N6C2LW', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444', 80.50, 0, 'GBP', 'Birthday gift', 'pending', null);
