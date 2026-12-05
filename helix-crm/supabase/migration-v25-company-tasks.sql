-- v25 — Tasks directly on a company (not only via a contact).
-- A task can now belong to a company with no specific contact ("call ACME").
-- contact_id becomes nullable so a company-only task is valid.

alter table public.crm_tasks add column if not exists company_id uuid
  references public.crm_companies(id) on delete cascade;
create index if not exists crm_tasks_company on public.crm_tasks(company_id);
alter table public.crm_tasks alter column contact_id drop not null;
