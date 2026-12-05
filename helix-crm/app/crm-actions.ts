'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { enrichEmail } from '@/lib/enrich';
import { scoreContact } from '@/lib/crm-score';
import { loadScoreInputs, rescoreContact } from '@/lib/crm-rescore';
import { isIsoDate, todayInIsrael, addMonthsIso } from '@/lib/crm-dates';
import {
  STATUS_LEGACY, STALL_DAYS, DECLINE_REASONS, isContactStatus, statusKey, type ContactStatus, type DeclineReason,
} from '@/lib/crm-status';
import {
  getWorkspace, listAccessibleWorkspaces, canWrite, isAdminRole, isAssignableRole,
  ACTIVE_WS_COOKIE, type AccessibleWorkspace,
} from '@/lib/crm-workspace';
import { generateKey, API_SCOPES, isScope } from '@/lib/crm-api';
import { resolveMode } from '@/lib/autonomy/resolve';
import { runAutomationsForContact } from '@/lib/automations/engine';
import { validateContactDetails, problemText, type ContactDetailsInput } from '@/lib/crm-contact-fields';
import { getDict } from '@/lib/i18n';

function rev(locale: string) {
  revalidatePath(`/${locale}/dashboard/crm`);
}

// Role refusals. RLS (migration v20) is what actually stops the write; these run
// first so the user reads a Hebrew sentence instead of a policy error or a silent
// no-op. If a new action forgets its guard, the policy still refuses.
function readonlyRefusal(locale: string) {
  return { ok: false as const, error: 'readonly' as const, message: getDict(locale).crm.errReadonly };
}
function adminRefusal(locale: string) {
  return { ok: false as const, error: 'forbidden' as const, message: getDict(locale).crm.errAdminOnly };
}

// ---- Von's flagship example: "a deal is slipping" → detect + act -------------
// A deal is "stalled" if it is still open and its contact has had no activity
// for >= STALL_DAYS (crmLogActivity refreshes contact.last_activity_at).
// STALL_DAYS lives in lib/crm-status so the home work queue uses the same threshold.

export type StalledDeal = { id: string; title: string; days: number; contactId: string | null };

export async function crmDetectStalledDeals(locale: string): Promise<{ ok: false; error: string } | { ok: true; deals: StalledDeal[] }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  const { data } = await c.supabase
    .from('crm_deals')
    .select('id, title, contact_id, crm_contacts(last_activity_at)')
    .eq('workspace_id', c.ws.workspaceId)
    .eq('status', 'open');
  const now = Date.now();
  const deals: StalledDeal[] = [];
  type Row = { id: string; title: string | null; contact_id: string | null; crm_contacts: { last_activity_at: string | null } | { last_activity_at: string | null }[] | null };
  for (const d of (data ?? []) as unknown as Row[]) {
    const contact = Array.isArray(d.crm_contacts) ? d.crm_contacts[0] : d.crm_contacts;
    const last = contact?.last_activity_at ? new Date(contact.last_activity_at).getTime() : 0;
    const days = last ? Math.floor((now - last) / 86_400_000) : 999;
    if (days >= STALL_DAYS) deals.push({ id: d.id, title: d.title ?? '(ללא שם)', days, contactId: d.contact_id });
  }
  return { ok: true, deals };
}

// Sweep stalled deals through the autonomy switch. crm.next_step is 'internal'
// (writes a follow-up activity in our own DB), so autopilot needs no risk_ack.
// advisor: just report; approve: create a review task; autopilot: create the
// concrete next-step activity so the pipeline self-heals.
export async function crmActOnStalledDeals(locale: string): Promise<{ ok: false; error: string } | { ok: true; mode: string; acted: number; found: number }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(locale);
  const found = await crmDetectStalledDeals(locale);
  if (!found.ok) return found;

  const mode = await resolveMode(c.supabase, c.ws.workspaceId, 'crm.next_step');
  if (mode === 'advisor') { rev(locale); return { ok: true, mode, acted: 0, found: found.deals.length }; }

  const type = mode === 'autopilot' ? 'next_step' : 'task';
  let acted = 0;
  for (const d of found.deals) {
    const body = mode === 'autopilot'
      ? `🤖 next step אוטומטי: העסקה "${d.title}" מידרדרת (${d.days} ימים ללא פעילות) — נקבע פולואפ להחייאה.`
      : `⚠️ לאישור: העסקה "${d.title}" מידרדרת (${d.days} ימים) — מומלץ next step.`;
    const { error } = await c.supabase.from('crm_activities').insert({
      workspace_id: c.ws.workspaceId, deal_id: d.id, contact_id: d.contactId, type, body,
    });
    if (!error) acted++;
  }
  rev(locale);
  return { ok: true, mode, acted, found: found.deals.length };
}

export async function crmSetAutonomy(featureKey: string, mode: 'advisor' | 'approve' | 'autopilot', riskAck: boolean, locale = 'he'): Promise<{ ok: boolean; error?: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  // autopilot הוא מה שמאפשר ל-CHIEF לכתוב עם service_role בלי אישור אנושי.
  // זו החלטה של מנהל workspace, לא של כל חבר. v20 אוכף את זה גם ב-RLS.
  if (!isAdminRole(c.ws.role)) return adminRefusal(locale);
  const { error } = await c.supabase.from('autonomy_settings').upsert(
    { workspace_id: c.ws.workspaceId, feature_key: featureKey, mode, risk_ack: riskAck, updated_at: new Date().toISOString() },
    { onConflict: 'workspace_id,feature_key' },
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}

async function ctx() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: 'auth' };
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) return { ok: false as const, error: 'workspace' };
  return { ok: true as const, supabase, user, ws };
}

// ---- ⌘K record index -------------------------------------------------------
// The palette needs to find people, not just screens. The workspace is resolved
// here from the session, never taken from the caller, so a client cannot ask for
// another tenant's records. Returns the active workspace id so the client can tell
// a workspace switch happened: the cookie that holds it is httpOnly and therefore
// invisible to the browser.
export type CrmSearchContact = { id: string; name: string; company?: string; role?: string; email?: string };
export type CrmSearchDeal = { id: string; title: string; stage: string; value: number; contactId: string | null; contactName?: string };
export type CrmSearchIndex = { workspaceId: string; contacts: CrmSearchContact[]; deals: CrmSearchDeal[] };

export async function crmSearchIndex(): Promise<{ ok: true; index: CrmSearchIndex } | { ok: false; error: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };

  const [contactsRes, dealsRes] = await Promise.all([
    c.supabase
      .from('crm_contacts')
      .select('id, full_name, email, role_title, crm_companies(name)')
      .eq('workspace_id', c.ws.workspaceId)
      .order('score', { ascending: false })
      .limit(500),
    c.supabase
      .from('crm_deals')
      .select('id, title, value, stage, contact_id, crm_contacts(full_name)')
      .eq('workspace_id', c.ws.workspaceId)
      .eq('status', 'open')
      .limit(300),
  ]);
  if (contactsRes.error || dealsRes.error) return { ok: false, error: 'failed' };

  const one = <T,>(v: T | T[] | null): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

  type CRow = { id: string; full_name: string | null; email: string | null; role_title: string | null; crm_companies: { name: string } | { name: string }[] | null };
  type DRow = { id: string; title: string | null; value: number | null; stage: string | null; contact_id: string | null; crm_contacts: { full_name: string } | { full_name: string }[] | null };

  const contacts: CrmSearchContact[] = ((contactsRes.data ?? []) as unknown as CRow[]).map((r) => ({
    id: r.id,
    name: r.full_name ?? '',
    company: one(r.crm_companies)?.name,
    role: r.role_title ?? undefined,
    email: r.email ?? undefined,
  }));

  const deals: CrmSearchDeal[] = ((dealsRes.data ?? []) as unknown as DRow[]).map((r) => ({
    id: r.id,
    title: r.title ?? '',
    stage: r.stage ?? 'lead',
    value: r.value ?? 0,
    contactId: r.contact_id,
    contactName: one(r.crm_contacts)?.full_name,
  }));

  return { ok: true, index: { workspaceId: c.ws.workspaceId, contacts, deals } };
}

