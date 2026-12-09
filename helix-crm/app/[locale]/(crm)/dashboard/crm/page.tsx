import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getDict, plural } from '@/lib/i18n';
import { scoreTier } from '@/lib/crm-score';
import { needsTouch } from '@/lib/crm-status';
import { relativeDays } from '@/lib/crm-drawer-data';
import { getWorkspace, listAccessibleWorkspaces, canWrite } from '@/lib/crm-workspace';
import CrmAddContact from '@/components/CrmAddContact';
import CrmDealBoard from '@/components/CrmDealBoard';
import CrmContactList, { type ListContact } from '@/components/CrmContactList';
import CrmWorkspaceSwitcher from '@/components/CrmWorkspaceSwitcher';
import CrmContactDrawer from '@/components/CrmContactDrawer';
import CrmDrawerProvider, { CrmDrawerNotFound, type DrawerPreview } from '@/components/CrmDrawerProvider';
import CrmOnboarding from '@/components/CrmOnboarding';
import CrmContactStatusBoard from '@/components/CrmContactStatusBoard';

export const dynamic = 'force-dynamic';

type Params = Promise<{ locale: string }>;
// ?c=<id> is the open contact. The page never reads it: the drawer loads itself in
// the browser (CrmDrawerProvider), so opening a contact does not rebuild this page.
type Search = Promise<{ view?: string }>;

// How many contacts the board loads. Above this the list discloses that it is capped.
const CONTACT_LIMIT = 200;

