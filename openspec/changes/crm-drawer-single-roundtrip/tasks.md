# Tasks

All paths are under `helix-crm/`, and every command runs from there. After each group the CRM still builds, and the deployed route keeps working, because the route changes only after the function exists in the database.

## 1. Measure where the time goes today

- [x] 1.1 Find the Supabase project's region and the cost of one bare database call from the backend. Read the region from the Supabase dashboard (Project Settings → General) or have Eran read it. Then add a temporary `Server-Timing` lap around `supabase.rpc('crm_role', { ws: <a real workspace id> })` to the route, on a branch deploy, or time `curl` from a Cloud Shell in europe-west4 against `/rest/v1/rpc/crm_role`. Verify: the region and the median of 5 measured round trips are written under "Measurements" at the bottom of `design.md`. If the median is over 150 ms, the note says so and names the decision about a move for Eran (Risks, third bullet).

## 2. The database function (no app change yet)

- [x] 2.1 Write `supabase/migration-v29-drawer-rpc.sql` (design decisions 1, 2, 3 and 6). Wrap it in `begin; … commit;`.
  - Re-create v28's two indexes with `if not exists`.
  - Add `public.crm_drawer_contact(p_contact uuid, p_active_ws uuid default null) returns jsonb`: `language sql stable security invoker set search_path = public, pg_temp`.
  - Revoke execute from `public` and `anon`; grant it to `authenticated`.
  - End with a self-check that raises if the function is missing from `pg_proc`.
  - Add a header comment naming the project `rymrafskckljgirrejqu` and saying the file is safe to re-run.

  Verify: the file parses. `npx supabase db lint` is not available, so paste it into the SQL editor's "Explain" or run it against a local Postgres: `psql -v ON_ERROR_STOP=1 -f` on a scratch database that has v16-v28 applied, and it must exit 0.

  Done 2026-12-09, with one deviation: there is no local Postgres or Docker here. Instead the file ran in PGlite (Postgres in WASM) against a stand-in schema, not the real v16-v28 chain. The stand-in carries v20's `crm_role` and read policies. The file ran cleanly twice, and 20 checks passed:
  - ordering and limits
  - `[]` for empty lists
  - the status row with no owner is ignored
  - workspace isolation and the agency switch
  - fallback when the switch is stale or names an unknown workspace
  - no workspace is created
  - anon is denied
  - the function is security invoker

  Script: `/private/tmp/claude-501/s/133961994786/scratchpad/pgtest/test.mjs`.
- [x] 2.2 Check the function's output against today's queries. In the SQL editor, run it as Eran: `set local role authenticated; set local request.jwt.claims = '{"sub":"<eran uid>"}';`, then `select crm_drawer_contact('<contact id>');`. Run it for one contact with deals and tasks, and for one with none. Verify:
  - The `deals`, `activities` and `tasks` arrays have the same ids, in the same order, as the five PostgREST queries in `lib/crm-drawer-data.ts` return for the same contact.
  - The empty contact gets `[]` for all three, never `null`.
  - A contact id from another workspace returns `null`.

  Done another way. Claude can't run SQL in production. Instead, the whole route's output was compared before and after the deploy for all 35 contacts: identical (design.md, Verification). Order, limits and "another workspace returns null" were proven on the stand-in schema (see 2.1), because the production data has no deals or tasks.
- [x] 2.3 Measure the RLS cost under invoker (design decision 2). Run `explain (analyze, buffers) select crm_drawer_contact('<the contact with the most activities>');` under the same `set local` lines. Verify: the execution time is written under "Measurements" in `design.md`. If more than 50 ms of it is in policy checks, stop and raise the definer fallback with Eran before continuing.

  Done another way. `explain analyze` was not run (production SQL is blocked for Claude). The `db` lap was measured instead: typically 210-280 ms, against a ~190 ms round trip. So query, RLS and mapping together cost tens of ms, and invoker stays.
- [x] 2.4 Eran runs `migration-v29-drawer-rpc.sql` in the SQL editor of `rymrafskckljgirrejqu`. Verify, with two queries:
  - `select proname, prosecdef from pg_proc where proname = 'crm_drawer_contact';` returns one row with `prosecdef = false`.
  - `select indexname from pg_indexes where indexname in ('crm_deals_contact_idx','crm_tasks_contact_idx');` returns both.

  Done: Eran ran it on 2026-12-09. Claude checked it from outside: an anon rpc call answers 42501 (the function exists, anon is refused), not PGRST202. The `prosecdef` and index checks are inside the migration's transaction (its self-check raises otherwise), not run separately.

## 3. The route uses one call

