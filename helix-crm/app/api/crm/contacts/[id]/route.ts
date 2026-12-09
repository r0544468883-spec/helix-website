// GET /api/crm/contacts/:id?locale=he — one open contact's drawer, for the CRM home.
// The drawer loads itself through here instead of the whole home page being rebuilt
// on every open. Read-only, session-only, scoped to the caller's active workspace.
// The middleware skips /api, so this makes one Auth call, not two; getUser here also
// refreshes an expired access token through the cookie store.

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getWorkspace } from '@/lib/crm-workspace';
import { getDict, locales } from '@/lib/i18n';
import { UUID_RE, loadDrawerContact } from '@/lib/crm-drawer-data';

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

  if (!UUID_RE.test(id)) return reply({ error: 'invalid' }, 400);

  let t = performance.now();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  lap('auth', t);
  if (!user) return reply({ error: 'auth' }, 401);

  t = performance.now();
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  lap('ws', t);
  if (!ws) return reply({ error: 'not_found' }, 404);

  t = performance.now();
  try {
    const contact = await loadDrawerContact(supabase, ws.workspaceId, id, locale, getDict(locale).crm.neverTouched);
    lap('data', t);
    if (!contact) return reply({ error: 'not_found' }, 404);
    return reply({ contact }, 200);
  } catch (e) {
    lap('data', t);
    console.error('[api crm contact] load', (e as Error).message);
    return reply({ error: 'failed' }, 500);
  }
}