export async function crmCreateContact(input: {
  locale: string; full_name: string; email?: string; phone?: string;
  role_title?: string; company_id?: string; status?: string; source?: string;
}) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (!input.full_name?.trim()) return { error: 'invalid' };
  // A status outside the nine is a caller bug, not something to silently default away.
  if (input.status !== undefined && !isContactStatus(input.status)) return { error: 'invalid' };
  const status = input.status ?? 'new';
  const enriched = input.email ? enrichEmail(input.email) : { isBusiness: false };
  const score = scoreContact({ is_business: enriched.isBusiness, company_id: input.company_id, status, phone: input.phone });
  const { data: created, error } = await c.supabase.from('crm_contacts').insert({
    owner_id: c.user.id, workspace_id: c.ws.workspaceId,
    full_name: input.full_name.trim(), email: input.email?.trim().toLowerCase() || null,
    phone: input.phone?.trim() || null, role_title: input.role_title?.trim() || null,
    company_id: input.company_id || null, source: input.source || 'manual',
    // the legacy pair is derived, never taken from the caller — see lib/crm-status.ts
    is_business: enriched.isBusiness, status, ...STATUS_LEGACY[status], score,
  }).select('id').single();
  if (error || !created) return { error: 'failed' };
  // fire 'contact.created' automations (best-effort; never blocks the create)
  try {
    const db = createAdminClient();
    if (db) await runAutomationsForContact(db, c.ws.workspaceId, 'contact.created', created.id as string);
  } catch { /* automation failures must not fail the contact create */ }
  rev(input.locale);
  return { ok: true };
}

// Create a company in the active workspace. Needed so a contact can actually be
// linked to one — before this there was NO way to create a company anywhere, so
// the contact drawer's company picker was always empty. Returns the new row so
// the caller (companies page OR the inline "+ create" in the contact drawer) can
// select it immediately.
export async function crmCreateCompany(input: {
  locale: string; name: string; industry?: string; website?: string;
}): Promise<{ ok: true; id: string; name: string } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const name = input.name?.trim();
  if (!name) return { ok: false, error: 'invalid' };
  // Don't create a second company with the same name in the same workspace —
  // reuse it, so repeated "+ create" from the drawer is idempotent.
  const { data: existing } = await c.supabase
    .from('crm_companies').select('id, name')
    .eq('workspace_id', c.ws.workspaceId).ilike('name', name).maybeSingle();
  if (existing) return { ok: true, id: existing.id as string, name: existing.name as string };
  const website = input.website?.trim() || null;
  const { data: created, error } = await c.supabase.from('crm_companies').insert({
    workspace_id: c.ws.workspaceId,
    name,
    industry: input.industry?.trim() || null,
    website,
  }).select('id, name').single();
  if (error || !created) return { ok: false, error: 'failed' };
  rev(input.locale);
  revalidatePath(`/${input.locale}/dashboard/crm/companies`);
  return { ok: true, id: created.id as string, name: created.name as string };
}

// Bulk import from a mapped list (CSV/Excel/Google/Facebook export, or manual
// paste). Dedupes by email against the workspace + within the batch, scores each,
// stamps the source. The workspace is resolved from the session, never the caller.
export async function crmImportContacts(input: {
  locale: string;
  source?: string;
  rows: Array<{ full_name?: string; email?: string; phone?: string }>;
}): Promise<{ ok: true; imported: number; duplicates: number; invalid: number } | { error: string }> {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const rows = Array.isArray(input.rows) ? input.rows.slice(0, 5000) : [];
  const source = (input.source || 'import').trim().slice(0, 40) || 'import';

  const { data: existing } = await c.supabase
    .from('crm_contacts')
    .select('email')
    .eq('workspace_id', c.ws.workspaceId)
    .not('email', 'is', null)
    .limit(20000);
  const seen = new Set<string>(
    ((existing as { email: string | null }[] | null) ?? [])
      .map((r) => (r.email || '').toLowerCase())
      .filter(Boolean),
  );

  let imported = 0, duplicates = 0, invalid = 0;
  const toInsert: Record<string, unknown>[] = [];
  const status = 'new';
  for (const r of rows) {
    const nameRaw = String(r.full_name || '').trim();
    const email = r.email ? String(r.email).trim().toLowerCase() : '';
    const phone = r.phone ? String(r.phone).trim() : '';
    if (!nameRaw && !email && !phone) { invalid += 1; continue; }
    if (email && seen.has(email)) { duplicates += 1; continue; }
    if (email) seen.add(email);
    const full_name = (nameRaw || email || phone).slice(0, 200);
    const enriched = email ? enrichEmail(email) : { isBusiness: false };
    const score = scoreContact({ is_business: enriched.isBusiness, status, phone });
    toInsert.push({
      owner_id: c.user.id, workspace_id: c.ws.workspaceId,
      full_name, email: email || null, phone: phone || null, source,
      is_business: enriched.isBusiness, status, ...STATUS_LEGACY[status], score,
    });
    imported += 1;
  }

  for (let i = 0; i < toInsert.length; i += 500) {
    const { error } = await c.supabase.from('crm_contacts').insert(toInsert.slice(i, i + 500));
    if (error) return { error: 'failed' };
  }
  rev(input.locale);
  return { ok: true, imported, duplicates, invalid };
}

export async function crmUpdateContact(input: { locale: string; id: string; status?: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (input.status !== undefined && !isContactStatus(input.status)) return { error: 'invalid' };
  const row = await loadScoreInputs(c.supabase, c.ws.workspaceId, input.id);
  if (!row) return { error: 'notfound' };
  const previous: ContactStatus = isContactStatus(row.status) ? row.status : 'new';
  const status = input.status ?? previous;
  const score = scoreContact({ ...row, status });
  // status and its legacy mirror move together, in one statement, always.
  const { error: upErr } = await c.supabase.from('crm_contacts')
    .update({ status, ...STATUS_LEGACY[status], score })
    .eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (upErr) return { error: 'failed' };
  // This is the one place a status changes after creation, so the history row lives here.
  const activityId = status !== previous
    ? await logStatusChange(c, input.locale, input.id, previous, status)
    : null;
  // fire 'contact.updated' automations when the status actually changed (best-effort)
  if (status !== previous) {
    try {
      const db = createAdminClient();
      if (db) await runAutomationsForContact(db, c.ws.workspaceId, 'contact.updated', input.id);
    } catch { /* automation failures must not fail the update */ }
  }
  revalidatePath(`/${input.locale}/dashboard/crm/${input.id}`);
  rev(input.locale);
  return { ok: true as const, activityId, previous };
}

/**
 * Saves a contact's details from the drawer: name, phone, email, company, role,
 * LinkedIn, source and background (the `notes` column). The rules live in
 * lib/crm-contact-fields.ts, which the form already ran; the server decides. Not a
 * touch: no timeline row, and last touch stays. It rescores, because phone, LinkedIn,
 * company and a business email all feed the score. A contact outside the active
 * workspace updates zero rows, which reads as not found.
 */
export async function crmUpdateContactDetails(input: { locale: string; id: string } & ContactDetailsInput) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const t = getDict(input.locale).crm;
  const checked = validateContactDetails(input);
  if (!checked.ok) {
    const p = checked.problems[0];
    return { error: 'invalid' as const, field: p.field, message: problemText(p, t, input.locale) };
  }
  const v = checked.value;
  // RLS checks the contact's workspace, not the company's, so the company is checked here.
  if (v.company_id) {
    const { data: company } = await c.supabase.from('crm_companies').select('id')
      .eq('id', v.company_id).eq('workspace_id', c.ws.workspaceId).maybeSingle();
    if (!company) return { error: 'invalid' as const, field: 'company_id' as const, message: t.detSaveFailed };
  }
  const row = await loadScoreInputs(c.supabase, c.ws.workspaceId, input.id);
  if (!row) return { error: 'notfound' as const };
  const is_business = v.email ? enrichEmail(v.email).isBusiness : false;
  const score = scoreContact({ ...row, is_business, company_id: v.company_id, phone: v.phone, linkedin_url: v.linkedin_url });
  const { data, error } = await c.supabase.from('crm_contacts')
    .update({ ...v, is_business, score })
    .eq('id', input.id).eq('workspace_id', c.ws.workspaceId)
    .select('id');
  if (error) return { error: 'failed' as const };
  if (!data || data.length === 0) return { error: 'notfound' as const };
  revalidatePath(`/${input.locale}/dashboard/crm/${input.id}`);
  rev(input.locale);
  return { ok: true as const, score };
}

