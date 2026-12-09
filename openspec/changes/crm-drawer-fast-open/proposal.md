# Proposal: open a contact in the CRM without reloading the home screen

## Why

Eran opens a contact from the CRM home list and nothing happens for a noticeable time. Then the drawer slides in. He reads it as "the CRM is slow". Today the click changes the URL to `/dashboard/crm?c=<id>`. That makes the server rebuild the whole home screen: 200 contacts, 200 deals, every company, up to 1000 tasks and the workspace list. Only after that does it load the one contact. That is 7 to 11 network round trips in a row (two Supabase Auth checks, the workspace lookup, the list batch, the contact, the contact's batch, the workspace list). The drawer cannot start opening before all of it returns, so the wait has no feedback at all. The same full rebuild runs again on close. The fix matters now because the cost grows with every contact and deal added to the workspace.

Surface: **helix-crm only** (the CRM app and its Supabase project). The public site is not touched.

## What Changes

- **Instant open.** A click on a contact opens the drawer at once. The header already shows what the row knew: the name, the status chip, the role and the company. A loading state fills the body until the rest arrives.
- **The drawer loads only itself.** Opening, switching and closing a contact on the CRM home no longer request the home screen from the server. The URL still carries `?c=<id>`, set in the browser's history without a navigation, so back, forward and copied links keep working.
- **One server endpoint for one contact's drawer.** It checks the user and the workspace, then reads the contact, deals, activities, last status change and open tasks in a single parallel batch. Workspace scoping lives there and only there. The home page stops reading `?c` at all.
- **The drawer refreshes itself after its own edits.** Logging a touch, sending, changing status, editing details, adding or moving a deal, and setting a reminder all refetch the drawer. The list still updates through the existing `revalidatePath`.
- **Clear failure states.** A network failure or a timeout shows a Hebrew message with a retry control inside the drawer. An expired session says so. A contact that is not in the workspace closes the drawer and shows the existing "not found" notice.
- **Quick wins on the home page itself.** `listAccessibleWorkspaces` runs in parallel with the list queries instead of after them. The 200 row links stop prefetching the home page.
- **Indexes** on `crm_deals(contact_id)` and `crm_tasks(contact_id, status)`, so the drawer's reads stay cheap as the data grows. This is a new SQL migration that Eran runs in the Supabase SQL editor.

## Non-goals

- No redesign of the drawer, its regions or its order. The loading state is the only new visual.
- No change to the full contact page (`/dashboard/crm/[id]`).
- No rewrite of the RLS policies. Each row calls `crm_role(workspace_id)`, which is a real cost at scale. It is a separate, riskier change, and it is recorded in design.md as a follow-up.
- No removal of the duplicate Supabase Auth check (middleware + page). That needs local JWT verification, which is a separate decision.
- No client-side caching of contacts across opens. Every open reads fresh data.
- No change to the URL shape (`?c=<id>` stays).

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `crm-contact-drawer`: opening becomes immediate and no longer reloads the home screen. Loading, failure and stale-reply behavior is added. A copied link now opens the drawer shortly after the list instead of "already open" in the first paint.

## Impact

- **Code (helix-crm):** `app/[locale]/(crm)/dashboard/crm/page.tsx` (drops the drawer data, runs the workspaces query in parallel), `components/CrmContactDrawer.tsx` (loads its own data, has loading and error states), `components/CrmContactList.tsx` and `components/CrmDealBoard.tsx` (open in place, no prefetch), the drawer's child components (they report a successful edit so the drawer can refetch). A new data loader in `lib/` and a new `GET` route under `app/api/`.
- **Supabase:** one new migration file with two indexes. It must be run by hand in the SQL editor of `rymrafskckljgirrejqu`. No new table or column.
- **Design doc:** `helix-crm/DESIGN.md`, "Contact drawer" section: the loading and error states, and the change to where the drawer's data comes from.
- **Deploy:** the CRM's own App Hosting backend (`helix-crm`) only. The website's static export and its App Hosting backend are not affected.
