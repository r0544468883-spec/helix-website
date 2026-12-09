# Design: crm-drawer-single-roundtrip

## Context

See proposal.md, "Why", for the measured times. The current route, `helix-crm/app/api/crm/contacts/[id]/route.ts`, does three things in a row:

1. `supabase.auth.getUser()`. This is always a request to Supabase Auth. The middleware skips `/api`, so it is the only Auth call.
2. `getWorkspace()` (`lib/crm-workspace.ts`).
   - With the `helix_active_ws` cookie, it calls `accessRole()` through the service-role client. That is a membership read, then a parent-workspace read, then a parent-membership read, each awaited.
   - Without the cookie, it makes one membership read through the user's client.
   - Steps 3 and 4 claim an invite or create a workspace. A user who reaches the drawer already has a workspace, so the drawer never needs them.
3. `loadDrawerContact()` (`lib/crm-drawer-data.ts`, before this change): five PostgREST reads in one `Promise.all`, each filtered by `workspace_id`, then formatting in TypeScript.

Facts these decisions rest on, checked on 2026-12-09:

- **Signing keys:** the project signs access tokens with **ES256** (`/auth/v1/.well-known/jwks.json` lists one EC P-256 key).
- **Local verification:** the installed `@supabase/auth-js` 2.110 `getClaims()` verifies an asymmetric token with WebCrypto against a JWKS it caches in a module-level map (`GLOBAL_JWKS`) for 10 minutes. It falls back to `getUser()` only for HS* tokens.
- **Refresh:** `getClaims()` first calls `getSession()`. That refreshes an access token that is about to expire, and writes the new cookies through the server client's `setAll`. A Route Handler can set cookies.
- **RLS:** every CRM table has the v20 read policy `crm_role(workspace_id) is not null`. `crm_role` is `security definer stable`, and it mirrors `accessRole()`: direct membership first, then admin or agency_admin of the parent.
- **Membership reads:** `crm_members` rows are readable by their own user through the user's client. `getWorkspace` step 2 already relies on this.
- **Region:** the Supabase project's region could not be read from here (the Supabase connector refused `get_project`). Task 1.1 measures it.

## Goals / Non-Goals

**Goals:**
- Exactly one call to the database per drawer request, on the normal path.
- No call to Supabase Auth per request, on the normal path.
- Workspace resolution in the drawer that matches `getWorkspace()` steps 1 and 2, in the same order.
- The route's HTTP contract and the `DrawerContact` shape stay the same, so no client file changes.

**Non-Goals:**
- Changing `getWorkspace()` or any other route that uses it.
- Changing RLS policies or `crm_role()`.

## Decisions

### 1. One SQL function returns the whole drawer as JSON

The new function is `public.crm_drawer_contact(p_contact uuid, p_active_ws uuid default null) returns jsonb`, written in `language sql`, `stable`, with `set search_path = public, pg_temp`.

It returns `null` when no workspace resolves or the contact is not in it. Otherwise it returns:

```
{ ws, contact: {...row, company_name}, deals: [...], activities: [... up to 50],
  last_status_at, tasks: [... up to 50 open, due_date asc nulls last, created_at asc] }
```

Each part copies today's queries exactly:
- **Columns:** the same as today.
- **Order:** the same as today.
- **Limits:** 50 activities and 50 tasks.
- **Status filter:** a status change counts only when it was written by a signed-in user (`type = 'status' and owner_id is not null`).
- **Shape:** arrays are built with `coalesce(jsonb_agg(...), '[]')`, so an empty list is `[]`, never `null`.

`lib/crm-drawer-data.ts` keeps all formatting: relative days, dates in Israel, score tier and signals, overdue. It becomes `mapDrawerContact(json, locale, never)`. Moving that formatting into SQL would duplicate the home rows' formulas, and the spec requires the two to say the same thing.