type Ctx = Extract<Awaited<ReturnType<typeof ctx>>, { ok: true }>;

/**
 * The timeline row for a status change: "{from} ← {to}" in the actor's language.
 * It is written straight into crm_activities, not through crmLogActivity, because a
 * status change is not a touch: last_activity_at, the needs-a-touch mark and the
 * score's recency part stay as they were (Eran, 2026-09-27). A failure here does not
 * fail the change: the stored status is what matters, so it is logged and the
 * caller gets no row to undo.
 */
async function logStatusChange(c: Ctx, locale: string, contactId: string, from: ContactStatus, to: ContactStatus): Promise<string | null> {
  const t = getDict(locale).crm;
  const body = t.statusMoved.replace('{from}', t[statusKey(from)]).replace('{to}', t[statusKey(to)]);
  const { data, error } = await c.supabase.from('crm_activities').insert({
    owner_id: c.user.id, workspace_id: c.ws.workspaceId, contact_id: contactId, type: 'status', body,
  }).select('id').single();
  if (error || !data) {
    console.error('[status history] not written:', error?.message);
    return null;
  }
  return data.id as string;
}

// The drawer offers undo for 8 seconds. The server allows a minute, so a slow
// network is not what decides whether the row goes.
const UNDO_WINDOW_MS = 60_000;

/**
 * Undoes one status change: restores `previous` (no new history row, not a touch)
 * and removes the row that change wrote. Members cannot delete under v20, so the
 * removal runs on the service-role client with every guard inside the DELETE
 * itself: this row, this workspace (from the session, never the caller), this
 * contact, type status, written by this user, under a minute old. When nothing is
 * removed, a reverse row keeps the timeline true instead.
 */
