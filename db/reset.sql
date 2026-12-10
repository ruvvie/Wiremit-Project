-- Deletes the customers, recipients and transfers tables (and all their data).
-- Run this before schema.sql if you already loaded an earlier version of the schema.
-- It does not touch the staff table, so staff sign-ins survive.

drop table if exists transfers;
drop table if exists recipients;
drop table if exists customers;
