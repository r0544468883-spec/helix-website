-- v28 — indexes for the contact drawer's reads.
--
-- Opening a contact reads that person's deals (newest first) and their open tasks
-- (earliest due first). Until now neither table had an index on contact_id, so each
-- open scanned the whole table. crm_activities already has (contact_id, created_at
-- desc) from v13.
--
-- Run once in the Supabase SQL editor of rymrafskckljgirrejqu. Safe to re-run.
-- Not `concurrently`: the SQL editor runs a script in one transaction, and these
-- tables are small enough that the brief write lock does not matter.

create index if not exists crm_deals_contact_idx
  on public.crm_deals (contact_id, created_at desc);

create index if not exists crm_tasks_contact_idx
  on public.crm_tasks (contact_id, status, due_date);

-- Verify (not part of the migration):
-- select indexname from pg_indexes
--  where tablename in ('crm_deals','crm_tasks') and indexdef like '%contact_id%';
-- → crm_deals_contact_idx, crm_tasks_contact_idx