export default async function CrmPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale } = await params;
  const { view } = await searchParams;
  const boardView = view === 'board';
  const base = `/${locale}/dashboard`;
  const t = getDict(locale);
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) {
    return (
      <div className="max-w-[680px] mx-auto px-5 md:px-10 pt-20 text-center">
        <p className="text-ink-secondary">{t.crm.setupPending}</p>
      </div>
    );
  }

  const [{ data: contactsData, count: contactCount }, { data: dealsData }, { data: companiesData }, tasksRes, workspaces, { data: contactViewsData }] = await Promise.all([
    supabase.from('crm_contacts').select('id, full_name, email, phone, role_title, status, score, source, company_id, last_activity_at, created_at, crm_companies(name)', { count: 'exact' }).eq('workspace_id', ws.workspaceId).order('score', { ascending: false }).limit(CONTACT_LIMIT),
    supabase.from('crm_deals').select('id, title, value, currency, stage, status, contact_id, crm_contacts(full_name)').eq('workspace_id', ws.workspaceId).order('created_at', { ascending: false }).limit(200),
    supabase.from('crm_companies').select('id, name').eq('workspace_id', ws.workspaceId).order('name'),
    // Open tasks, earliest due first. Scoped to the workspace rather than to the loaded
    // contact ids: at today's volume it is the same rows without a 200-id IN list.
    // Earliest due first, undated last, and the older of two equal ones first: the
    // drawer's next step uses the same order, so the row and the drawer agree.
    supabase.from('crm_tasks').select('contact_id, title, due_date').eq('workspace_id', ws.workspaceId).eq('status', 'open').not('contact_id', 'is', null).order('due_date', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).limit(1000),
    listAccessibleWorkspaces({ id: user.id }),
    // Saved views for the contacts board (only needed when the board view is shown).
    boardView
      ? supabase.from('crm_saved_views').select('id, name, filters').eq('workspace_id', ws.workspaceId).eq('scope', 'contacts').order('position')
      : Promise.resolve({ data: [] as { id: string; name: string; filters: Record<string, unknown> }[] }),
  ]);

  // A failed task lookup costs the task line, never the list.
  if (tasksRes.error) console.error('[crm home] open tasks', tasksRes.error.message);
  const nextTask = new Map<string, { title: string; due_date: string | null }>();
  for (const r of (tasksRes.error ? [] : tasksRes.data ?? []) as { contact_id: string; title: string; due_date: string | null }[]) {
    if (!nextTask.has(r.contact_id)) nextTask.set(r.contact_id, { title: r.title, due_date: r.due_date });
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const dayMonth = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric' });
  // "3.9.2026": the date a contact was added, on Israel's calendar.
  const addedDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Jerusalem' });

  const contacts = (contactsData ?? []).map((c: Record<string, unknown>) => ({
    ...c,
    company: Array.isArray(c.crm_companies) ? (c.crm_companies[0] as { name: string } | undefined)?.name : (c.crm_companies as { name: string } | null)?.name,
  })) as {
    id: string; full_name: string; email: string | null; phone: string | null; role_title: string | null;
    status: string; score: number; source: string | null; company?: string;
    last_activity_at: string | null; created_at: string | null;
  }[];

  const deals = (dealsData ?? []).map((d: Record<string, unknown>) => ({
    ...d,
    contactName: Array.isArray(d.crm_contacts) ? (d.crm_contacts[0] as { full_name: string } | undefined)?.full_name : (d.crm_contacts as { full_name: string } | null)?.full_name,
  })) as { id: string; title: string; value: number; currency: string; stage: string; status: string; contact_id: string | null; contactName?: string }[];

  const companies = (companiesData ?? []) as { id: string; name: string }[];
  const tc = t.crm;
  const readOnly = !canWrite(ws.role);

  // What each row already knows, so a contact's drawer opens with its header filled
  // before its contents arrive.
  const previews: Record<string, DrawerPreview> = Object.fromEntries(
    contacts.map((c) => [c.id, { full_name: c.full_name, status: c.status, role_title: c.role_title, company: c.company ?? null }]),
  );

  // דשבורד CRM — מדדים
  const hotCount = contacts.filter((c) => scoreTier(c.score) === 'hot').length;
  const openDeals = deals.filter((d) => d.status === 'open');
  const openValue = openDeals.reduce((a, d) => a + (d.value || 0), 0);
  const won = deals.filter((d) => d.status === 'won');
  const wonValue = won.reduce((a, d) => a + (d.value || 0), 0);
  const lostCount = deals.filter((d) => d.status === 'lost').length;
  const winRate = won.length + lostCount > 0 ? Math.round((won.length / (won.length + lostCount)) * 100) : 0;
  // One line of figures, not five tiles. With no deals the money figures would all be
  // zero, and a zero reads like a result, so they are left out until there is a deal.
  // Hebrew agreement: "איש קשר אחד", "שני אנשי קשר", "30 אנשי קשר", never "1 אנשי קשר".
  const figures = [plural(locale, contacts.length, { one: tc.figContactsOne, two: tc.figContactsTwo, other: tc.figContacts })];
  if (deals.length > 0) {
    figures.push(
      tc.figHot.replace('{n}', hotCount.toLocaleString()),
      tc.figOpen.replace('{v}', openValue.toLocaleString()),
      tc.figWon.replace('{v}', wonValue.toLocaleString()),
    );
    if (won.length + lostCount > 0) figures.push(tc.figWinRate.replace('{p}', String(winRate)));
  }

  const now = Date.now();
  const queue: ListContact[] = contacts.map((c) => {
    const task = nextTask.get(c.id);
    return {
      id: c.id,
      full_name: c.full_name,
      email: c.email,
      phone: c.phone,
      role_title: c.role_title,
      status: c.status,
      company: c.company,
      // מתי הליד נכנס (תאריך ישראלי), + המקור. חבר קהילת פרגונים מסומן כשליד
      // מ"מתנה" קיבל ניקוד עדיפות (40), כך שלא צריך עמודת DB נוספת.
      entryDate: c.created_at ? addedDate.format(new Date(c.created_at)) : null,
      source: c.source,
      fromCommunity: c.source === 'matana' && (c.score ?? 0) >= 40,
      lastTouch: relativeDays(c.last_activity_at, locale, tc.neverTouched),
      stale: needsTouch(c.status, c.last_activity_at, c.created_at, now),
      task: task ? {
        title: task.title,
        due: task.due_date ? dayMonth.format(new Date(`${task.due_date}T12:00:00Z`)) : null,
        overdue: !!task.due_date && task.due_date < todayIso,
      } : null,
    };
  });

  // The switcher shows only when there is a choice to make. With one workspace its
  // name is the page's visible title instead (DESIGN.md — CRM home header).
  const wsName = workspaces.find((w) => w.id === ws.workspaceId)?.name ?? 'CRM';
  const switcherShown = workspaces.length > 1;

  return (
    <CrmDrawerProvider locale={locale} previews={previews}>
    <div className="max-w-[1100px] mx-auto px-5 md:px-10 pt-8 pb-16">
      {/* Work first: a compact header, one line of figures, then the people. */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className={switcherShown ? 'sr-only' : 'font-display text-[20px] font-extrabold tracking-tight truncate'} dir="auto">{wsName}</h1>
          <CrmWorkspaceSwitcher locale={locale} workspaces={workspaces} activeId={ws.workspaceId} />
        </div>
        {!readOnly && <CrmAddContact locale={locale} companies={companies} t={tc} />}
      </div>
      <p className="flex flex-wrap gap-x-2 gap-y-1 text-[13px] text-ink-secondary mt-3 mb-6">
        {figures.map((f, i) => (
          <span key={i} className="whitespace-nowrap">{i > 0 && <span aria-hidden="true" className="text-ink-soft me-2">·</span>}{f}</span>
        ))}
      </p>

      {readOnly && (
        <p role="status" className="text-ink-secondary text-[13px] bg-surface border border-border rounded-xl px-4 py-3 mb-6">{tc.readonlyNotice}</p>
      )}

      <CrmDrawerNotFound text={tc.contactNotFound} />

      {!readOnly && (contactCount ?? 0) <= 5 && <CrmOnboarding locale={locale} base={`/${locale}/dashboard`} hasLeads={(contactCount ?? 0) > 0} />}

      {/* List ↔ Board toggle — the board drags contacts between statuses. */}
      <div className="flex items-center gap-1 mb-4 bg-soft border border-border rounded-xl p-1 w-fit">
        <a href={`${base}/crm`} className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition ${!boardView ? 'bg-brand text-on-brand shadow-sm' : 'text-ink-secondary hover:text-ink'}`}>{locale === 'en' ? 'List' : 'רשימה'}</a>
        <a href={`${base}/crm?view=board`} className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition ${boardView ? 'bg-brand text-on-brand shadow-sm' : 'text-ink-secondary hover:text-ink'}`}>{locale === 'en' ? 'Board' : 'לוח'}</a>
      </div>

      <div className="mb-12">
        {boardView ? (
          <CrmContactStatusBoard
            locale={locale}
            base={base}
            readOnly={readOnly}
            views={((contactViewsData ?? []) as { id: string; name: string; filters: Record<string, unknown> }[])}
            contacts={contacts.map((c) => ({ id: c.id, full_name: c.full_name, status: c.status, score: c.score, company: c.company ?? null, source: c.source }))}
          />
        ) : (
          <CrmContactList
            locale={locale}
            contacts={queue}
            capped={(contactCount ?? 0) > CONTACT_LIMIT}
            t={tc}
          />
        )}
      </div>

      <div>
        <CrmDealBoard locale={locale} deals={deals} contacts={contacts.map((c) => ({ id: c.id, name: c.full_name }))} readOnly={readOnly} t={tc} />
      </div>

      <CrmContactDrawer locale={locale} companies={companies} readOnly={readOnly} t={tc} />
    </div>
    </CrmDrawerProvider>
  );
}
