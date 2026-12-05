import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getDict, formatDate } from '@/lib/i18n';
import { scoreTier } from '@/lib/crm-score';
import { TIER_BADGE } from '@/lib/crm-tier';
import { getWorkspace, canWrite } from '@/lib/crm-workspace';
import CrmContactPanel from '@/components/CrmContactPanel';
import CrmAiAssist from '@/components/CrmAiAssist';
import { getAiSettings } from '@/lib/crm-ai';
import BidiParts from '@/components/BidiParts';
import CrmCustomValues from '@/components/CrmCustomValues';
import CrmMergeContact from '@/components/CrmMergeContact';
import type { CustomField } from '@/app/crm-actions';

export const dynamic = 'force-dynamic';

type Params = Promise<{ locale: string; id: string }>;

// The contact record, HubSpot-style: About panel (start side) · status path,
// activity logger, AI assistant and the timeline (center) · associations —
// company, deals, open tasks (end side).
export default async function CrmContactPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  const t = getDict(locale);
  const tc = t.crm;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) notFound();
  const base = `/${locale}/dashboard`;

  const { data: contact } = await supabase
    .from('crm_contacts')
    .select('id, full_name, email, phone, role_title, linkedin_url, status, score, source, notes, company_id, custom, crm_companies(name)')
    .eq('id', id)
    .eq('workspace_id', ws.workspaceId)
    .maybeSingle();
  if (!contact) notFound();

  const { data: cfData } = await supabase.from('crm_custom_fields').select('id, entity, key, label, type, options, position').eq('workspace_id', ws.workspaceId).eq('entity', 'contact').order('position');
  const customFields = (cfData ?? []) as CustomField[];

  const company = Array.isArray(contact.crm_companies) ? (contact.crm_companies[0] as { name: string } | undefined)?.name : (contact.crm_companies as { name: string } | null)?.name;

  const [{ data: acts }, { data: dls }, { data: tks }, ai] = await Promise.all([
    supabase.from('crm_activities').select('id, type, body, created_at').eq('contact_id', id).order('created_at', { ascending: false }).limit(50),
    supabase.from('crm_deals').select('id, title, value, stage, status').eq('contact_id', id).order('created_at', { ascending: false }),
    supabase.from('crm_tasks').select('id, title, due_date, priority').eq('contact_id', id).eq('status', 'open').order('due_date', { ascending: true }).limit(15),
    getAiSettings(ws.workspaceId),
  ]);
  const activities = (acts ?? []) as { id: string; type: string; body: string; created_at: string }[];
  const deals = (dls ?? []) as { id: string; title: string; value: number; stage: string; status: string }[];
  const tasks = (tks ?? []) as { id: string; title: string; due_date: string | null; priority: string }[];
  const tier = scoreTier(contact.score);

  const card = 'bg-surface border border-border rounded-2xl p-5';
  const h2 = 'font-display text-[14.5px] font-extrabold mb-3';

  return (
    <div className="plug-ambient">
      <div className="max-w-[1080px] mx-auto px-5 md:px-8 pt-8 pb-20">
        <Link href={`${base}/crm`} className="text-brand-ink text-[14px] font-semibold">← {tc.title}</Link>

        {/* header */}
        <div className="flex items-start gap-4 mt-4 mb-6 rise">
          <span className={`font-mono font-bold text-[20px] rounded-xl px-3 py-2 ${TIER_BADGE[tier]}`}>{contact.score}</span>
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(22px,3.5vw,30px)] font-extrabold tracking-tight" dir="auto">{contact.full_name}</h1>
            <p className="text-ink-secondary text-[14px]"><BidiParts parts={[contact.role_title, company]} /></p>
          </div>
        </div>

        {/* Quick actions: WhatsApp (real wa.me), payment request (coming soon) */}
        <div className="flex items-center gap-2 flex-wrap mb-5 rise" style={{ ['--d' as string]: '40ms' }}>
          {contact.phone && (
            <a href={`https://wa.me/${String(contact.phone).replace(/\D/g, '').replace(/^0/, '972')}`} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] text-white px-3.5 py-2 text-[13.5px] font-semibold hover:opacity-90 transition">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden><path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.38a9.86 9.86 0 004.73 1.2h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0012.04 2zm5.8 14.03c-.25.7-1.44 1.33-1.98 1.37-.53.05-.53.42-3.33-.7-2.8-1.1-4.5-3.96-4.63-4.15-.13-.18-1.1-1.46-1.1-2.78 0-1.33.7-1.98.94-2.25.25-.27.54-.34.72-.34l.52.01c.17.01.4-.06.62.48.25.6.84 2.07.91 2.22.07.15.12.32.02.5-.09.18-.14.3-.27.46l-.4.46c-.13.13-.27.28-.12.54.15.27.67 1.1 1.44 1.78.98.88 1.8 1.15 2.07 1.28.27.13.42.11.58-.07.15-.17.66-.77.84-1.04.17-.27.35-.22.58-.13.24.09 1.5.71 1.76.84.26.13.43.2.5.3.06.12.06.67-.19 1.37z"/></svg>
              WhatsApp
            </a>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border text-ink-muted px-3.5 py-2 text-[13.5px] font-semibold cursor-default" title={locale === 'en' ? 'Coming soon' : 'בקרוב'}>
            {locale === 'en' ? 'Payment request' : 'בקשת תשלום'}
            <span className="text-[10px] font-bold bg-ink/10 rounded-full px-1.5 py-0.5">{locale === 'en' ? 'soon' : 'בקרוב'}</span>
          </span>
          {canWrite(ws.role) && <CrmMergeContact locale={locale} keepId={contact.id} keepName={contact.full_name} />}
        </div>

        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_280px] items-start">
          {/* About (start side) */}
          <aside className={`${card} rise`} style={{ ['--d' as string]: '60ms' }}>
            <h2 className={h2}>{tc.coAbout}</h2>
            <dl className="flex flex-col gap-3 text-[13.5px]">
              {contact.email && <div><dt className="text-ink-muted text-[12px] mb-0.5">אימייל</dt><dd><a href={`mailto:${contact.email}`} className="text-brand-ink break-all" dir="ltr">{contact.email}</a></dd></div>}
              {contact.phone && <div><dt className="text-ink-muted text-[12px] mb-0.5">טלפון</dt><dd><a href={`tel:${contact.phone}`} className="text-ink" dir="ltr">{contact.phone}</a></dd></div>}
              {contact.linkedin_url && <div><dd><a href={contact.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-brand-ink">LinkedIn ↗</a></dd></div>}
              {contact.source && <div><dt className="text-ink-muted text-[12px] mb-0.5">מקור</dt><dd className="text-ink" dir="auto">{contact.source}</dd></div>}
              {contact.company_id && company && (
                <div><dt className="text-ink-muted text-[12px] mb-0.5">{tc.navCompanies}</dt>
                  <dd><Link href={`${base}/crm/companies/${contact.company_id}`} className="text-brand-ink inline-flex items-center gap-1.5" dir="auto"><Building2 size={13} aria-hidden />{company}</Link></dd></div>
              )}
              {contact.notes && <div><dt className="text-ink-muted text-[12px] mb-0.5">{tc.coNotes}</dt><dd className="text-ink-secondary whitespace-pre-line leading-relaxed" dir="auto">{String(contact.notes)}</dd></div>}
            </dl>
            <div className="mt-4 pt-4 border-t border-border">
              <CrmCustomValues locale={locale} entity="contact" recordId={contact.id} fields={customFields}
                values={(contact.custom ?? {}) as Record<string, string>} readOnly={!canWrite(ws.role)} base={base} />
            </div>
          </aside>

          {/* Center: status + logger, AI, timeline */}
          <div className="flex flex-col gap-4 min-w-0">
            <div className="rise" style={{ ['--d' as string]: '120ms' }}>
              <CrmContactPanel locale={locale} contactId={contact.id} contactName={contact.full_name} status={contact.status} readOnly={!canWrite(ws.role)} t={tc} />
            </div>
            <div className="rise" style={{ ['--d' as string]: '170ms' }}>
              <CrmAiAssist locale={locale} contactId={contact.id} configured={!!ai && ai.enabled} />
            </div>
            <section className={`${card} rise`} style={{ ['--d' as string]: '220ms' }}>
              <h2 className={h2}>{tc.timeline}</h2>
              {activities.length === 0 ? (
                <p className="text-ink-muted text-[14px]">{tc.noActivity}</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {activities.map((a) => (
                    <div key={a.id} className="flex gap-3">
                      <span className="text-[11px] font-bold uppercase text-brand-ink/80 w-16 shrink-0 pt-0.5">{(tc[`at_${a.type}` as keyof typeof tc] as string) ?? a.type}</span>
                      <div className="min-w-0 flex-1 border-s border-border ps-3">
                        <p className="text-[14px] text-ink whitespace-pre-line" dir="auto">{a.body}</p>
                        <span className="text-[11px] text-ink-muted">{formatDate(a.created_at, locale)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Associations (end side) */}
          <aside className="flex flex-col gap-4">
            <div className={`${card} rise`} style={{ ['--d' as string]: '180ms' }}>
              <h2 className={h2}>{tc.relatedDeals} <span className="text-ink-muted font-semibold">{deals.length}</span></h2>
              <div className="flex flex-col">
                {deals.length === 0 && <p className="text-ink-muted text-[13px]">—</p>}
                {deals.map((d) => (
                  <Link key={d.id} href={`${base}/crm/deals/${d.id}`} className="flex items-center justify-between gap-2 py-2 border-t first:border-t-0 border-border hover:text-brand-ink">
                    <span className="text-[13.5px] font-semibold text-ink truncate hover:text-brand-ink" dir="auto">{d.title}</span>
                    <span className="flex items-center gap-2 shrink-0 text-[12px]">
                      {d.value > 0 && <span className="text-brand-ink font-bold tabular-nums">₪{Math.round(d.value).toLocaleString()}</span>}
                      <span className="text-ink-muted border border-border rounded-full px-2 py-0.5">{(tc[`st_${d.stage}` as keyof typeof tc] as string) ?? d.stage}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className={`${card} rise`} style={{ ['--d' as string]: '240ms' }}>
              <h2 className={h2}>{tc.coOpenTasks} <span className="text-ink-muted font-semibold">{tasks.length}</span></h2>
              <div className="flex flex-col">
                {tasks.length === 0 && <p className="text-ink-muted text-[13px]">—</p>}
                {tasks.map((tk) => (
                  <div key={tk.id} className="py-2 border-t first:border-t-0 border-border">
                    <span className="block text-[13.5px] text-ink truncate" dir="auto">
                      {tk.priority === 'high' && <span className="text-danger me-1">⚑</span>}{tk.title}
                    </span>
                    {tk.due_date && <span className="block text-[11.5px] text-ink-muted" dir="auto">{tk.due_date}</span>}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
