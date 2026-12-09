import type { SupabaseClient } from '@supabase/supabase-js';
import { scoreTier, scoreSignals } from '@/lib/crm-score';
import { statusDays, daysBetweenIso, todayInIsrael } from '@/lib/crm-dates';
import type { DrawerContact } from '@/components/CrmContactDrawer';

// The one place that builds an open contact's drawer. The reads are one database
// call (crm_drawer_contact, migration v29) scoped to the caller's workspace; RLS is
// the backstop, not the filter. The words and dates are made here, in TypeScript,
// with the same formulas as the home rows.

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

/** The contact row as `crm_drawer_contact` returns it (migration v29). */
type DrawerRow = {
  id: string;
  full_name: string;
  role_title: string | null;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  status: string;
  score: number;
  created_at: string | null;
  company_id: string | null;
  source: string | null;
  notes: string | null;
  last_activity_at: string | null;
  is_business: boolean;
  company_name: string | null;
};

/** What `crm_drawer_contact` returns for a contact of the caller's workspace. */
export type DrawerJson = {
  contact: DrawerRow;
  deals: DrawerContact['deals'];
  activities: DrawerContact['activities'];
  last_status_at: string | null;
  tasks: { id: string; title: string; due_date: string | null }[];
};

/**
 * One contact's drawer as the database returns it, or null when the id is not a contact
 * of the caller's workspace. One call: the function resolves the workspace (the
 * switched-to one if the caller still has a role there, else their oldest membership)
 * and returns the contact with its deals, timeline, last status move and open tasks.
 * It runs as the caller, so RLS still applies. `activeWs` is the `helix_active_ws`
 * cookie, already checked against UUID_RE (null otherwise). Map it with
 * mapDrawerContact.
 */
export async function readDrawerJson(
  supabase: SupabaseClient,
  id: string,
  activeWs: string | null,
): Promise<DrawerJson | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await supabase.rpc('crm_drawer_contact', { p_contact: id, p_active_ws: activeWs });
  // A failed read is an error, never a silent "not found" or a half-empty drawer.
  if (error) throw new Error(error.message);
  return (data as DrawerJson | null) ?? null;
}

/** The function's JSON as the drawer's shape. All words and dates are made here. */
export function mapDrawerContact(json: DrawerJson, locale: string, neverTouched: string): DrawerContact {
  const one = json.contact;
  const dls = json.deals ?? [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const dayMonth = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric' });
  // "3.9.2026": the date a contact was added, on Israel's calendar.
  const addedDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Jerusalem' });

  return {
    id: one.id,
    full_name: one.full_name,
    role_title: one.role_title ?? null,
    company: one.company_name ?? null,
    email: one.email ?? null,
    phone: one.phone ?? null,
    linkedin_url: one.linkedin_url ?? null,
    status: one.status,
    score: one.score,
    statusDays: statusDays(one.status, json.last_status_at ?? null, one.created_at ?? null),
    // Due text and overdue use the home row's own formula, so the two say the same thing.
    tasks: (json.tasks ?? []).map((k) => ({
      id: k.id,
      title: k.title,
      due_date: k.due_date,
      due: k.due_date ? dayMonth.format(new Date(`${k.due_date}T12:00:00Z`)) : null,
      overdue: !!k.due_date && k.due_date < todayIso,
    })),
    deals: dls,
    activities: json.activities ?? [],
    company_id: one.company_id ?? null,
    source: one.source ?? null,
    notes: one.notes ?? null,
    added: one.created_at
      ? { date: addedDate.format(new Date(one.created_at)), ago: daysAgoInIsrael(one.created_at, locale) }
      : null,
    lastTouch: relativeDays(one.last_activity_at ?? null, locale, neverTouched),
    tier: scoreTier(one.score),
    signals: scoreSignals({
      is_business: one.is_business,
      company_id: one.company_id ?? null,
      status: one.status,
      phone: one.phone ?? null,
      linkedin_url: one.linkedin_url ?? null,
      last_activity_at: one.last_activity_at ?? null,
      hasOpenDeal: dls.some((d) => d.status === 'open'),
    }),
  };
}
