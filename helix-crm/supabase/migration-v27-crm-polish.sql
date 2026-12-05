-- v27 — CRM polish pack: custom fields, deal line items, in-app notifications.
-- (WhatsApp send + payments are UI "coming soon" — no schema.)

-- ── 1) Custom fields (per-workspace, per entity) ─────────────────────────────
create table if not exists public.crm_custom_fields (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.crm_workspaces(id) on delete cascade,
  entity       text not null check (entity in ('contact','company')),
  key          text not null,                       -- slug used inside the `custom` jsonb
  label        text not null,
  type         text not null default 'text' check (type in ('text','number','date','select')),
  options      jsonb not null default '[]'::jsonb,  -- for type='select'
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  unique (workspace_id, entity, key)
);
create index if not exists crm_custom_fields_ws on public.crm_custom_fields(workspace_id, entity, position);
-- field VALUES live on the record itself, as a json blob keyed by field key.
alter table public.crm_contacts  add column if not exists custom jsonb not null default '{}'::jsonb;
alter table public.crm_companies add column if not exists custom jsonb not null default '{}'::jsonb;

-- ── 2) Deal line items (quotes) ──────────────────────────────────────────────
create table if not exists public.crm_deal_items (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.crm_workspaces(id) on delete cascade,
  deal_id      uuid not null references public.crm_deals(id) on delete cascade,
  name         text not null,
  qty          numeric not null default 1,
  unit_price   numeric not null default 0,
  position     integer not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists crm_deal_items_deal on public.crm_deal_items(deal_id);

-- ── 3) In-app notifications (reminders) ──────────────────────────────────────
create table if not exists public.crm_notifications (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.crm_workspaces(id) on delete cascade,
  user_id      uuid,                                -- null = whole workspace
  kind         text not null default 'reminder',
  body         text not null,
  href         text,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists crm_notifications_ws on public.crm_notifications(workspace_id, created_at desc);

-- ── RLS — same workspace-role pattern as every crm_* table ───────────────────
do $$
declare tbl text;
begin
  foreach tbl in array array['crm_custom_fields','crm_deal_items','crm_notifications'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "%1$s read" on public.%1$s', tbl);
    execute format('drop policy if exists "%1$s insert" on public.%1$s', tbl);
    execute format('drop policy if exists "%1$s update" on public.%1$s', tbl);
    execute format('drop policy if exists "%1$s delete" on public.%1$s', tbl);
    execute format('create policy "%1$s read" on public.%1$s for select using (public.crm_role(workspace_id) is not null)', tbl);
    execute format('create policy "%1$s insert" on public.%1$s for insert with check (public.crm_role(workspace_id) in (''admin'',''agency_admin'',''member''))', tbl);
    execute format('create policy "%1$s update" on public.%1$s for update using (public.crm_role(workspace_id) in (''admin'',''agency_admin'',''member'')) with check (public.crm_role(workspace_id) in (''admin'',''agency_admin'',''member''))', tbl);
    execute format('create policy "%1$s delete" on public.%1$s for delete using (public.crm_role(workspace_id) in (''admin'',''agency_admin'',''member''))', tbl);
  end loop;
end $$;