export async function crmUndoStatus(input: { locale: string; contact_id: string; activity_id: string | null; previous: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (!isContactStatus(input.previous)) return { error: 'invalid' };
  const row = await loadScoreInputs(c.supabase, c.ws.workspaceId, input.contact_id);
  if (!row) return { error: 'notfound' };
  const current: ContactStatus = isContactStatus(row.status) ? row.status : 'new';
  const previous = input.previous;
  const score = scoreContact({ ...row, status: previous });
  const { error: upErr } = await c.supabase.from('crm_contacts')
    .update({ status: previous, ...STATUS_LEGACY[previous], score })
    .eq('id', input.contact_id).eq('workspace_id', c.ws.workspaceId);
  if (upErr) return { error: 'failed' };

  let removed = false;
  const admin = input.activity_id ? createAdminClient() : null;
  if (admin && input.activity_id) {
    const since = new Date(Date.now() - UNDO_WINDOW_MS).toISOString();
    const { data, error } = await admin.from('crm_activities').delete()
      .eq('id', input.activity_id)
      .eq('workspace_id', c.ws.workspaceId)
      .eq('contact_id', input.contact_id)
      .eq('type', 'status')
      .eq('owner_id', c.user.id)
      .gte('created_at', since)
      .select('id');
    if (error) console.error('[status undo] row not removed:', error.message);
    removed = (data?.length ?? 0) > 0;
  }
  if (!removed && current !== previous) await logStatusChange(c, input.locale, input.contact_id, current, previous);
  revalidatePath(`/${input.locale}/dashboard/crm/${input.contact_id}`);
  rev(input.locale);
  return { ok: true as const };
}

/**
 * Adds a decline reason to the status row a change just wrote: "{from} ← נדחה · מחיר".
 * Only the user's own status row. A second pick replaces the first reason rather
 * than stacking them.
 */
export async function crmSetStatusReason(input: { locale: string; activity_id: string; reason: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (!(DECLINE_REASONS as readonly string[]).includes(input.reason)) return { error: 'invalid' };
  const { data: act } = await c.supabase.from('crm_activities').select('body')
    .eq('id', input.activity_id).eq('workspace_id', c.ws.workspaceId).eq('type', 'status').eq('owner_id', c.user.id)
    .maybeSingle();
  if (!act) return { error: 'notfound' };
  const t = getDict(input.locale).crm;
  const label = t[`reason_${input.reason as DeclineReason}`];
  const base = String(act.body).split(' · ')[0];
  const { error } = await c.supabase.from('crm_activities').update({ body: `${base} · ${label}` })
    .eq('id', input.activity_id).eq('workspace_id', c.ws.workspaceId).eq('type', 'status').eq('owner_id', c.user.id);
  if (error) return { error: 'failed' };
  rev(input.locale);
  return { ok: true as const };
}

// Deal stages in board order, plus lost. The column has no check constraint, so the
// actions are the gate.
const DEAL_STAGES = ['lead', 'qualified', 'meeting', 'proposal', 'negotiation', 'won', 'lost'] as const;

/** A deal value is shekels: a finite number, zero or more. NaN from "18k" is not zero. */
function isDealValue(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

export async function crmCreateDeal(input: { locale: string; title: string; value?: number; contact_id?: string; company_id?: string; stage?: string; stage_id?: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (!input.title?.trim()) return { error: 'invalid' };
  if (input.value !== undefined && !isDealValue(input.value)) return { error: 'invalid' };
  if (input.stage !== undefined && !(DEAL_STAGES as readonly string[]).includes(input.stage)) return { error: 'invalid' };
  // If a board stage is given, derive the legacy text + status from it so scoring
  // and the board agree. The stage must belong to this workspace.
  let stageText = input.stage || 'lead';
  let status = 'open';
  let stage_id: string | null = null;
  if (input.stage_id) {
    const { data: st } = await c.supabase.from('crm_stages').select('is_won, is_lost, legacy_key')
      .eq('id', input.stage_id).eq('workspace_id', c.ws.workspaceId).maybeSingle();
    if (st) {
      stage_id = input.stage_id;
      status = st.is_won ? 'won' : st.is_lost ? 'lost' : 'open';
      const legacy = st.legacy_key as string | null;
      stageText = legacy && (DEAL_STAGES as readonly string[]).includes(legacy) ? legacy : status === 'won' ? 'won' : status === 'lost' ? 'lost' : 'lead';
    }
  }
  const { data: created, error } = await c.supabase.from('crm_deals').insert({
    owner_id: c.user.id, workspace_id: c.ws.workspaceId, title: input.title.trim(),
    value: input.value ?? 0, contact_id: input.contact_id || null, company_id: input.company_id || null,
    stage: stageText, status, stage_id,
  }).select('id').single();
  if (error) return { error: 'failed' };
  // An open deal is worth 20 points to its person, so the person rescores now.
  if (input.contact_id) {
    await rescoreContact(c.supabase, c.ws.workspaceId, input.contact_id);
    revalidatePath(`/${input.locale}/dashboard/crm/${input.contact_id}`);
    // fire 'deal.created' automations on the related contact (best-effort)
    try {
      const db = createAdminClient();
      if (db) await runAutomationsForContact(db, c.ws.workspaceId, 'deal.created', input.contact_id);
    } catch { /* never fail the deal create */ }
  }
  rev(input.locale);
  return { ok: true, id: created.id as string };
}

export async function crmMoveDeal(dealId: string, stage: string, locale: string) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(locale);
  if (!(DEAL_STAGES as readonly string[]).includes(stage)) return { error: 'invalid' };
  const status = stage === 'won' ? 'won' : stage === 'lost' ? 'lost' : 'open';
  const { data: moved, error } = await c.supabase.from('crm_deals').update({ stage, status })
    .eq('id', dealId).eq('workspace_id', c.ws.workspaceId).select('contact_id').maybeSingle();
  if (error) return { error: 'failed' };
  // Won or lost closes the deal, which can take the person's open-deal points away.
  if (moved?.contact_id) {
    await rescoreContact(c.supabase, c.ws.workspaceId, moved.contact_id as string);
    revalidatePath(`/${locale}/dashboard/crm/${moved.contact_id}`);
    // fire 'deal.stage_changed' automations on the related contact (best-effort)
    try {
      const db = createAdminClient();
      if (db) await runAutomationsForContact(db, c.ws.workspaceId, 'deal.stage_changed', moved.contact_id as string);
    } catch { /* never fail the move */ }
  }
  rev(locale);
  return { ok: true };
}

// ── Editable pipeline stages (the opportunities board columns) ───────────────
export type PipelineStage = { id: string; name: string; color: string; position: number; is_won: boolean; is_lost: boolean };

// The seven defaults a fresh workspace starts with (same as migration v23, so a
// workspace created after the migration still gets a pipeline on first board load).
const DEFAULT_STAGES: { name: string; color: string; is_won: boolean; is_lost: boolean; legacy_key: string }[] = [
  { name: 'לידים חדשים', color: '#F43F5E', is_won: false, is_lost: false, legacy_key: 'lead' },
  { name: 'בטיפול', color: '#F59E0B', is_won: false, is_lost: false, legacy_key: 'qualified' },
  { name: 'פגישה', color: '#38BDF8', is_won: false, is_lost: false, legacy_key: 'meeting' },
  { name: 'הצעת מחיר', color: '#7C3AED', is_won: false, is_lost: false, legacy_key: 'proposal' },
  { name: 'משא ומתן', color: '#FB923C', is_won: false, is_lost: false, legacy_key: 'negotiation' },
  { name: 'נסגר בהצלחה', color: '#10B981', is_won: true, is_lost: false, legacy_key: 'won' },
  { name: 'אבוד', color: '#94A3B8', is_won: false, is_lost: true, legacy_key: 'lost' },
];

// Seed the defaults if the workspace has none yet (idempotent). Called by the
// board page so a brand-new workspace always has columns to work with.
export async function crmEnsureStages(locale: string): Promise<{ ok: boolean }> {
  const c = await ctx();
  if (!c.ok) return { ok: false };
  if (!canWrite(c.ws.role)) {
    const { count } = await c.supabase.from('crm_stages').select('id', { count: 'exact', head: true }).eq('workspace_id', c.ws.workspaceId);
    return { ok: (count ?? 0) > 0 };
  }
  // 1) a default pipeline must exist
  const { data: pipe } = await c.supabase.from('crm_pipelines').select('id')
    .eq('workspace_id', c.ws.workspaceId).order('is_default', { ascending: false }).order('position').limit(1).maybeSingle();
  let pipelineId = pipe?.id as string | undefined;
  if (!pipelineId) {
    const { data: created } = await c.supabase.from('crm_pipelines')
      .insert({ workspace_id: c.ws.workspaceId, name: 'תהליך מכירה', position: 0, is_default: true }).select('id').single();
    pipelineId = created?.id as string | undefined;
  }
  if (!pipelineId) return { ok: false };
  // 2) stages under that pipeline
  const { count: stageCount } = await c.supabase.from('crm_stages').select('id', { count: 'exact', head: true })
    .eq('workspace_id', c.ws.workspaceId).eq('pipeline_id', pipelineId);
  if ((stageCount ?? 0) === 0) {
    await c.supabase.from('crm_stages').insert(
      DEFAULT_STAGES.map((s, i) => ({ workspace_id: c.ws.workspaceId, pipeline_id: pipelineId, name: s.name, color: s.color, position: i, is_won: s.is_won, is_lost: s.is_lost, legacy_key: s.legacy_key })),
    );
    const { data: stages } = await c.supabase.from('crm_stages').select('id, legacy_key, position').eq('workspace_id', c.ws.workspaceId).eq('pipeline_id', pipelineId).order('position');
    if (stages?.length) {
      const byKey = new Map((stages as { id: string; legacy_key: string | null }[]).map((s) => [s.legacy_key, s.id]));
      const first = (stages[0] as { id: string }).id;
      const { data: deals } = await c.supabase.from('crm_deals').select('id, stage').eq('workspace_id', c.ws.workspaceId).is('stage_id', null);
      await Promise.all(((deals ?? []) as { id: string; stage: string }[]).map((d) =>
        c.supabase.from('crm_deals').update({ stage_id: byKey.get(d.stage) ?? first }).eq('id', d.id).eq('workspace_id', c.ws.workspaceId),
      ));
    }
  }
  revalidatePath(`/${locale}/dashboard/crm/board`);
  return { ok: true };
}

// ── Pipelines (multiple sales processes) ─────────────────────────────────────
export type Pipeline = { id: string; name: string; is_default: boolean; position: number };

export async function crmCreatePipeline(input: { locale: string; name: string }): Promise<{ ok: true; id: string } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const name = input.name?.trim();
  if (!name) return { ok: false, error: 'invalid' };
  const { data: last } = await c.supabase.from('crm_pipelines').select('position').eq('workspace_id', c.ws.workspaceId).order('position', { ascending: false }).limit(1).maybeSingle();
  const position = ((last?.position as number | undefined) ?? -1) + 1;
  const { data: pipe, error } = await c.supabase.from('crm_pipelines')
    .insert({ workspace_id: c.ws.workspaceId, name, position, is_default: false }).select('id').single();
  if (error || !pipe) return { ok: false, error: 'failed' };
  const pid = pipe.id as string;
  // A new pipeline starts with the default stage set.
  await c.supabase.from('crm_stages').insert(
    DEFAULT_STAGES.map((s, i) => ({ workspace_id: c.ws.workspaceId, pipeline_id: pid, name: s.name, color: s.color, position: i, is_won: s.is_won, is_lost: s.is_lost, legacy_key: s.legacy_key })),
  );
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true, id: pid };
}

export async function crmRenamePipeline(input: { locale: string; id: string; name: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  const name = input.name?.trim();
  if (!name) return { ok: false, error: 'invalid' };
  const { error } = await c.supabase.from('crm_pipelines').update({ name }).eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true };
}

export async function crmDeletePipeline(input: { locale: string; id: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!isAdminRole(c.ws.role)) return { ok: false, error: 'forbidden' };
  const { count } = await c.supabase.from('crm_pipelines').select('id', { count: 'exact', head: true }).eq('workspace_id', c.ws.workspaceId);
  if ((count ?? 0) <= 1) return { ok: false, error: 'last' };
  const { error } = await c.supabase.from('crm_pipelines').delete().eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true };
}

// Bulk status change — select many leads on the board and move them at once.
export async function crmBulkSetStatus(input: { locale: string; ids: string[]; status: string }): Promise<{ ok: true; count: number } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (!isContactStatus(input.status)) return { ok: false, error: 'invalid' };
  const ids = (input.ids ?? []).filter(Boolean).slice(0, 500);
  if (!ids.length) return { ok: false, error: 'invalid' };
  const { error } = await c.supabase.from('crm_contacts')
    .update({ status: input.status, ...STATUS_LEGACY[input.status as ContactStatus], last_activity_at: new Date().toISOString() })
    .in('id', ids).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  rev(input.locale);
  return { ok: true, count: ids.length };
}

// ── Custom fields ────────────────────────────────────────────────────────────
export type CustomField = { id: string; entity: string; key: string; label: string; type: string; options: string[]; position: number };

