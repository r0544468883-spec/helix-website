# Design: open a contact in the CRM without reloading the home screen

## Context

See proposal.md for the motivation. The current state, as it is in the code:

- `helix-crm/app/[locale]/(crm)/dashboard/crm/page.tsx` is a `force-dynamic` server component. It reads `searchParams.c` and builds the whole home screen. When `c` is set, it also builds the drawer's `DrawerContact`. All of these run one after another: Auth `getUser` → `getWorkspace` (1-3 queries) → the list batch (contacts with `count: 'exact'`, deals, companies, tasks) → the contact → the contact's batch (deals, activities, last status move, open tasks) → `listAccessibleWorkspaces` (2-3 queries). Before all of that, the middleware makes its own Auth `getUser` call.
- `CrmContactDrawer` is a client component. It opens when its `contact` prop becomes non-null, so it opens only once the whole page has come back.
- Rows in `CrmContactList` are `<Link href="?c=<id>">`. They prefetch whatever is in view, and every prefetch goes through the middleware's Auth call. The deal board, the tasks screen, the dashboard, the stalled list and the command bar all link to `/dashboard/crm?c=<id>` too.
- Edits in the drawer are server actions in `app/crm-actions.ts` that end in `revalidatePath`. The client then refetches the current route, and that is how the drawer gets fresh data today. `useStatusChange` already knows how to receive fresher data for the same person without losing a save that is still in flight.
- The middleware skips `/api/*`, so a route handler there makes one Auth call, not two.
- Next is `^15.1`. Native `history.pushState` / `replaceState` are wired into the App Router (since 14.1): `useSearchParams` follows them, and no server request is made.

## Goals / Non-Goals

**Goals:**
- The click-to-header time does not depend on the network.
- The click-to-contents time depends on 3-5 round trips (Auth, workspace, one parallel batch), not 7-11, and it never includes the list.
- One place, and only one, decides whether a contact belongs to the caller's workspace for the drawer.

**Non-Goals:**
- Making the edits themselves faster. A server action still refreshes the home route after it saves.
- Caching contacts on the client between opens.
- The full contact page `/dashboard/crm/[id]`, which keeps its own queries.

## Decisions

### 1. The drawer reads its contents from a `GET` route handler

`GET /api/crm/contacts/[id]?locale=he` returns the `DrawerContact` JSON, or `{ error }` with 400 / 401 / 404 / 500. It sends `Cache-Control: no-store` and a `Server-Timing` header (`auth`, `ws`, `data`), so the 1-second target can be checked from the DevTools network panel without extra tooling.

Alternatives rejected:
- **A server action for the read.** The App Router runs server actions one at a time per client. A drawer read would wait behind a slow email send, and the reverse. Actions are also POST-only and built for mutations.
- **Intercepting + parallel routes (`@drawer/(.)…`).** These change the URL shape away from `?c=<id>`, which the spec keeps. They also collide with the existing `/dashboard/crm/[id]` full page, and they are fragile under the `[locale]` segment.
- **Keep the server render and stream the drawer behind `<Suspense>`.** This still rebuilds the whole home screen on every click. It only hides part of the wait.

### 2. One loader, moved out of the page

`lib/crm-drawer-data.ts` exports `loadDrawerContact(supabase, workspaceId, id, locale)`. The code is moved from `page.tsx`, and that is now the only place the drawer's data is built. It runs the contact row and the four related reads in **one** `Promise.all`. Every read filters on `workspace_id`, so if the contact is not in the workspace, the related reads come back empty and the loader returns "not found". That saves the round trip the page spends today on fetching the contact before its relations. The date words (`added`, `lastTouch`, `statusDays`, task due text) are still computed on the server, with the same helpers, so the drawer and the row agree.

The route handler does: UUID check → `createClient` → `getUser` (401 if none) → `getWorkspace` → `loadDrawerContact`.

### 3. The URL is updated by native history, and the drawer follows `useSearchParams`

- **Open:** `history.pushState(null, '', '?c=<id>')`.
- **Close:** `history.replaceState` without `c`. Today's close uses replace so that back does not reopen the drawer, and that stays.
- **Back / forward:** `useSearchParams()` changes, and the drawer follows.
- **A deep link, or arriving from another screen:** the page renders the list, the drawer sees `c` on mount and fetches.

