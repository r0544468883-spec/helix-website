# Tasks

All paths are under `helix-crm/`. Every command runs from `helix-crm/`. Every group leaves the CRM building and deployable.

## 1. Baseline and indexes (no code path changes)

- [x] 1.1 Measure today's behavior on crm.helix.co.il before touching code. With the DevTools network panel open, open 5 different contacts from the home list. For each, record the duration of the `?c=…&_rsc=` request and whether the list flashes the loading skeleton. Verify: the 5 durations and the skeleton yes/no are written under a "Baseline" heading at the bottom of this change's `design.md`.
- [ ] 1.2 Add `supabase/migration-v28-drawer-indexes.sql` (design decision 8): `crm_deals (contact_id, created_at desc)` and `crm_tasks (contact_id, status, due_date)`, both `create index if not exists`, with a header comment that names the project `rymrafskckljgirrejqu` and says it is safe to re-run. Verify: after Eran runs it in the Supabase SQL editor, `select indexname from pg_indexes where tablename in ('crm_deals','crm_tasks') and indexdef like '%contact_id%';` returns both new index names.

## 2. One loader and one route on the server (no screen changes)

- [x] 2.1 Move the drawer's data building from `app/[locale]/(crm)/dashboard/crm/page.tsx` into `lib/crm-drawer-data.ts` as `loadDrawerContact(supabase, workspaceId, id, locale)` (design decision 2). The contact row and its four related reads go in one `Promise.all`, and the loader returns `null` when the contact row is missing. The page calls it in place of its inline block, so the behavior is unchanged. Verify: `npx tsc --noEmit` and `npm run build` exit 0, and `grep -n "crm_activities" "app/[locale]/(crm)/dashboard/crm/page.tsx"` finds nothing.
- [x] 2.2 Add `app/api/crm/contacts/[id]/route.ts`, a `GET` handler (design decision 1): a malformed id returns 400, no session returns 401, a contact outside the workspace returns 404, and success returns the `DrawerContact` JSON. It sends `Cache-Control: no-store` and `Server-Timing: auth;dur=…, ws;dur=…, data;dur=…`, and `export const dynamic = 'force-dynamic'`. Verify: `npm run build` exits 0. With `npm run dev`, `curl -i localhost:3100/api/crm/contacts/not-a-uuid` returns 400, and `curl -i localhost:3100/api/crm/contacts/00000000-0000-0000-0000-000000000000` without a cookie returns 401.

## 3. The drawer loads itself

- [x] 3.1 Add the new strings to `lib/i18n/he.ts` and `en.ts`: the loading label for assistive technology, the load-failed message, retry, the sign-in-again message and the "may be out of date" line. Hebrew is dugri and has no em-dash. Verify: `npx tsc --noEmit` passes, which proves both dictionaries carry every key.
- [x] 3.2 Add `components/CrmDrawerProvider.tsx` (design decisions 4 and 5). It holds the preview map, `openContact(id)` (`history.pushState`), `closeContact()` (`history.replaceState`) and the "not found" notice. It also runs the fetch lifecycle, driven by `useSearchParams().get('c')`: the UUID check, one `AbortController` per selection, a 10s `AbortSignal.timeout`, a reply applied only while its id is still current, and the states `idle | loading | ready | error(network|timeout|auth)`, with a 404 closing the drawer and setting the notice. Nothing uses it yet. Verify: `npx tsc --noEmit` and `npm run build` exit 0.
- [x] 3.3 Switch the drawer and the page over together. `CrmContactDrawer` takes its contact from the provider: the header from the preview while loading, a body skeleton with `aria-busy` and `motion-safe:animate-pulse`, and the error body with a retry control at least 44px tall. `page.tsx` stops reading `c`, drops the drawer block and `drawerMissing`, builds the preview map from its list, wraps its client parts in the provider, and moves `listAccessibleWorkspaces` and the saved-views read into its `Promise.all` (decision 7). In the same change, update `DESIGN.md` → "Contact drawer": where the data comes from, the loading and error states with their class strings, and a bumped `Last updated:`. Verify: `npm run build` exits 0, `grep -n "searchParams" "app/[locale]/(crm)/dashboard/crm/page.tsx"` shows only `view`, and `git diff --stat` lists `DESIGN.md`.
- [x] 3.4 Make the home screen's own links open in place. In `CrmContactList` and `CrmDealBoard`, a plain left click (no Ctrl, Cmd, Shift or Alt, and not a middle click) calls `openContact`. Every one of these links gets `prefetch={false}`. The drawer's close calls `closeContact()` and still returns focus to the `data-contact-row` element. Verify: `npm run build` exits 0, and `grep -n "prefetch={false}" components/CrmContactList.tsx components/CrmDealBoard.tsx` shows both files.

## 4. The drawer refreshes after its own edits

- [x] 4.1 Add `reload()` to the provider (design decision 6). It refetches the current contact with no loading veil, and on failure it shows the "may be out of date" line with retry. Call it after an `ok` result from the action row (call, meeting, note, WhatsApp, email), `CrmNextStep`, `CrmDrawerDeals`, `CrmContactDetails` and the status control's `onChanged`. Verify: `npx tsc --noEmit` and `npm run build` exit 0, and `grep -n "reload()" components/Crm*.tsx` shows each of the five call sites.

## 5. Verification against the specs

- [ ] 5.1 Run `npx tsc --noEmit`, `npm run lint` and `npm run build` in `helix-crm/`. Verify: all three exit 0.
- [ ] 5.2 After the CRM is deployed, check every scenario in `specs/crm-contact-drawer/spec.md` on `https://crm.helix.co.il/he/dashboard/crm`, signed in (this machine has no local signed-in session). In particular:
  - 5 opens, each with the click-to-contents time and the route's `Server-Timing`, compared against the 1.1 baseline
  - exactly one request per open and none on close
  - A→B before A's reply, using DevTools throttling
  - offline, and the retry after it
  - back and forward, and a copied URL in a new tab
  - from the tasks screen and from the command palette
  - at 390px, with reduced motion, and with a name like `רונית בן-דוד` and the role `Head of Growth`
  - a call logged and showing in the timeline within 2 seconds

  Verify: the results go under a "Verification" heading in `design.md`, and any scenario that could not be checked is listed by name rather than skipped.

## Workflow follow-up

- Deploy through the usual CRM path (`firebase deploy --only apphosting:helix-crm`), by whoever owns CRM deploys.
- Open a separate change for the RLS rewrite recorded in design.md decision 8.
- Archive this change only after every scenario in 5.2 is verified or explicitly listed as unverified.