export async function crmCreateCustomField(input: { locale: string; entity: 'contact' | 'company'; label: string; type?: 'text' | 'number' | 'date' | 'select'; options?: string[] }): Promise<{ ok: true; field: CustomField } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!isAdminRole(c.ws.role)) return adminRefusal(input.locale);
  const label = input.label?.trim();
  if (!label) return { ok: false, error: 'invalid' };
  const key = 'f_' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const { data: last } = await c.supabase.from('crm_custom_fields').select('position').eq('workspace_id', c.ws.workspaceId).eq('entity', input.entity).order('position', { ascending: false }).limit(1).maybeSingle();
  const position = ((last?.position as number | undefined) ?? -1) + 1;
  const { data, error } = await c.supabase.from('crm_custom_fields').insert({
    workspace_id: c.ws.workspaceId, entity: input.entity, key, label, type: input.type || 'text', options: input.options ?? [], position,
  }).select('id, entity, key, label, type, options, position').single();
  if (error || !data) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/fields`);
  return { ok: true, field: data as CustomField };
}

export async function crmDeleteCustomField(input: { locale: string; id: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!isAdminRole(c.ws.role)) return { ok: false, error: 'forbidden' };
  const { error } = await c.supabase.from('crm_custom_fields').delete().eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/fields`);
  return { ok: true };
}

export async function crmSetCustomValue(input: { locale: string; entity: 'contact' | 'company'; recordId: string; key: string; value: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  const table = input.entity === 'company' ? 'crm_companies' : 'crm_contacts';
  const { data: row } = await c.supabase.from(table).select('custom').eq('id', input.recordId).eq('workspace_id', c.ws.workspaceId).maybeSingle();
  if (!row) return { ok: false, error: 'notfound' };
  const custom = { ...((row as { custom?: Record<string, unknown> }).custom ?? {}) };
  if (input.value === '') delete custom[input.key]; else custom[input.key] = input.value;
  const { error } = await c.supabase.from(table).update({ custom }).eq('id', input.recordId).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/${input.recordId}`);
  return { ok: true };
}

// ── Deal line items (quotes) ─────────────────────────────────────────────────
type Db = Awaited<ReturnType<typeof createClient>>;
async function recomputeDealValue(supabase: Db, workspaceId: string, dealId: string) {
  const { data: items } = await supabase.from('crm_deal_items').select('qty, unit_price').eq('deal_id', dealId).eq('workspace_id', workspaceId);
  const total = ((items ?? []) as { qty: number; unit_price: number }[]).reduce((s, i) => s + Number(i.qty) * Number(i.unit_price), 0);
  await supabase.from('crm_deals').update({ value: total }).eq('id', dealId).eq('workspace_id', workspaceId);
}

export async function crmAddDealItem(input: { locale: string; dealId: string; name: string; qty?: number; unitPrice?: number }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  const name = input.name?.trim(); if (!name) return { ok: false, error: 'invalid' };
  const { data: last } = await c.supabase.from('crm_deal_items').select('position').eq('deal_id', input.dealId).order('position', { ascending: false }).limit(1).maybeSingle();
  const position = ((last?.position as number | undefined) ?? -1) + 1;
  const { error } = await c.supabase.from('crm_deal_items').insert({
    workspace_id: c.ws.workspaceId, deal_id: input.dealId, name, qty: input.qty ?? 1, unit_price: input.unitPrice ?? 0, position,
  });
  if (error) return { ok: false, error: 'failed' };
  await recomputeDealValue(c.supabase, c.ws.workspaceId, input.dealId);
  revalidatePath(`/${input.locale}/dashboard/crm/deals/${input.dealId}`);
  return { ok: true };
}

export async function crmDeleteDealItem(input: { locale: string; id: string; dealId: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  const { error } = await c.supabase.from('crm_deal_items').delete().eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  await recomputeDealValue(c.supabase, c.ws.workspaceId, input.dealId);
  revalidatePath(`/${input.locale}/dashboard/crm/deals/${input.dealId}`);
  return { ok: true };
}

// ── Notifications (reminders) ────────────────────────────────────────────────
export async function crmMarkNotificationsRead(input: { locale: string; ids?: string[] }): Promise<{ ok: boolean }> {
  const c = await ctx();
  if (!c.ok) return { ok: false };
  let q = c.supabase.from('crm_notifications').update({ read_at: new Date().toISOString() }).eq('workspace_id', c.ws.workspaceId).is('read_at', null);
  if (input.ids?.length) q = q.in('id', input.ids);
  await q;
  rev(input.locale);
  return { ok: true };
}

// ── Reminders (overdue + due-today tasks) for the bell ───────────────────────
export type ReminderItem = { id: string; title: string; contactId: string | null; overdue: boolean };
export async function crmListReminders(): Promise<{ ok: true; items: ReminderItem[] } | { ok: false }> {
  const c = await ctx();
  if (!c.ok) return { ok: false };
  const today = todayInIsrael();
  const { data } = await c.supabase.from('crm_tasks')
    .select('id, title, due_date, contact_id')
    .eq('workspace_id', c.ws.workspaceId).eq('status', 'open')
    .not('due_date', 'is', null).lte('due_date', today)
    .order('due_date', { ascending: true }).limit(30);
  const items: ReminderItem[] = ((data ?? []) as { id: string; title: string; due_date: string; contact_id: string | null }[])
    .map((t) => ({ id: t.id, title: t.title, contactId: t.contact_id, overdue: t.due_date < today }));
  return { ok: true, items };
}

// ── Merge two contacts into one ──────────────────────────────────────────────
export async function crmMergeContacts(input: { locale: string; keepId: string; mergeId: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  if (input.keepId === input.mergeId) return { ok: false, error: 'invalid' };
  const ws = c.ws.workspaceId;
  // Reassign everything that pointed at the merged contact, then delete it.
  for (const tbl of ['crm_deals', 'crm_activities', 'crm_tasks']) {
    await c.supabase.from(tbl).update({ contact_id: input.keepId }).eq('contact_id', input.mergeId).eq('workspace_id', ws);
  }
  const { error } = await c.supabase.from('crm_contacts').delete().eq('id', input.mergeId).eq('workspace_id', ws);
  if (error) return { ok: false, error: 'failed' };
  await rescoreContact(c.supabase, ws, input.keepId).catch(() => {});
  revalidatePath(`/${input.locale}/dashboard/crm`);
  revalidatePath(`/${input.locale}/dashboard/crm/${input.keepId}`);
  return { ok: true };
}

// ── Saved views (named filter presets shown as tabs on the boards) ───────────
export type SavedView = { id: string; name: string; scope: string; filters: Record<string, unknown> };

export async function crmCreateSavedView(input: { locale: string; scope: string; name: string; filters: Record<string, unknown> }): Promise<{ ok: true; view: SavedView } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const name = input.name?.trim();
  if (!name) return { ok: false, error: 'invalid' };
  const { data: last } = await c.supabase.from('crm_saved_views').select('position')
    .eq('workspace_id', c.ws.workspaceId).eq('scope', input.scope).order('position', { ascending: false }).limit(1).maybeSingle();
  const position = ((last?.position as number | undefined) ?? -1) + 1;
  const { data, error } = await c.supabase.from('crm_saved_views').insert({
    workspace_id: c.ws.workspaceId, created_by: c.user.id, scope: input.scope, name, filters: input.filters ?? {}, position,
  }).select('id, name, scope, filters').single();
  if (error || !data) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  revalidatePath(`/${input.locale}/dashboard/crm`);
  return { ok: true, view: data as SavedView };
}

export async function crmDeleteSavedView(input: { locale: string; id: string }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  const { error } = await c.supabase.from('crm_saved_views').delete().eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  revalidatePath(`/${input.locale}/dashboard/crm`);
  return { ok: true };
}

export async function crmCreateStage(input: { locale: string; name: string; color?: string; pipelineId?: string }): Promise<{ ok: true; stage: PipelineStage } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const name = input.name?.trim();
  if (!name) return { ok: false, error: 'invalid' };
  // Position is scoped to the pipeline the stage belongs to (so each board counts
  // its own columns from 0).
  let q = c.supabase.from('crm_stages').select('position').eq('workspace_id', c.ws.workspaceId);
  if (input.pipelineId) q = q.eq('pipeline_id', input.pipelineId);
  const { data: last } = await q.order('position', { ascending: false }).limit(1).maybeSingle();
  const position = ((last?.position as number | undefined) ?? -1) + 1;
  const { data, error } = await c.supabase.from('crm_stages').insert({
    workspace_id: c.ws.workspaceId, pipeline_id: input.pipelineId ?? null, name, color: input.color || '#94A3B8', position,
  }).select('id, name, color, position, is_won, is_lost').single();
  if (error || !data) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true, stage: data as PipelineStage };
}

export async function crmUpdateStage(input: { locale: string; id: string; name?: string; color?: string; is_won?: boolean; is_lost?: boolean }): Promise<{ ok: true } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) { const n = input.name.trim(); if (!n) return { ok: false, error: 'invalid' }; patch.name = n; }
  if (input.color !== undefined) patch.color = input.color;
  if (input.is_won !== undefined) patch.is_won = input.is_won;
  if (input.is_lost !== undefined) patch.is_lost = input.is_lost;
  if (!Object.keys(patch).length) return { ok: true };
  const { error } = await c.supabase.from('crm_stages').update(patch)
    .eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true };
}

export async function crmReorderStages(input: { locale: string; orderedIds: string[] }): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  await Promise.all(input.orderedIds.map((id, i) =>
    c.supabase.from('crm_stages').update({ position: i }).eq('id', id).eq('workspace_id', c.ws.workspaceId),
  ));
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true };
}

export async function crmDeleteStage(input: { locale: string; id: string; moveToId?: string }): Promise<{ ok: true } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!isAdminRole(c.ws.role)) return adminRefusal(input.locale);
  // Never orphan deals: move them to another stage first (given, else the first remaining).
  let target = input.moveToId;
  if (!target) {
    const { data: first } = await c.supabase.from('crm_stages').select('id')
      .eq('workspace_id', c.ws.workspaceId).neq('id', input.id).order('position').limit(1).maybeSingle();
    target = first?.id as string | undefined;
  }
  if (target) {
    await c.supabase.from('crm_deals').update({ stage_id: target }).eq('stage_id', input.id).eq('workspace_id', c.ws.workspaceId);
  }
  const { error } = await c.supabase.from('crm_stages').delete().eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  if (error) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  return { ok: true };
}

// Move a deal to a stage by id. The stage carries won/lost, so the legacy text
// `stage` + `status` are kept in sync (scoring still reads them).
export async function crmMoveDealToStage(input: { locale: string; dealId: string; stageId: string }): Promise<{ ok: boolean; error?: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const { data: stage } = await c.supabase.from('crm_stages').select('is_won, is_lost, legacy_key')
    .eq('id', input.stageId).eq('workspace_id', c.ws.workspaceId).maybeSingle();
  if (!stage) return { ok: false, error: 'invalid' };
  const status = stage.is_won ? 'won' : stage.is_lost ? 'lost' : 'open';
  const legacy = stage.legacy_key as string | null;
  const stageText = legacy && (DEAL_STAGES as readonly string[]).includes(legacy)
    ? legacy : status === 'won' ? 'won' : status === 'lost' ? 'lost' : 'lead';
  const { data: moved, error } = await c.supabase.from('crm_deals')
    .update({ stage_id: input.stageId, stage: stageText, status })
    .eq('id', input.dealId).eq('workspace_id', c.ws.workspaceId).select('contact_id').maybeSingle();
  if (error) return { ok: false, error: 'failed' };
  if (moved?.contact_id) {
    await rescoreContact(c.supabase, c.ws.workspaceId, moved.contact_id as string);
    try { const db = createAdminClient(); if (db) await runAutomationsForContact(db, c.ws.workspaceId, 'deal.stage_changed', moved.contact_id as string); } catch { /* never fail the move */ }
  }
  revalidatePath(`/${input.locale}/dashboard/crm/board`);
  rev(input.locale);
  return { ok: true };
}

/** Title and value, edited in place from the person's drawer. Stage goes through crmMoveDeal. */
export async function crmUpdateDeal(input: { locale: string; id: string; title?: string; value?: number }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const patch: { title?: string; value?: number } = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) return { error: 'invalid' };
    patch.title = title;
  }
  if (input.value !== undefined) {
    if (!isDealValue(input.value)) return { error: 'invalid' };
    patch.value = input.value;
  }
  if (patch.title === undefined && patch.value === undefined) return { error: 'invalid' };
  const { data, error } = await c.supabase.from('crm_deals').update(patch)
    .eq('id', input.id).eq('workspace_id', c.ws.workspaceId).select('contact_id').maybeSingle();
  if (error) return { error: 'failed' };
  if (!data) return { error: 'notfound' };
  if (data.contact_id) revalidatePath(`/${input.locale}/dashboard/crm/${data.contact_id}`);
  rev(input.locale);
  return { ok: true as const };
}

// ---------- the next step: one open crm_tasks row per person, earliest due first ----------

/**
 * Sets a next step: an open crm_tasks row on this contact. `due_in` is how the
 * freeze question asks for "in a month" / "in 3 months", computed here from the
 * Israeli date rather than trusted from the browser. Not a touch.
 */
export async function crmSetNextStep(input: {
  locale: string; contact_id: string; title: string; due_date?: string | null; due_in?: '1m' | '3m';
}) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const title = input.title?.trim() ?? '';
  if (!title) return { error: 'invalid' };
  let due: string | null = null;
  if (input.due_in) due = addMonthsIso(todayInIsrael(), input.due_in === '3m' ? 3 : 1);
  else if (input.due_date) {
    if (!isIsoDate(input.due_date)) return { error: 'invalid' };
    due = input.due_date;
  }
  // RLS checks the task's workspace, not the contact's, so the contact is checked here.
  const { data: contact } = await c.supabase.from('crm_contacts').select('id')
    .eq('id', input.contact_id).eq('workspace_id', c.ws.workspaceId).maybeSingle();
  if (!contact) return { error: 'notfound' };
  const { data, error } = await c.supabase.from('crm_tasks').insert({
    owner_id: c.user.id, workspace_id: c.ws.workspaceId, contact_id: input.contact_id, title, due_date: due,
  }).select('id').single();
  if (error || !data) return { error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/${input.contact_id}`);
  rev(input.locale);
  return { ok: true as const, id: data.id as string, due_date: due };
}

