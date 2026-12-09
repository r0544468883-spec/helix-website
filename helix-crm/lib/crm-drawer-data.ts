import type { SupabaseClient } from '@supabase/supabase-js';
import { scoreTier, scoreSignals } from '@/lib/crm-score';
import { statusDays, daysBetweenIso, todayInIsrael } from '@/lib/crm-dates';
import type { DrawerContact } from '@/components/CrmContactDrawer';

// The one place that builds an open contact's drawer. Every read is scoped to the
// caller's workspace here; RLS is the backstop, not the filter.

/** A malformed id must not reach Postgres as a uuid comparison. */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_MS = 86_400_000;

// Computed on the server, so the text does not differ between server and browser
// clocks. Day granularity. The home rows use the same words, so the two agree.
export function relativeDays(iso: string | null, locale: string, never: string): string {
  if (!iso) return never;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
  const rtf = new Intl.RelativeTimeFormat(locale === 'en' ? 'en' : 'he', { numeric: 'auto' });
  if (days < 60) return rtf.format(-Math.max(0, days), 'day');
  return rtf.format(-Math.floor(days / 30), 'month');
}

// How long ago a contact was added, in Israeli calendar days: added at 23:30 on the
// 3rd is three days old on the 6th, whatever zone the server runs in.
function daysAgoInIsrael(iso: string, locale: string): string {
  const days = Math.max(0, daysBetweenIso(todayInIsrael(new Date(iso)), todayInIsrael()));
  const rtf = new Intl.RelativeTimeFormat(locale === 'en' ? 'en' : 'he', { numeric: 'auto' });
  if (days < 60) return rtf.format(-days, 'day');
  return rtf.format(-Math.floor(days / 30), 'month');
}

/**
 * One contact's drawer, or null when the id is not a contact of this workspace.
 * The contact and its four related reads run in one batch: every read filters on the
 * workspace, so a contact from elsewhere brings back nothing at all.
 */
export async function loadDrawerContact(
  supabase: SupabaseClient,
  workspaceId: string,
  id: string,
  locale: string,
  neverTouched: string,
): Promise<DrawerContact | null> {
  if (!UUID_RE.test(id)) return null;

  const [{ data: one, error: oneErr }, dealsRes, actsRes, moveRes, tasksRes] = await Promise.all([
    supabase
      .from('crm_contacts')
      .select('id, full_name, role_title, email, phone, linkedin_url, status, score, created_at, company_id, source, notes, last_activity_at, is_business, crm_companies(name)')
      .eq('id', id).eq('workspace_id', workspaceId).maybeSingle(),
    supabase.from('crm_deals').select('id, title, value, stage, status').eq('contact_id', id).eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
    supabase.from('crm_activities').select('id, type, body, created_at').eq('contact_id', id).eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(50),
    // The newest status change, for "N days in this status". Only rows a signed-in
    // user wrote count: the public API writes activities with no owner and any type.
    supabase.from('crm_activities').select('created_at').eq('contact_id', id).eq('workspace_id', workspaceId).eq('type', 'status').not('owner_id', 'is', null).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    // The next step and what is behind it, in the home row's order.
    supabase.from('crm_tasks').select('id, title, due_date').eq('contact_id', id).eq('workspace_id', workspaceId).eq('status', 'open').order('due_date', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).limit(50),
  ]);
  // A failed read is an error, never a silent "not found" or a half-empty drawer.
  const failed = oneErr ?? dealsRes.error ?? actsRes.error ?? moveRes.error ?? tasksRes.error;
  if (failed) throw new Error(failed.message);
  if (!one) return null;

  const dls = dealsRes.data ?? [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const dayMonth = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric' });
  // "3.9.2026": the date a contact was added, on Israel's calendar.
  const addedDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Jerusalem' });
  const cRel = one.crm_companies as unknown;

  return {
    id: one.id as string,
    full_name: one.full_name as string,
    role_title: (one.role_title as string) ?? null,
    company: (Array.isArray(cRel) ? (cRel[0] as { name: string } | undefined)?.name : (cRel as { name: string } | null)?.name) ?? null,
    email: (one.email as string) ?? null,
    phone: (one.phone as string) ?? null,
    linkedin_url: (one.linkedin_url as string) ?? null,
    status: one.status as string,
    score: one.score as number,
    statusDays: statusDays(one.status as string, (moveRes.data?.created_at as string | undefined) ?? null, (one.created_at as string) ?? null),
    // Due text and overdue use the home row's own formula, so the two say the same thing.
    tasks: ((tasksRes.data ?? []) as { id: string; title: string; due_date: string | null }[]).map((k) => ({
      id: k.id,
      title: k.title,
      due_date: k.due_date,
      due: k.due_date ? dayMonth.format(new Date(`${k.due_date}T12:00:00Z`)) : null,
      overdue: !!k.due_date && k.due_date < todayIso,
    })),
    deals: dls as DrawerContact['deals'],
    activities: (actsRes.data ?? []) as DrawerContact['activities'],
    company_id: (one.company_id as string) ?? null,
    source: (one.source as string) ?? null,
    notes: (one.notes as string) ?? null,
    added: one.created_at
      ? { date: addedDate.format(new Date(one.created_at as string)), ago: daysAgoInIsrael(one.created_at as string, locale) }
      : null,
    lastTouch: relativeDays((one.last_activity_at as string) ?? null, locale, neverTouched),
    tier: scoreTier(one.score as number),
    signals: scoreSignals({
      is_business: one.is_business as boolean,
      company_id: (one.company_id as string) ?? null,
      status: one.status as string,
      phone: (one.phone as string) ?? null,
      linkedin_url: (one.linkedin_url as string) ?? null,
      last_activity_at: (one.last_activity_at as string) ?? null,
      hasOpenDeal: (dls as { status: string }[]).some((d) => d.status === 'open'),
    }),
  };
}
