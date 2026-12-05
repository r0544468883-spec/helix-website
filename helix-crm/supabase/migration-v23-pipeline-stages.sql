-- v23 — Editable pipeline stages (HubSpot-style opportunities board).
--
-- Until now a deal's stage was a fixed text value (lead/qualified/…/won/lost).
-- This adds a per-workspace, ordered, colored, EDITABLE set of stages, and points
-- each deal at one. The board renders a column per stage with a count + value sum,
-- and a stage can be renamed/recolored/reordered/added/removed by the user.
--
-- Backward compatible: crm_deals.stage (text) stays and keeps driving status/score;
-- stage_id is the new source of truth for the board. Existing deals are mapped to
-- the seeded default stage that matches their old text stage (legacy_key).

-- ── 1) The stages table ──────────────────────────────────────────────────────
create table if not exists public.crm_stages (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.crm_workspaces(id) on delete cascade,
  name         text not null,
  color        text not null default '#94A3B8',
  position     integer not null default 0,
  is_won       boolean not null default false,
  is_lost      boolean not null default false,
  -- maps the seven seeded defaults back to the old text stage, so existing deals
  -- can be backfilled. null for user-created stages.
  legacy_key   text,
  created_at   timestamptz not null default now()
);
create index if not exists crm_stages_ws_pos on public.crm_stages(workspace_id, position);

-- ── 2) Deals point at a stage ────────────────────────────────────────────────
alter table public.crm_deals add column if not exists stage_id uuid
  references public.crm_stages(id) on delete set null;
create index if not exists crm_deals_stage_id on public.crm_deals(stage_id);

-- ── 3) RLS — same workspace-role pattern as every other crm_* table (v20) ─────
alter table public.crm_stages enable row level security;
drop policy if exists "crm_stages read"   on public.crm_stages;
drop policy if exists "crm_stages insert" on public.crm_stages;
drop policy if exists "crm_stages update" on public.crm_stages;
drop policy if exists "crm_stages delete" on public.crm_stages;
create policy "crm_stages read" on public.crm_stages for select
  using (public.crm_role(workspace_id) is not null);
create policy "crm_stages insert" on public.crm_stages for insert
  with check (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
create policy "crm_stages update" on public.crm_stages for update
  using (public.crm_role(workspace_id) in ('admin','agency_admin','member'))
  with check (public.crm_role(workspace_id) in ('admin','agency_admin','member'));
create policy "crm_stages delete" on public.crm_stages for delete
  using (public.crm_role(workspace_id) in ('admin','agency_admin'));

-- ── 4) Seed the default stages for every existing workspace ──────────────────
-- Soft, distinct lane colors (emerald/purple house palette + supporting hues).
insert into public.crm_stages (workspace_id, name, color, position, is_won, is_lost, legacy_key)
select w.id, d.name, d.color, d.position, d.is_won, d.is_lost, d.legacy_key
from public.crm_workspaces w
cross join (values
  ('לידים חדשים',   '#F43F5E', 0, false, false, 'lead'),
  ('בטיפול',        '#F59E0B', 1, false, false, 'qualified'),
  ('פגישה',         '#38BDF8', 2, false, false, 'meeting'),
  ('הצעת מחיר',     '#7C3AED', 3, false, false, 'proposal'),
  ('משא ומתן',      '#FB923C', 4, false, false, 'negotiation'),
  ('נסגר בהצלחה',   '#10B981', 5, true,  false, 'won'),
  ('אבוד',          '#94A3B8', 6, false, true,  'lost')
) as d(name, color, position, is_won, is_lost, legacy_key)
where not exists (
  select 1 from public.crm_stages s where s.workspace_id = w.id
);

-- ── 5) Backfill existing deals to the stage matching their old text stage ────
update public.crm_deals d
set stage_id = s.id
from public.crm_stages s
where s.workspace_id = d.workspace_id
  and s.legacy_key = d.stage
  and d.stage_id is null;

-- Any deal whose text stage didn't match a default lands in the first column.
update public.crm_deals d
set stage_id = (
  select s.id from public.crm_stages s
  where s.workspace_id = d.workspace_id
  order by s.position asc limit 1
)
where d.stage_id is null;
