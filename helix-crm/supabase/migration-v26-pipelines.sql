-- v26 — Multiple pipelines (different sales processes, each with its own stages).
-- A workspace can have several pipelines ("מכירות", "גיוס"…). Each stage belongs
-- to one pipeline; the board shows one pipeline at a time via a selector.

create table if not exists public.crm_pipelines (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.crm_workspaces(id) on delete cascade,
  name         text not null,
  position     integer not null default 0,
  is_default   boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists crm_pipelines_ws on public.crm_pipelines(workspace_id, position);

alter table public.crm_stages add column if not exists pipeline_id uuid
  references public.crm_pipelines(id) on delete cascade;
create index if not exists crm_stages_pipeline on public.crm_stages(pipeline_id);

-- RLS — same workspace-role pattern as every other crm_* table.
alter table public.crm_pipelines enable row level security;
drop policy if exists "crm_pipelines read"   on public.crm_pipelines;
drop policy if exists "crm_pipelines insert" on public.crm_pipelines;
drop policy if exists "crm_pipelines update" on public.crm_pipelines;
drop policy if exists "crm_pipelines delete" on public.crm_pipelines;
create policy "crm_pipelines read" on public.crm_pipelines for select
  using (public.crm_role(workspace_id) is not null);
create policy "crm_pipelines insert" on public.crm_pipelines for insert
  with check (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
create policy "crm_pipelines update" on public.crm_pipelines for update
  using (public.crm_role(workspace_id) in ('admin','agency_admin','member'))
  with check (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
create policy "crm_pipelines delete" on public.crm_pipelines for delete
  using (public.crm_role(workspace_id) in ('admin','agency_admin'));

-- Seed a default pipeline for every workspace, and move existing stages into it.
insert into public.crm_pipelines (workspace_id, name, position, is_default)
select w.id, 'תהליך מכירה', 0, true
from public.crm_workspaces w
where not exists (select 1 from public.crm_pipelines p where p.workspace_id = w.id);

update public.crm_stages s
set pipeline_id = (
  select p.id from public.crm_pipelines p
  where p.workspace_id = s.workspace_id order by p.is_default desc, p.position asc limit 1
)
where s.pipeline_id is null;