*Rejected: a Postgres view, or PostgREST embedding (`crm_contacts?select=*,crm_deals(*),...`).* Embedding can't express "the newest status move by a signed-in user", and it can't express the two limits per child. A view can't take the active workspace as a parameter.

*Rejected: keeping five reads and reusing one HTTP connection.* That would still be at least 1 round trip per read, unless they were pipelined. PostgREST over HTTP/1.1 from `fetch` gives no guarantee of that.

### 2. `security invoker`, not `security definer`

The function runs as the caller, so the v20 RLS read policy still applies to every row it reads. RLS stays the backstop, as `helix-crm/CLAUDE.md` asks. The explicit `workspace_id = ws` filters stay as the real filter.

What it costs:
- `crm_role(workspace_id)` is evaluated per row. For one contact that is at most about 50 + 50 + 20 + 2 rows, and each `crm_role` call is two indexed lookups.
- Task 2.3 measures the cost with `explain (analyze, buffers)` on the biggest contact.
- If that measurement shows more than 50 ms of execution time spent in policy checks, the fallback is `security definer`. The function would then check `crm_role(ws) is not null` once at the top and keep every `workspace_id = ws` filter. That switch needs a design note and Eran's sign-off, because it removes the backstop for this function.

*Rejected for now: definer from the start.* It is faster on paper, but it turns one missing `workspace_id` filter into a data leak between tenants, and we don't yet know whether the faster path is needed.

### 3. The workspace is resolved in the same call

```
ws := case when p_active_ws is not null and crm_role(p_active_ws) is not null
           then p_active_ws
           else (select workspace_id from crm_members
                  where user_id = auth.uid() order by created_at limit 1) end
```

This is `getWorkspace()` steps 1 and 2 in the same order, and `crm_role` gives the same precedence as `accessRole()`.

The route reads the `helix_active_ws` cookie and passes it to the function only if it matches `UUID_RE`. A malformed cookie is passed as `null`, so it never reaches Postgres as a uuid cast error.

Steps 3 and 4 (claiming an invite, creating a workspace) are deliberately not repeated: the spec says a drawer read must never write. A user without a workspace gets `null`, and the route answers 404, which is today's behavior.

*Rejected: caching the workspace in a cookie or in memory.* It would go stale when a member is removed. And `crm_role` costs microseconds inside the query anyway.

### 4. `getClaims()` replaces `getUser()`, in this route only

- The route uses `claims.sub` as the user id. The function itself relies on `auth.uid()`, which PostgREST takes from the same JWT, so the id never travels as a parameter.
- With no claims, or an error, the route answers 401 `auth`, as today.
- An expired access token is refreshed inside `getClaims()` by `getSession()` (one Auth round trip, on that request only). The spec allows that request up to 800 ms.

What we give up: a session that was revoked on the server (signed out elsewhere, user deleted) stays readable until its access token expires, up to 1 hour.
- This route is read-only, and RLS still runs as that JWT, so the user sees only what their token already allows.
- Every page and write in the CRM still goes through `getUser()` in the middleware or in its server action.

*Rejected: verifying the JWT ourselves with `jose`.* That adds a dependency, and the installed SDK already does the same thing.

### 5. Server-Timing

The header becomes `auth;dur=…, db;dur=…, map;dur=…`, so the 400 ms requirement can be read straight off the network panel.

A 400 response for a malformed id returns before any timer, so there is no `db` entry, which the spec checks.

### 6. The migration includes v28's indexes

`migration-v29-drawer-rpc.sql`:
- Re-creates `crm_deals_contact_idx` and `crm_tasks_contact_idx` with `if not exists`. It does not matter whether v28 was ever run; v28 was not confirmed as run on 2026-12-09.
- Creates the function.
- Revokes `execute` from `public` and `anon`, and grants it to `authenticated`.
- Ends with a self-check that selects the function from `pg_proc` and raises if it is missing.

It is wrapped in `begin; … commit;`.

## Risks / Trade-offs