The page stops reading `c` altogether. A server action's refresh of the current route therefore re-renders only the list, and it can never fight the drawer.

Alternative rejected: `router.push('?c=…')`. That is exactly the server round trip we are removing.

### 4. The header comes from data the page already sent

The home page already serializes the 200 list contacts. A small client provider (`CrmDrawerProvider`) wraps the page's client parts. It gets a preview map `id → { full_name, status, role_title, company }` built from that list, plus an `openContact(id)` function. Row links and deal-board person links call `openContact` on a plain left click: no modifier key, so a middle-click or Cmd-click still opens a new tab through the real `href`. Those links also get `prefetch={false}`.

When `c` is in the preview map, the drawer opens at once with the header filled. When it is not (a contact beyond the 200 cap, or an id from another workspace), the drawer stays closed until the reply arrives. That way a "not found" contact never flashes a drawer.

Alternative rejected: passing the preview through the click itself. That leaves back/forward and the deal board with no header, while the map covers every way in.

### 5. Fetch lifecycle: one request per selection, stale replies dropped

The states are `idle | loading | ready | error(network | timeout | auth)`. "Not found" is not a state: it closes the drawer, strips `c` with `replaceState`, and sets the "contact not found" notice in the provider, which renders it above the list.

Each selection creates its own `AbortController`, combined with a 10s `AbortSignal.timeout`. A new selection or a close aborts the previous request. A reply is applied only if its id still equals the current `c`. That is the second guard, for a reply that is already being parsed.

A malformed id is rejected on the client before any fetch: no drawer, no notice, the page stays at HTTP 200.

### 6. Refresh after an edit: `reload()` without a loading veil

The provider exposes `reload()`. It refetches the current contact and keeps showing the current contents while it waits. If it fails, a one-line Hebrew "may be out of date" message with a retry appears under the header. The drawer's children (action row, `CrmNextStep`, `CrmDrawerDeals`, `CrmContactDetails`, the status control) call `reload()` after their action resolves `ok`. The actions' existing `revalidatePath` calls stay, so the list row still updates.

`useStatusChange` already ignores fresher data while a save is pending, so a `reload()` that races a status change cannot undo it on screen.

Added during implementation: `onUndone` fires *before* the undo is stored, so a reload there would read the old timeline. `useStatusChange` gained an optional `onStored`, called after an undo, a decline reason or a return date is stored, and the drawer reloads from it. The full contact page (`CrmContactPanel`) does not pass it, so nothing changes there.

### 7. The home page loses its waterfall tail

`listAccessibleWorkspaces` moves into the existing `Promise.all`. The `contactViewsData` read for the board view joins it too. The drawer block and `drawerMissing` leave the page.

### 8. Indexes, not RLS, in this change

`helix-crm/supabase/migration-v28-drawer-indexes.sql`:
- `crm_deals (contact_id, created_at desc)`
- `crm_tasks (contact_id, status, due_date)`

`crm_activities (contact_id, created_at desc)` already exists (v13). Plain `create index if not exists`, not `concurrently`: the Supabase SQL editor runs a script in one transaction, and the tables are small enough that the brief write lock does not matter.

**Recorded follow-up, not done here:** every RLS policy calls `crm_role(workspace_id)` per row. That is a `security definer` function, so it is not inlined, and it runs two subqueries per row. The usual fix is to compare against a set computed once per statement (`workspace_id in (select public.crm_my_workspaces())`). It touches the security boundary of every table, so it gets its own change with its own tests.

## Risks / Trade-offs

