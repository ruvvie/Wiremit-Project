-- Wiremit transfers: report queries (PostgreSQL).

-- ---------------------------------------------------------------------------
-- (a) PENDING transfers older than 1 hour, with the customer and recipient names.
--     Oldest first, so the ones that have waited longest are at the top.
-- ---------------------------------------------------------------------------
select t.reference,
       c.full_name as customer,
       r.full_name as recipient,
       t.amount,
       t.fee,
       t.total,
       t.created_at,
       now() - t.created_at as waiting_for
from transfers t
join customers  c on c.id = t.customer_id
join recipients r on r.id = t.recipient_id
where t.status = 'PENDING'
  and t.created_at < now() - interval '1 hour'
order by t.created_at;

-- ---------------------------------------------------------------------------
-- (b) Total amount and total fees per customer for this month, highest first.
--     Counts transfers that are PENDING or PAID. FAILED and CANCELLED ones are left out,
--     because the customer is not charged for them. Customers with no such transfer
--     this month do not appear.
-- ---------------------------------------------------------------------------
select c.full_name as customer,
       sum(t.amount) as total_amount,
       sum(t.fee)    as total_fees,
       count(*)      as transfers
from transfers t
join customers c on c.id = t.customer_id
where t.status in ('PENDING', 'PAID')
  and t.created_at >= date_trunc('month', now())
  and t.created_at <  date_trunc('month', now()) + interval '1 month'
group by c.id, c.full_name
order by total_amount desc, c.full_name;

-- ---------------------------------------------------------------------------
-- (c) Customers who have never sent a transfer (a transfer of any status counts as sent).
-- ---------------------------------------------------------------------------
select c.id, c.full_name, c.phone, c.country, c.created_at
from customers c
where not exists (
	select 1
	from transfers t
	where t.customer_id = c.id
)
order by c.full_name;
