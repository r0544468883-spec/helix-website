import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getWorkspace, canWrite } from '@/lib/crm-workspace';
import CrmDealItems, { type DealItem } from '@/components/CrmDealItems';

export const dynamic = 'force-dynamic';
type Params = Promise<{ locale: string; id: string }>;

export default async function CrmDealPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  const he = locale !== 'en';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) notFound();
  const base = `/${locale}/dashboard`;

  const { data: deal } = await supabase
    .from('crm_deals')
    .select('id, title, value, currency, stage, status, contact_id, company_id, crm_contacts(full_name, email, phone)')
    .eq('id', id).eq('workspace_id', ws.workspaceId).maybeSingle();
  if (!deal) notFound();

  const { data: itemsData } = await supabase.from('crm_deal_items').select('id, name, qty, unit_price').eq('deal_id', id).eq('workspace_id', ws.workspaceId).order('position');
  const items = (itemsData ?? []) as DealItem[];
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  const contact = one(deal.crm_contacts as { full_name: string; email: string | null; phone: string | null } | { full_name: string; email: string | null; phone: string | null }[] | null);
  const readOnly = !canWrite(ws.role);

  return (
    <div className="plug-ambient print:bg-white">
      <div className="max-w-[760px] mx-auto px-5 md:px-10 pt-8 md:pt-10 pb-20">
        <Link href={deal.contact_id ? `${base}/crm/${deal.contact_id}` : `${base}/crm/board`} className="text-brand-ink text-[14px] font-semibold print:hidden">← {he ? 'חזרה' : 'Back'}</Link>

        <div className="flex items-start justify-between gap-4 mt-4 mb-6 flex-wrap">
          <div>
            <h1 className="font-display text-[24px] md:text-[28px] font-extrabold tracking-tight" dir="auto"><span className="plug-gradient-text">{deal.title}</span></h1>
            {contact && <p className="text-[14px] text-ink-secondary mt-1" dir="auto">{contact.full_name}{contact.email ? ` · ${contact.email}` : ''}</p>}
          </div>
          <div className="text-end">
            <p className="text-[12px] text-ink-muted">{he ? 'שווי העסקה' : 'Deal value'}</p>
            <p className="font-display text-[22px] font-extrabold text-brand-ink tabular-nums">{(deal.currency === 'USD' ? '$' : deal.currency === 'EUR' ? '€' : '₪')}{Math.round(deal.value ?? 0).toLocaleString('he-IL')}</p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 print:border-0 print:p-0">
          <CrmDealItems locale={locale} dealId={deal.id} items={items} currency={deal.currency ?? 'ILS'} readOnly={readOnly} />
        </div>

        <p className="text-[12px] text-ink-muted mt-3 print:mt-6">{he ? 'הוספת פריטים מעדכנת אוטומטית את שווי העסקה.' : 'Adding items updates the deal value automatically.'}</p>
      </div>
    </div>
  );
}
