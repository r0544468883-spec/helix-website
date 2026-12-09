# Proposal: crm-drawer-single-roundtrip

## Why

A CRM user who clicks a contact on crm.helix.co.il sees the name at once, but waits 1.0 to 2.3 seconds for the timeline, deals and next step. `crm-drawer-fast-open` set a target of 1 second, in 4 of 5 opens and for a copied link. It met that target in 1 of 5 opens (measured 2026-12-09). The time is not spent in the page. It is spent in the route that serves the contents, `GET /api/crm/contacts/:id`, which makes 3 to 7 Supabase round trips one after another. From the europe-west4 backend, each round trip costs about 190 ms:

- `auth.getUser()`: 1 round trip to Supabase Auth.
- `getWorkspace()`: 1 round trip, or 2 to 3 when the agency "active workspace" cookie is set, because `accessRole` checks the membership and then the parent agency one after the other.
- The 5-read `Promise.all`: about 530 ms. That is 2 to 3 round trips, because each parallel request pays for its own connection.

This change cuts the request down to one database round trip, so the 1-second target in `crm-drawer-fast-open` can pass.

## What Changes

- **One database call for the drawer.** A new Postgres function reads the contact, its company name, deals, the last 50 activities, the newest status change and the open tasks, and returns them as one JSON value. It replaces the five PostgREST reads. It runs as the calling user (security invoker), so RLS stays the backstop.
- **The workspace is resolved inside that same call.** The function takes the active-workspace cookie value. It uses that workspace if `crm_role()` grants the caller a role there, and otherwise the caller's oldest membership, which is the same order as `getWorkspace()` steps 1 and 2. The route stops calling `getWorkspace()`. The drawer never creates a workspace or claims an invite: a user without a workspace gets the 404 they get today.
- **The session is verified locally.** The route uses `auth.getClaims()` in place of `auth.getUser()`. The project signs tokens with ES256, so the check runs against the cached public key and costs no round trip. An expired access token still refreshes through the cookie store, which costs one round trip only on that request.
- **The route keeps its contract.** The same URL, the same status codes (400 `invalid`, 401 `auth`, 404 `not_found`, 500 `failed`) and the same `{contact}` body, so `CrmDrawerProvider` and the drawer do not change. `Server-Timing` reports `auth` and `db` so the result can be read off the network panel.
- **A measurement of where the rest goes.** Record the Supabase project's region and the time of one call made from the backend. If the database is far from europe-west4, say so in the design, and leave moving it to a separate decision.
- **Migration `v29`** adds the function and grants it to `authenticated` only. It also creates v28's two indexes with `if not exists`, so it works whether or not v28 was run.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `crm-contact-drawer`: adds a time limit on the server for the drawer's contents, and states which workspace they come from when an agency user has switched to a client workspace (today's behavior, now written down). The 1-second scenarios added by `crm-drawer-fast-open` are this change's acceptance test. They are not restated here.

## Non-goals

- The home page's own load time (`/he/dashboard/crm`). Its reads are a separate change.
- Prefetching on hover or pointer-down. That might win another 100 to 200 ms, but only after the request itself is fast.
- Moving the Supabase project to another region, or moving the backend. This change only measures where the project is.
- Replacing `crm_role()` row by row in the RLS policies across the CRM.
- Any visible change to the drawer: no new text, layout or states.
- Other routes that call `getUser()` or `getWorkspace()`. They keep working as they are.

## Impact

- **Surface:** helix-crm only, including its Supabase project `rymrafskckljgirrejqu`. Nothing on the public site.
- **Code:**
  - `helix-crm/app/api/crm/contacts/[id]/route.ts`
  - `helix-crm/lib/crm-drawer-data.ts`, which becomes a mapper from the function's JSON to `DrawerContact`. The formatting stays in TypeScript.
- **Database:** `helix-crm/supabase/migration-v29-drawer-rpc.sql`, a new function `public.crm_drawer_contact(uuid, uuid)`. No new tables or columns. Eran runs it in the SQL editor, after v28.
- **Deploy:** the App Hosting backend `helix-crm` only. The migration has to be applied before the code deploys, otherwise the route answers 500 and the drawer shows its retry message.
- **Dependencies:** none new. `getClaims` is already in the installed `@supabase/auth-js` 2.110.
- **Order:** `crm-drawer-fast-open` must be archived before this change, because this change's delta builds on requirements that change added.