- **[Risk] The code deploys before the migration.** → `rpc` returns PGRST202 (function not found), the route answers 500, and the drawer shows its retry message. The list keeps working. Mitigation: task order. The migration is applied and verified with the `pg_proc` query before deploy (tasks 2.4 and 4.1).
- **[Risk] RLS cost per row under invoker is higher than expected.** → Measured in task 2.3. The fallback to definer is described in Decision 2 and needs sign-off.
- **[Risk] The Supabase project is far from europe-west4, so even one round trip is slow.** → Task 1.1 measures it. If one `select 1` from the backend takes over 150 ms, the design records that 400 ms may not be reachable without moving the project, and the decision to move goes to Eran. This change does not move it.
- **[Trade-off] A revoked session can read drawer contents for up to an hour.** → Accepted for a read-only route. Decision 4 explains why.
- **[Risk] The JSON shape drifts from `DrawerContact`.** → The mapper is typed against `DrawerContact`, and `tsc` fails on a missing field. Task 3.3 compares the old and new route's JSON for the same contact, field by field, before the old path is deleted.
- **[Risk] The first request on a new instance fetches the JWKS** (one Auth round trip), and again every 10 minutes. → Accepted: 1 request in many, and inside the 1-in-10 slack the spec allows.

## Migration Plan

1. Eran runs `helix-crm/supabase/migration-v29-drawer-rpc.sql` in the SQL editor of `rymrafskckljgirrejqu`, the CRM project and not the website's. Then he runs the check query from task 2.4.
2. Deploy `firebase deploy --only apphosting:helix-crm --project helix-fc9de` from a branch that has `crm-drawer-fast-open` and the `publicOrigin` fix (`grep -l publicOrigin helix-crm/app/auth/callback/route.ts`). The fix is currently missing from master.
3. **Rollback:** redeploy the previous commit. The function can stay, because nothing else calls it. To remove it: `drop function public.crm_drawer_contact(uuid, uuid);`.

## Open Questions

- Which region the Supabase project is in. This decides only whether the design adds a note recommending a move, not the approach.

## Measurements

### 1.1 Where the database is (2026-12-09)

**The Supabase project `rymrafskckljgirrejqu` is in AWS `ap-southeast-1`, Singapore.**

How this was established:
- `db.rymrafskckljgirrejqu.supabase.co` resolves to `2406:da18:1691:a201::8a5a` (via DNS-over-HTTPS).
- AWS's published `ip-ranges.json` puts that address in `ap-southeast-1` (EC2).
- The Supabase connector refused `get_project`, so this is the address and not the dashboard. Eran can confirm it under Project Settings → General.

The App Hosting backend is in `europe-west4`, the Netherlands, so every database call crosses from Europe to Singapore and back.

| Path | Round trip, warm connection | Source |
|---|---|---|
| Backend (europe-west4) → Supabase | 184 ms at the lowest; about 190 ms is typical | Production `Server-Timing` on 4 requests, 2026-12-09: `auth` 184-546 ms, `ws` 184-528 ms. Each is one call or a chain of calls, so the low end is one round trip. There was no separate 5-call median: the per-lap values were not kept |
| Israel → Supabase REST that reaches Postgres | 229-283 ms (4 warm calls); 1125 ms for the first, with a new connection | `curl` with the anon key on one connection, 6 calls |
| Israel → Supabase Auth `/health` | 67-87 ms | It does not reach the project's region the same way, so it is not representative |

**What this means for the change:**
- One database call from the backend cannot cost less than about 190 ms. The 400 ms limit in the spec is reachable with exactly one call on a warm connection, with about 200 ms left for the query and the mapping. It is not reachable with two calls in a row. Decision 4 (no Auth call) is therefore required, not an optimization.
- The same 190 ms applies to every sequential Supabase call in every CRM page and server action. It is the main reason the CRM as a whole feels slow, not only the drawer.