// A task on a COMPANY (no specific contact) — "call ACME", "send the quote".
// Needs crm_tasks.company_id + nullable contact_id (migration v25).
export async function crmCreateCompanyTask(input: { locale: string; company_id: string; title: string; due_in?: '1m' | '3m' }): Promise<{ ok: true; id: string } | { ok: false; error: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const title = input.title?.trim();
  if (!title) return { ok: false, error: 'invalid' };
  const { data: company } = await c.supabase.from('crm_companies').select('id')
    .eq('id', input.company_id).eq('workspace_id', c.ws.workspaceId).maybeSingle();
  if (!company) return { ok: false, error: 'notfound' };
  const due = input.due_in ? addMonthsIso(todayInIsrael(), input.due_in === '3m' ? 3 : 1) : null;
  const { data, error } = await c.supabase.from('crm_tasks').insert({
    owner_id: c.user.id, workspace_id: c.ws.workspaceId, company_id: input.company_id, title, due_date: due,
  }).select('id').single();
  if (error || !data) return { ok: false, error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/companies/${input.company_id}`);
  return { ok: true, id: data.id as string };
}

/**
 * Changes an open next step's title or due date, or marks it done. Done writes a
 * `task` row ("בוצע: …") straight into the timeline: history, not a touch.
 */
export async function crmUpdateTask(input: {
  locale: string; id: string; title?: string; due_date?: string | null; due_in?: '1m' | '3m'; done?: boolean;
}) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  const patch: { title?: string; due_date?: string | null; status?: 'done' } = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) return { error: 'invalid' };
    patch.title = title;
  }
  if (input.due_in) patch.due_date = addMonthsIso(todayInIsrael(), input.due_in === '3m' ? 3 : 1);
  else if (input.due_date !== undefined) {
    if (input.due_date && !isIsoDate(input.due_date)) return { error: 'invalid' };
    patch.due_date = input.due_date || null;
  }
  if (input.done) patch.status = 'done';
  if (Object.keys(patch).length === 0) return { error: 'invalid' };
  const { data: task, error } = await c.supabase.from('crm_tasks').update(patch)
    .eq('id', input.id).eq('workspace_id', c.ws.workspaceId).eq('status', 'open')
    .select('contact_id, title').maybeSingle();
  if (error) return { error: 'failed' };
  if (!task) return { error: 'notfound' };
  if (input.done && task.contact_id) {
    const t = getDict(input.locale).crm;
    const { error: logErr } = await c.supabase.from('crm_activities').insert({
      owner_id: c.user.id, workspace_id: c.ws.workspaceId, contact_id: task.contact_id, type: 'task',
      body: t.taskDone.replace('{title}', String(task.title)),
    });
    if (logErr) console.error('[next step] done but not logged:', logErr.message);
  }
  if (task.contact_id) revalidatePath(`/${input.locale}/dashboard/crm/${task.contact_id}`);
  rev(input.locale);
  return { ok: true as const };
}

// The touches a person logs by hand. `status` and `task` rows are written only by
// their own actions, which is what lets days-in-status trust a status row.
const LOGGED_TYPES = ['note', 'email', 'call', 'meeting', 'whatsapp'] as const;

export async function crmLogActivity(input: { locale: string; contact_id?: string; deal_id?: string; type?: string; body: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);
  if (!input.body?.trim()) return { error: 'invalid' };
  const type = input.type || 'note';
  if (!(LOGGED_TYPES as readonly string[]).includes(type)) return { error: 'invalid' };
  const { error } = await c.supabase.from('crm_activities').insert({
    owner_id: c.user.id, workspace_id: c.ws.workspaceId, contact_id: input.contact_id || null,
    deal_id: input.deal_id || null, type, body: input.body.trim(),
  });
  // A touch that was not written must not read as saved: the drawer keeps the text.
  if (error) return { error: 'failed' };
  if (input.contact_id) {
    const nowIso = new Date().toISOString();
    const row = await loadScoreInputs(c.supabase, c.ws.workspaceId, input.contact_id);
    if (row) {
      const score = scoreContact({ ...row, last_activity_at: nowIso });
      await c.supabase.from('crm_contacts').update({ last_activity_at: nowIso, score }).eq('id', input.contact_id).eq('workspace_id', c.ws.workspaceId);
    }
  }
  rev(input.locale);
  return { ok: true };
}

// ---------- יצירת קשר: ווטסאפ ומייל 1:1 ----------

// The 1:1 email path must not become a campaign tool: the shared helix.co.il
// sending reputation is the thing at risk. Counted in Postgres and not in memory,
// because App Hosting may run more than one instance and a deploy resets memory.
const EMAIL_HOURLY_CAP = 20;
// Resend has no timeout of its own. Without this a dropped connection leaves the
// drawer spinning with nothing to tell the user.
const EMAIL_SEND_TIMEOUT_MS = 15_000;

/**
 * Records that WhatsApp was OPENED for a contact. Deliberately not "sent": the CRM
 * cannot observe whether Eran pressed send inside WhatsApp, and a timeline that
 * claims delivery it never saw is worse than one that admits the limit.
 * Delegates to crmLogActivity so the touch refreshes last_activity_at and rescores
 * through exactly the same path as a logged call.
 */
export async function crmLogWhatsApp(input: { locale: string; contact_id: string }) {
  const t = getDict(input.locale).crm;
  return crmLogActivity({ locale: input.locale, contact_id: input.contact_id, type: 'whatsapp', body: t.waLogged });
}

/**
 * Sends one email to one contact and records it. The activity row is written only
 * after Resend accepts, so a timeline entry means "accepted for delivery".
 * Send-only: replies land in the mailbox, not here.
 */
export async function crmSendEmail(input: { locale: string; contact_id: string; subject: string; body: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  // Before the send, not at the log: a viewer's email would otherwise go out
  // and only its timeline row would be refused.
  if (!canWrite(c.ws.role)) return readonlyRefusal(input.locale);

  const subject = input.subject?.trim() ?? '';
  const body = input.body?.trim() ?? '';
  if (!subject) return { error: 'subject' };
  if (!body) return { error: 'body' };

  const { data: contact } = await c.supabase
    .from('crm_contacts')
    .select('id, full_name, email')
    .eq('id', input.contact_id).eq('workspace_id', c.ws.workspaceId).maybeSingle();
  if (!contact) return { error: 'notfound' };
  if (!contact.email) return { error: 'noemail' };

  // hourly cap, per workspace
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { data: recent } = await c.supabase
    .from('crm_activities')
    .select('created_at')
    .eq('workspace_id', c.ws.workspaceId).eq('type', 'email')
    .gte('created_at', hourAgo)
    .order('created_at', { ascending: true });
  if ((recent?.length ?? 0) >= EMAIL_HOURLY_CAP) {
    const oldest = recent?.[0]?.created_at as string | undefined;
    const resetAt = oldest ? new Date(new Date(oldest).getTime() + 3_600_000) : new Date(Date.now() + 3_600_000);
    return { error: 'rate', resetAt: resetAt.toISOString() };
  }

  if (!process.env.RESEND_API_KEY) return { error: 'unavailable' };

  try {
    const { Resend } = await import('resend');
    const resend = new Resend(process.env.RESEND_API_KEY);
    const from = process.env.RESEND_FROM ?? 'HELIX <noreply@helix.co.il>';
    const sent = await Promise.race([
      resend.emails.send({ from, to: contact.email as string, subject, text: body }),
      new Promise<{ error: { message: string } }>((resolve) =>
        setTimeout(() => resolve({ error: { message: 'timeout' } }), EMAIL_SEND_TIMEOUT_MS)
      ),
    ]);
    if (sent && 'error' in sent && sent.error) {
      console.error('[crmSendEmail]', sent.error.message);
      return { error: 'failed' };
    }
  } catch (e) {
    console.error('[crmSendEmail]', e instanceof Error ? e.message : 'unknown');
    return { error: 'failed' };
  }

  // Only now is it true that an email went out.
  const logged = await crmLogActivity({
    locale: input.locale, contact_id: input.contact_id, type: 'email',
    body: `${subject}\n\n${body}`,
  });
  if (logged && 'error' in logged && logged.error) {
    // The email is gone; failing to log it must not read as a failed send.
    console.error('[crmSendEmail] sent but not logged:', logged.error);
  }
  return { ok: true };
}

// ---------- סוכנות: ניהול לקוחות + מעבר ביניהם ----------

/** All workspaces the current user can act in (own + agency clients). Powers the switcher. */
export async function crmListWorkspaces(): Promise<{ ok: false; error: string } | { ok: true; workspaces: AccessibleWorkspace[]; activeId: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  const workspaces = await listAccessibleWorkspaces({ id: c.user.id });
  return { ok: true, workspaces, activeId: c.ws.workspaceId };
}

/** Switch the active workspace (agency admins operating inside a client). Validated in getWorkspace. */
export async function crmSetActiveWorkspace(workspaceId: string): Promise<{ ok: boolean; error?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  const allowed = await listAccessibleWorkspaces({ id: c.user.id });
  if (!allowed.some((w) => w.id === workspaceId)) return { ok: false, error: 'forbidden' };
  (await cookies()).set(ACTIVE_WS_COOKIE, workspaceId, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30,
  });
  return { ok: true };
}

// A client workspace's name: what the Team screen's card allows.
const CLIENT_NAME_MAX = 80;

/**
 * Turn the current workspace into an agency + add a client workspace beneath it,
 * from the Team screen's card. Admin only, and only from a workspace that is not
 * itself a client: listAccessibleWorkspaces resolves one level of agency → client,
 * so a client of a client would surface under the wrong parent.
 */
export async function crmCreateClientWorkspace(input: { locale: string; name: string }): Promise<{ ok: boolean; error?: string; id?: string; message?: string }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!isAdminRole(c.ws.role)) return adminRefusal(input.locale);
  const t = getDict(input.locale).crm;
  const name = input.name?.trim();
  if (!name) return { ok: false, error: 'invalid' };
  if (Array.from(name).length > CLIENT_NAME_MAX) return { ok: false, error: 'invalid', message: t.errClientNameLong };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: 'workspace' };
  const { data: here } = await admin.from('crm_workspaces').select('parent_workspace_id').eq('id', c.ws.workspaceId).maybeSingle();
  if (here?.parent_workspace_id) return { ok: false, error: 'forbidden', message: t.errClientNested };
  // mark the parent as an agency (idempotent) + create the client beneath it
  await admin.from('crm_workspaces').update({ plan: 'agency' }).eq('id', c.ws.workspaceId);
  const { data: child, error } = await admin
    .from('crm_workspaces').insert({ name, created_by: c.user.id, parent_workspace_id: c.ws.workspaceId })
    .select('id').single();
  if (error || !child) return { ok: false, error: 'failed', message: t.errClientFailed };
  await admin.from('crm_members').insert({ workspace_id: child.id, user_id: c.user.id, role: 'agency_admin' });
  revalidatePath(`/${input.locale}/dashboard/crm`);
  revalidatePath(`/${input.locale}/dashboard/crm/team`);
  return { ok: true, id: child.id as string };
}

// ---------- ניהול צוות (admin בלבד) ----------

export async function crmInviteMember(input: { locale: string; email: string; role?: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (c.ws.role !== 'admin') return adminRefusal(input.locale);
  const email = input.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'invalid' };
  // Refuse an unknown role rather than collapsing it to 'member' — a typo
  // must not silently hand out write access.
  const role = input.role ?? 'member';
  if (!isAssignableRole(role)) return { error: 'role', message: getDict(input.locale).crm.errInvalidRole };
  const admin = createAdminClient();
  if (!admin) return { error: 'workspace' };

  // סדר הפעולות חשוב: שורת ההזמנה חייבת להיות בטבלה לפני יצירת המשתמש,
  // כי הטריגר handle_new_user בודק מולה ודוחה כל מייל שאין לו הזמנה.
  const { error: invErr } = await admin.from('crm_invites').upsert(
    { workspace_id: c.ws.workspaceId, email, role, invited_by: c.user.id },
    { onConflict: 'workspace_id,email' }
  );
  // Without the invite row the auth trigger rejects the user, so stop here.
  if (invErr) {
    console.error('[crmInviteMember] invite row', invErr.message);
    return { error: 'failed' };
  }

  // יוצר את המשתמש ב-auth ושולח מייל הזמנה. בלי זה, מוזמן חדש תקוע:
  // טופס ה-magic link רץ עם shouldCreateUser:false ולכן מסרב ליצור משתמש
  // שלא קיים, אז המסלול היחיד שנשאר לו היה OAuth.
  // אם המשתמש כבר קיים — Supabase מחזיר שגיאה, וזה בסדר גמור.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/${input.locale}`,
  });
  if (inviteErr && !/already|exists|registered/i.test(inviteErr.message)) {
    console.error('[crmInviteMember] inviteUserByEmail', inviteErr.message);
  }

  revalidatePath(`/${input.locale}/dashboard/crm/team`);
  return { ok: true };
}

