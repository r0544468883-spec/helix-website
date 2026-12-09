// GET /api/crm/contacts/:id?locale=he — one open contact's drawer, for the CRM home.
// The drawer loads itself through here instead of the whole home page being rebuilt
// on every open. Read-only, session-only, scoped to the caller's active workspace.
//
// One database call and, normally, no Auth call. The database is in ap-southeast-1 and
// this backend in europe-west4, so every call costs ~190 ms (openspec change
// crm-drawer-single-roundtrip):
// - getClaims() verifies the ES256 access token against the cached public key. It
//   refreshes an expired token through the cookie store first, which costs one Auth call
//   on that request only. A session revoked elsewhere stays readable here until its
//   access token expires (up to 1 h): this route only reads, and RLS still runs as that
//   token. Pages and writes still go through getUser().
// - crm_drawer_contact() resolves the workspace and reads everything in one call.
// The middleware skips /api, so nothing else touches Auth on this path.

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { ACTIVE_WS_COOKIE } from '@/lib/crm-workspace';
import { getDict, locales } from '@/lib/i18n';
import { UUID_RE, readDrawerJson, mapDrawerContact } from '@/lib/crm-drawer-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asked = new URL(req.url).searchParams.get('locale') ?? 'he';
  const locale = (locales as readonly string[]).includes(asked) ? asked : 'he';
  const timing: string[] = [];
  const reply = (body: unknown, status: number) =>
    NextResponse.json(body, {
      status,
      headers: { 'Cache-Control': 'no-store', ...(timing.length ? { 'Server-Timing': timing.join(', ') } : {}) },
    });
  // Server-Timing, so the drawer's time can be read straight off the network panel.
  const lap = (name: string, from: number) => { timing.push(`${name};dur=${Math.round(performance.now() - from)}`); };

  // Before any timer: a malformed id never reaches the database.
  if (!UUID_RE.test(id)) return reply({ error: 'invalid' }, 400);

  let t = performance.now();
  const supabase = await createClient();
  const { data: auth, error: authErr } = await supabase.auth.getClaims();
  lap('auth', t);
  if (authErr || !auth?.claims?.sub) return reply({ error: 'auth' }, 401);

  // The agency workspace switch. A malformed value is dropped here, so it never reaches
  // Postgres as a uuid cast error; the function then uses the oldest membership.
  const active = (await cookies()).get(ACTIVE_WS_COOKIE)?.value ?? null;
  const activeWs = active && UUID_RE.test(active) ? active : null;

  t = performance.now();
  let json;
  try {
    json = await readDrawerJson(supabase, id, activeWs);
    lap('db', t);
  } catch (e) {
    lap('db', t);
    console.error('[api crm contact] load', (e as Error).message);
    return reply({ error: 'failed' }, 500);
  }
  // No workspace, or the contact is not in it: the same answer, by design.
  if (!json) return reply({ error: 'not_found' }, 404);

  t = performance.now();
  const contact = mapDrawerContact(json, locale, getDict(locale).crm.neverTouched);
  lap('map', t);
  return reply({ contact }, 200);
}