- [The preview header and the fetched contents disagree for a moment, because another user changed the status in between] → the fetched contents replace the header when they arrive. The window is at most one round trip.
- [The route under `/api` misses the middleware's session refresh] → `getUser` in the route handler refreshes the token itself through `lib/supabase/server.ts`, which can set cookies in a route handler. A truly expired session returns 401, and the drawer shows the sign-in message.
- [Native `pushState` integration depends on Next's App Router behavior] → we are on `^15.1`, where it is stable and documented. The verification task checks back, forward and the copied link in the browser.
- [Edits still trigger a refresh of the whole home route through `revalidatePath`] → accepted. It runs after the save, the drawer no longer waits for it, and the list must update anyway.
- [A deep link now opens one round trip later than the first paint] → the spec bounds it at 1 second after the list renders. The list itself appears sooner than today, because the page no longer builds the drawer.
- [A new internal API route is a new attack surface] → it is read-only, needs a session, is scoped by `getWorkspace` like every other CRM read, and RLS is still the backstop. It never accepts a workspace id from the client.

## Migration Plan

1. Measure the baseline on crm.helix.co.il before any change (tasks.md, task 1).
2. Eran runs `migration-v28-drawer-indexes.sql` in the SQL editor of `rymrafskckljgirrejqu`. It is safe to run before the code ships, and safe to re-run.
3. Ship the code to the `helix-crm` App Hosting backend through the usual CRM deploy path. The website's static export and its App Hosting backend are not affected: the change lives entirely under `helix-crm/`, which the website build excludes.
4. **Rollback:** revert the commit and redeploy. The indexes can stay, since they only speed up reads.

## Baseline

Measured 2026-12-09 on `https://crm.helix.co.il/he/dashboard/crm`, signed in, Chrome on Eran's machine, before any code change. Five consecutive opens from the home list. The time is from the click until the contact's name is in the drawer header; `_rsc` is the duration of the home-page request that the click triggers.

| Open | Click → name in drawer | `_rsc` request |
|---|---|---|
| 1 | 3134 ms | 3100 ms |
| 2 | 2667 ms | 2637 ms |
| 3 | 2353 ms | 2331 ms |
| 4 | 1989 ms | 1970 ms |
| 5 | 2666 ms | 2642 ms |

- Practically the whole wait is that one server request, so the time goes to the server's waterfall and not to the browser.
- The loading skeleton (`loading.tsx`) did **not** appear in any of the five opens. The suspicion from the exploration is ruled out.
- Closing with the close control: one `_rsc` request of **2809 ms**, and the drawer only leaves after it returns, since it closes when `contact` becomes null.

## Verification

Measured 2026-12-09 on `https://crm.helix.co.il/he/dashboard/crm` after deploying commit `5d740b2` (rollout complete), signed in, the same Chrome as the baseline.

| Open | Name in header | Full contents | Request for `/api/crm/contacts/:id` |
|---|---|---|---|
| 1 | 18 ms | 2118 ms | 2086 ms |
| 2 | 15 ms | 2259 ms | 2233 ms |
| 3 | 13 ms | 1579 ms | 1559 ms |
| 4 | 8 ms | 1586 ms | 1565 ms |
| 5 | 16 ms | 987 ms | 961 ms |

Server-Timing on four more direct requests: `auth` 184-546 ms, `ws` 184-528 ms, `data` 508-568 ms; 937-1689 ms in total. One Supabase round trip from the europe-west4 backend costs about 190 ms. The parallel batch (`data`) costs 2-3 of them, likely because each parallel request opens its own connection.

**Passed:**
- The header within 100 ms (8-18 ms).
- No request for the home page on open (0 `_rsc` requests on opens 2-5; the 6 on open 1 are the page's own nav prefetches that were still in flight after load).
- Close: the URL clears immediately with 0 requests, and focus returns to the row.
- Back: closes with 0 `_rsc` requests.
- Forward: reopens the same contact with one contents request.

**Failed:**
- "Contents arrive within a second": 1 of 5, not 4 of 5.
- "A copied address reopens the same contact": the contents arrived 1979 ms after the list rendered, not within 1 s.

The remaining time is round trips to Supabase (Auth `getUser`, the workspace lookup, the batch), not the page.

**Not verified yet:**
- A→B before the reply arrives
- offline and retry
- an expired session
- a contact deleted meanwhile
- Supabase down
- opening from the tasks screen and the command palette
- 390px
- reduced motion
- mixed-direction header while loading
- a logged call showing in the timeline within 2 s
- edited details
- a failed re-read after an edit
