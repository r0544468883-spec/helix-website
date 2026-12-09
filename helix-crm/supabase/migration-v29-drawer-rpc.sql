-- v29 — the contact drawer in one database call.
--
-- The backend runs in europe-west4 and this project in ap-southeast-1, so every
-- call from the app costs about 190 ms. The drawer used to make five PostgREST
-- reads plus a workspace lookup; this function returns all of it in one call.
--
-- security invoker: it runs as the signed-in user, so the v20 read policies
-- (crm_role(workspace_id) is not null) still apply to every row it touches. The
-- workspace_id filters below are the real filter; RLS stays the backstop.
--
-- Workspace resolution is getWorkspace() steps 1-2 in lib/crm-workspace.ts:
-- the switched-to workspace if crm_role() still grants a role there, else the
-- caller's oldest membership. It never claims an invite or creates a workspace:
-- a read must not write.
--
-- Returns null when no workspace resolves or the contact is not in it.
--
-- Run in the Supabase SQL editor of rymrafskckljgirrejqu (the CRM project, not
-- the website's). Safe to re-run. Also creates v28's indexes, so it works
-- whether or not v28 was run.

begin;

create index if not exists crm_deals_contact_idx
  on public.crm_deals (contact_id, created_at desc);

create index if not exists crm_tasks_contact_idx
  on public.crm_tasks (contact_id, status, due_date);

create or replace function public.crm_drawer_contact(p_contact uuid, p_active_ws uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with ws as (
    select coalesce(
      (select p_active_ws
        where p_active_ws is not null and public.crm_role(p_active_ws) is not null),
      (select m.workspace_id from public.crm_members m
        where m.user_id = (select auth.uid())
        order by m.created_at asc
        limit 1)
    ) as id
  ),
  c as (
    select c.id, c.workspace_id, c.full_name, c.role_title, c.email, c.phone,
           c.linkedin_url, c.status, c.score, c.created_at, c.company_id, c.source,
           c.notes, c.last_activity_at, c.is_business,
           co.name as company_name
      from public.crm_contacts c
      join ws on c.workspace_id = ws.id
      left join public.crm_companies co on co.id = c.company_id
     where c.id = p_contact
  )
  select jsonb_build_object(
    'contact', to_jsonb(c) - 'workspace_id',
    'deals', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'title', d.title, 'value', d.value,
               'stage', d.stage, 'status', d.status)
             order by d.created_at desc)
        from public.crm_deals d
       where d.contact_id = c.id and d.workspace_id = c.workspace_id
    ), '[]'::jsonb),
    'activities', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'type', a.type, 'body', a.body, 'created_at', a.created_at)
             order by a.created_at desc)
        from (select id, type, body, created_at
                from public.crm_activities
               where contact_id = c.id and workspace_id = c.workspace_id
               order by created_at desc
               limit 50) a
    ), '[]'::jsonb),
    -- Only a status change a signed-in user wrote counts: the public API writes
    -- activities with no owner and any type.
    'last_status_at', (
      select s.created_at
        from public.crm_activities s
       where s.contact_id = c.id and s.workspace_id = c.workspace_id
         and s.type = 'status' and s.owner_id is not null
       order by s.created_at desc
       limit 1
    ),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'title', t.title, 'due_date', t.due_date)
             order by t.due_date asc nulls last, t.created_at asc)
        from (select id, title, due_date, created_at
                from public.crm_tasks
               where contact_id = c.id and workspace_id = c.workspace_id
                 and status = 'open'
               order by due_date asc nulls last, created_at asc
               limit 50) t
    ), '[]'::jsonb)
  )
  from c;
$$;

revoke execute on function public.crm_drawer_contact(uuid, uuid) from public, anon;
grant execute on function public.crm_drawer_contact(uuid, uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'crm_drawer_contact' and not p.prosecdef
  ) then
    raise exception 'v29: public.crm_drawer_contact is missing or is security definer';
  end if;
end $$;

commit;

-- Verify (not part of the migration):
-- select proname, prosecdef from pg_proc where proname = 'crm_drawer_contact';
--   → one row, prosecdef = false
-- select indexname from pg_indexes
--  where indexname in ('crm_deals_contact_idx','crm_tasks_contact_idx');
--   → both