// ---------- מפתחות API (admin בלבד) ----------

export async function crmCreateApiKey(input: { locale: string; name: string; scopes?: string[] }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (c.ws.role !== 'admin') return { error: 'forbidden' };
  const name = input.name?.trim();
  if (!name) return { error: 'invalid' };
  const admin = createAdminClient();
  if (!admin) return { error: 'workspace' };
  const scopes = (input.scopes?.length ? input.scopes : [...API_SCOPES]).filter(isScope);
  if (!scopes.length) return { error: 'invalid' };
  const { raw, hash, prefix } = generateKey();
  const { error } = await admin.from('crm_api_keys').insert({
    workspace_id: c.ws.workspaceId, name, key_hash: hash, prefix, scopes, created_by: c.user.id,
  });
  if (error) return { error: 'failed' };
  revalidatePath(`/${input.locale}/dashboard/crm/api`);
  return { ok: true, key: raw }; // מוצג פעם אחת בלבד
}

export async function crmRevokeApiKey(input: { locale: string; id: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (c.ws.role !== 'admin') return { error: 'forbidden' };
  const admin = createAdminClient();
  if (!admin) return { error: 'workspace' };
  await admin.from('crm_api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', input.id).eq('workspace_id', c.ws.workspaceId);
  revalidatePath(`/${input.locale}/dashboard/crm/api`);
  return { ok: true };
}

export async function crmSetRole(input: { locale: string; userId: string; role: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (c.ws.role !== 'admin') return adminRefusal(input.locale);
  const role = input.role;
  if (!isAssignableRole(role)) return { error: 'role', message: getDict(input.locale).crm.errInvalidRole };
  const admin = createAdminClient();
  if (!admin) return { error: 'workspace' };
  await admin.from('crm_members').update({ role }).eq('workspace_id', c.ws.workspaceId).eq('user_id', input.userId);
  revalidatePath(`/${input.locale}/dashboard/crm/team`);
  return { ok: true };
}

export async function crmRemoveMember(input: { locale: string; userId?: string; email?: string }) {
  const c = await ctx();
  if (!c.ok) return { error: c.error };
  if (c.ws.role !== 'admin') return { error: 'forbidden' };
  if (input.userId && input.userId === c.user.id) return { error: 'self' };
  const admin = createAdminClient();
  if (!admin) return { error: 'workspace' };
  if (input.userId) {
    await admin.from('crm_members').delete().eq('workspace_id', c.ws.workspaceId).eq('user_id', input.userId);
  } else if (input.email) {
    await admin.from('crm_invites').delete().eq('workspace_id', c.ws.workspaceId).ilike('email', input.email);
  }
  revalidatePath(`/${input.locale}/dashboard/crm/team`);
  return { ok: true };
}

/**
 * Bulk action on stalled deals (the stalled screen's toolbar): mark the chosen
 * deals lost, or create a revival follow-up task per deal. One auth context,
 * workspace-scoped update; affected contacts rescore.
 */
export async function crmBulkStalled(
  locale: string,
  ids: string[],
  op: 'lost' | 'task'
): Promise<{ ok: false; error: string } | { ok: true; acted: number }> {
  const c = await ctx();
  if (!c.ok) return { ok: false, error: c.error };
  if (!canWrite(c.ws.role)) return { ok: false, error: 'readonly' };
  const clean = [...new Set(ids)].filter((x) => typeof x === 'string' && x.length > 10).slice(0, 100);
  if (!clean.length) return { ok: false, error: 'empty' };

  const { data: rows } = await c.supabase
    .from('crm_deals')
    .select('id, title, contact_id')
    .eq('workspace_id', c.ws.workspaceId)
    .in('id', clean);
  const deals = (rows ?? []) as { id: string; title: string | null; contact_id: string | null }[];
  if (!deals.length) return { ok: false, error: 'notfound' };

  if (op === 'lost') {
    const { error } = await c.supabase
      .from('crm_deals')
      .update({ stage: 'lost', status: 'lost' })
      .eq('workspace_id', c.ws.workspaceId)
      .in('id', deals.map((d) => d.id));
    if (error) return { ok: false, error: 'failed' };
  } else {
    const due = todayInIsrael();
    const tasks = deals.map((d) => ({
      workspace_id: c.ws.workspaceId,
      contact_id: d.contact_id,
      title: `להחיות את העסקה: ${d.title ?? ''}`.trim(),
      due_date: due,
      priority: 'high',
    }));
    const { error } = await c.supabase.from('crm_tasks').insert(tasks);
    if (error) return { ok: false, error: 'failed' };
  }

  // Closed deals move their people's scores; revival tasks don't.
  if (op === 'lost') {
    const contactIds = [...new Set(deals.map((d) => d.contact_id).filter(Boolean))] as string[];
    for (const cid of contactIds) await rescoreContact(c.supabase, c.ws.workspaceId, cid);
  }
  rev(locale);
  revalidatePath(`/${locale}/dashboard/crm/stalled`);
  return { ok: true, acted: deals.length };
}
