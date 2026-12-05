-- v24 — Saved views (named filter presets, shown as tabs on the boards).
-- A user saves the current search/source/sort as a named view; it becomes a
-- clickable tab (HubSpot "Open opportunities" / "לידים לשיחות"). Workspace-shared.

create table if not exists public.crm_saved_views (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.crm_workspaces(id) on delete cascade,
  created_by   uuid,
  scope        text not null default 'board',   -- 'board' (opportunities) | 'contacts'
  name         text not null,
  filters      jsonb not null default '{}'::jsonb,
  position     integer not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists crm_saved_views_ws on public.crm_saved_views(workspace_id, scope, position);

alter table public.crm_saved_views enable row level security;
drop policy if exists "crm_saved_views read"   on public.crm_saved_views;
drop policy if exists "crm_saved_views insert" on public.crm_saved_views;
drop policy if exists "crm_saved_views update" on public.crm_saved_views;
drop policy if exists "crm_saved_views delete" on public.crm_saved_views;
create policy "crm_saved_views read" on public.crm_saved_views for select
  using (public.crm_role(workspace_id) is not null);
create policy "crm_saved_views insert" on public.crm_saved_views for insert
  with check (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
create policy "crm_saved_views update" on public.crm_saved_views for update
  using (public.crm_role(workspace_id) in ('admin','agency_admin','member'))
  with check (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
create policy "crm_saved_views delete" on public.crm_saved_views for delete
  using (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