**Decision for Eran (not part of this change):** move the Supabase project to an EU region (for example `eu-central-1`, Frankfurt, a few ms from europe-west4), or move the backend to `asia-southeast1`. Moving the database would cut each call from ~190 ms to roughly 10-20 ms across the whole CRM. Supabase has no in-place region change, so it is a new project plus a dump and restore, a change of keys in `apphosting.yaml`, and new Auth URLs. This change doesn't depend on that move, and it stays correct after a move.

## Verification

Measured 2026-12-09 on `https://crm.helix.co.il/he/dashboard/crm`, after Eran applied v29 and commit `73485f8` was deployed. Signed in as Eran, in Chrome.

**The migration is in place.**
- An anon `POST /rest/v1/rpc/crm_drawer_contact` answers `42501 permission denied for function crm_drawer_contact`, while a made-up function name answers `PGRST202`. So the function exists and anon is refused.
- The migration's own self-check (security invoker) runs inside the same transaction, so the indexes were committed with it.

**Old route against new route (task 3.3).** Before the deploy, the old route's JSON for all 35 contacts in the list was saved in the browser. After the deploy, the new route's JSON for the same 35 was compared with it, keys sorted: **35 of 35 identical, all 200.** The production data is thin: at most 2 activities per contact, and no deals or open tasks. So ordering and limits are proven by the local PGlite run (task 2.1), not by this comparison.

**Server time (spec: at least 9 of 10 under 400 ms).** `Server-Timing` total (`auth` + `db` + `map`) for 35 requests in a row:

`1088 413 245 297 247 283 252 377 217 374 | 722 266 257 267 342 246 208 337 211 281 | 246 581 210 207 272 219 302 347 216 212 | 209 215 200 205 219`

- 31 of 35 were under 400 ms; the typical total is 200-280 ms. Before this change it was 937-1689 ms.
- `db` alone was 196-719 ms, typically about 210-280. One round trip is about 190 ms, so the query, RLS and mapping together cost tens of ms. Task 2.3's `explain analyze` was not needed to decide that invoker is fast enough.
- By window of 10:
  - Requests 1-10: 8 of 10. This window is right after the deploy, and the first request (1088 ms) includes a fresh instance, the JWKS fetch and a new connection.
  - Requests 11-20: 9 of 10.
  - Requests 21-30: 9 of 10.
  - Requests 31-35: 5 of 5.

**Click to full contents (`crm-drawer-fast-open`, "Contents arrive within a second").** Five real clicks in the list, timed from the click until the skeleton is gone and the drawer's deals heading is on screen: **576, 392, 491, 404, 845 ms. 5 of 5 under 1 s** (before: 1 of 5). The polling itself adds a little to each figure.

**Copied address (`crm-drawer-fast-open`, "A copied address reopens the same contact"): still fails sometimes.** The request itself took 392-433 ms. But the provider only starts it once the page's JavaScript is running, and that comes 0 to 1.2 s after the list has painted:

| Run | List painted | Request starts | Contents painted | After the list |
|---|---|---|---|---|
| 1 | ~1964 ms (FCP) | 3697 ms | ~4089 ms | ~2.1 s; the list's paint time is uncertain, so this run is not counted |
| 2 | ~4612 ms | 4571 ms | 5064 ms | ~0.45 s, pass |
| 3 | ~2388 ms | 3275 ms | 3704 ms | ~1.3 s, fail |

What is left is hydration, not the database. A fix would start the request together with the HTML. For example, the page could emit a `<link rel="preload" as="fetch">` for a `?c=` on the first load. That is outside this change.

**Other scenarios.**
- Signed out: `GET /api/crm/contacts/<id>` → 401 `{"error":"auth"}`.
- `abc` → 400, and `Server-Timing` has no `db` entry: only App Hosting's own entry is there.

**Not verified on production:**
- **The agency switch to a client workspace:** Eran's account had no `helix_active_ws` cookie, and switching would change his state. The local PGlite checks cover it.
- **An expired access token (the 800 ms case):** this needs a session older than an hour.
- **The database being unreachable.**
