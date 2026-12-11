import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { checkCronSecret } from '@/lib/cron-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const CRM_URL = 'https://crm.helix.co.il';
const FROM = process.env.REMINDERS_FROM ?? process.env.RESEND_FROM ?? 'HELIX CRM <crm@helix.co.il>';

// הדיג'סט היומי של ה-CRM: כל בוקר, מייל אחד לכל חבר workspace עם המשימות
// של היום, מה שבאיחור, ולידים חמים שלא נגעו בהם שבוע. נקרא ע"י pg_cron/Scheduler
// עם Authorization: Bearer DIGEST_SECRET. שליחה היא best-effort פר נמען.
export async function POST(request: Request) {
  if (!checkCronSecret(request, process.env.DIGEST_SECRET)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || !process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: 'missing config' }, { status: 500 });
  }
  const admin = createClient(supabaseUrl, serviceKey);
  const resend = new Resend(process.env.RESEND_API_KEY);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date()); // YYYY-MM-DD
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

  // Everything open and due, across all workspaces, in three queries.
  const [{ data: tasks }, { data: stale }, { data: members }] = await Promise.all([
    admin.from('crm_tasks')
      .select('workspace_id, title, due_date, contact_id, crm_contacts(full_name)')
      .eq('status', 'open').not('due_date', 'is', null).lte('due_date', today)
      .order('due_date').limit(2000),
    admin.from('crm_contacts')
      .select('workspace_id, id, full_name, score, status')
      .gte('score', 60).lt('last_activity_at', weekAgo)
      .not('status', 'in', '(declined,frozen,client,paid)')
      .order('score', { ascending: false }).limit(1000),
    admin.from('crm_members').select('workspace_id, user_id').limit(5000),
  ]);

  type TaskRow = { workspace_id: string; title: string; due_date: string; contact_id: string | null; crm_contacts: { full_name: string } | { full_name: string }[] | null };
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

  // Group per workspace.
  const byWs = new Map<string, { today: string[]; overdue: string[]; stale: string[] }>();
  const bucket = (ws: string) => {
    let b = byWs.get(ws);
    if (!b) { b = { today: [], overdue: [], stale: [] }; byWs.set(ws, b); }
    return b;
  };
  for (const t of (tasks ?? []) as TaskRow[]) {
    const who = one(t.crm_contacts)?.full_name;
    const line = who ? `${t.title} · ${who}` : t.title;
    (t.due_date === today ? bucket(t.workspace_id).today : bucket(t.workspace_id).overdue).push(line);
  }
  for (const c of (stale ?? []) as { workspace_id: string; full_name: string; score: number }[]) {
    bucket(c.workspace_id).stale.push(`${c.full_name} (ניקוד ${c.score})`);
  }

  // Who gets mail: every member of a workspace that has something to show.
  const wsWithContent = new Set([...byWs.entries()].filter(([, b]) => b.today.length || b.overdue.length || b.stale.length).map(([ws]) => ws));
  const userIds = Array.from(new Set(((members ?? []) as { workspace_id: string; user_id: string }[])
    .filter((m) => wsWithContent.has(m.workspace_id)).map((m) => m.user_id)));

  // Emails via the auth admin API (one call per user; volumes are small).
  const emailOf = new Map<string, string>();
  await Promise.all(userIds.map(async (uid) => {
    const { data } = await admin.auth.admin.getUserById(uid);
    const em = data?.user?.email;
    if (em && !em.endsWith('.local')) emailOf.set(uid, em);
  }));

  const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] as string));
  const section = (title: string, rows: string[], tone: string) => rows.length
    ? `<p style="margin:14px 0 4px;font-weight:700;color:${tone}">${title}</p><ul style="margin:0;padding-inline-start:18px">${rows.slice(0, 10).map((r) => `<li style="margin:3px 0">${esc(r)}</li>`).join('')}${rows.length > 10 ? `<li style="color:#888">ועוד ${rows.length - 10}…</li>` : ''}</ul>`
    : '';

  let sent = 0, failed = 0;
  for (const m of (members ?? []) as { workspace_id: string; user_id: string }[]) {
    const b = byWs.get(m.workspace_id);
    const to = emailOf.get(m.user_id);
    if (!b || !to || !(b.today.length || b.overdue.length || b.stale.length)) continue;
    const html = `<div dir="rtl" style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.65;color:#1a1a1a">
      <p style="font-size:17px;font-weight:800;margin:0 0 2px">בוקר טוב 👋</p>
      <p style="margin:0;color:#555">הנה היום שלך ב-CRM:</p>
      ${section(`⚠️ באיחור (${b.overdue.length})`, b.overdue, '#B91C1C')}
      ${section(`📋 להיום (${b.today.length})`, b.today, '#047857')}
      ${section(`🥶 לידים חמים שמחכים מעל שבוע (${b.stale.length})`, b.stale, '#B45309')}
      <p style="margin:18px 0 0"><a href="${CRM_URL}/he/dashboard/crm/board" style="display:inline-block;background:#10B981;color:#fff;font-weight:700;padding:9px 18px;border-radius:10px;text-decoration:none">פתיחת ה-CRM ←</a></p>
    </div>`;
    try {
      const r = await resend.emails.send({ from: FROM, to, subject: `היום שלך ב-CRM: ${b.overdue.length + b.today.length} משימות`, html });
      if (r.error) failed++; else sent++;
    } catch { failed++; }
  }

  return NextResponse.json({ ok: true, sent, failed, workspaces: wsWithContent.size });
}