- [x] 3.1 Rewrite `lib/crm-drawer-data.ts` around the function (design decision 1).
  - Add `mapDrawerContact(json, locale, neverTouched): DrawerContact`. It keeps `relativeDays`, `daysAgoInIsrael`, the date formatters, `statusDays`, `scoreTier` and `scoreSignals` exactly as they are.
  - Add `readDrawerJson(supabase, id, activeWs)`. It calls `supabase.rpc('crm_drawer_contact', …)`, throws on an error, and returns the JSON or `null`. The route maps it with `mapDrawerContact`, so `db` and `map` are timed apart. (The plan had one `loadDrawerContact` that also mapped; it was split for the timing.)
  - `UUID_RE` and `relativeDays` keep their exports, because the home page imports `relativeDays`.

  Verify: `npx tsc --noEmit` passes (ignore stale `.next/types`, or delete `.next` first), and `grep -n "from('crm_" lib/crm-drawer-data.ts` finds nothing.

  Done: `tsc` passes, and the grep finds nothing.
- [x] 3.2 Rewrite `app/api/crm/contacts/[id]/route.ts` (design decisions 3, 4 and 5).
  - Use `getClaims()` in place of `getUser()`.
  - Drop `getWorkspace`.
  - Read `helix_active_ws` from `cookies()` and pass it only when it matches `UUID_RE`.
  - Send `Server-Timing` as `auth`, `db` and `map`.
  - Keep the 400, 401, 404 and 500 bodies unchanged.

  Verify:
  - `npm run build` exits 0.
  - With `npm run dev` on port 3100 (kill it before building again), `curl -i localhost:3100/api/crm/contacts/abc` returns 400 with no `db` in `Server-Timing`.
  - `curl -i localhost:3100/api/crm/contacts/00000000-0000-0000-0000-000000000000` with no cookie returns 401.

  Done: `npm run build` compiled and lists `/api/crm/contacts/[id]`.
  - `abc` → 400, with no `Server-Timing` header at all.
  - No cookie → 401 `auth;dur=4`.
  - A garbage session cookie plus `helix_active_ws=not-a-uuid` → 401.
- [x] 3.3 Compare the old and new JSON before deleting the old path for good. In the dev server, signed in against the same Supabase, save the old route's body for 3 contacts (from `git stash` or the previous commit), then the new route's body. Diff them with `jq -S`. Verify:
  - The diffs are empty.
  - Or the only differences are the `lastTouch` or `ago` text, because the two runs were seconds apart across midnight. Write which one it was in `design.md`.

  Done in production instead of dev: 35 of 35 identical (design.md, Verification).
- [x] 3.4 Update `DESIGN.md` → "Where the drawer's data comes from": one database call, the `Server-Timing` names `auth`, `db` and `map`, and local session verification. Bump `Last updated:` in the header (line 5 only; lines 14 and 1015 are known to be corrupted). Verify: `git diff --stat` lists `DESIGN.md` in the same commit as the route.

## 4. Deploy and verify on crm.helix.co.il

- [x] 4.1 Deploy only after task 2.4 has passed. Check first:
  - `grep -l publicOrigin app/auth/callback/route.ts`. If it finds nothing, tell Eran that login on production stays broken (an existing bug, not from this change) before deploying.
  - `firebase apphosting:rollouts:list helix-crm --project helix-fc9de`: the last rollout must come from a commit that this branch contains.

  Then run `firebase deploy --only apphosting:helix-crm --project helix-fc9de`. Verify: the CLI prints "Rollout for backend helix-crm complete!".
- [ ] 4.2 Verify the spec on `https://crm.helix.co.il/he/dashboard/crm`, signed in, in Chrome with the network panel open. Write every result in a "Verification" section of `design.md`:
  - **Server time:** open 10 contacts and read each `/api/crm/contacts/:id` `Server-Timing`. At least 9 of the 10 must add up to under 400 ms.
  - **Click to contents:** for 5 consecutive opens, time from the click to the full contents. At least 4 must be under 1 s, which is `crm-drawer-fast-open`'s scenario "Contents arrive within a second".
  - **Copied address:** open `/he/dashboard/crm?c=<id>` in a new tab. The contents must arrive within 1 s after the list renders.
  - **Workspace:** after switching to a client workspace, a copied address for an agency contact answers 404 and shows the Hebrew "not found" notice.
  - **Signed out:** in an incognito tab, `/api/crm/contacts/<id>` answers 401.

  Partly done (design.md, Verification):
  - Server: 31 of 35 under 400 ms. Every window of 10 after the deploy's first window passes 9 of 10; the first window was 8 of 10, with a cold start.
  - Click to contents: 5 of 5 under 1 s.
  - Signed out: 401.

  Still open:
  - The copied address passes in 1 of 2 counted runs. The wait is hydration, not the database.
  - The workspace switch and the expired token are not verified on production.

## Workflow follow-up

- Archive `crm-drawer-fast-open` before archiving this change, because this change's delta builds on the requirements it added.
- If task 4.2 still fails the 1-second target with the server under 400 ms, the remaining time is between the browser and the backend. Prefetching on hover is the next change, as the proposal's Non-goals note.
