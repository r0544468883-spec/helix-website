import { redirect } from 'next/navigation';
import Link from 'next/link';
import { KanbanSquare } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getWorkspace } from '@/lib/crm-workspace';
import { getDict } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Params = Promise<{ locale: string }>;

// Forecast: expected revenue from the pipeline. Each open stage gets a win
// probability from its order (later = likelier); the weighted sum + what is
// already closed-won is the forecast. No config needed — derived from the stages.
export default async function CrmForecastPage({ params }: { params: Params }) {
  const { locale } = await params;
  const he = locale !== 'en';
  const t = getDict(locale).crm;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) return <div className="max-w-[680px] mx-auto px-5 md:px-10 pt-20 text-center"><p className="text-ink-secondary">{t.setupPending}</p></div>;
  const base = `/${locale}/dashboard`;

  const [{ data: stagesData }, { data: dealsData }] = await Promise.all([
    supabase.from('crm_stages').select('id, name, color, position, is_won, is_lost').eq('workspace_id', ws.workspaceId).order('position'),
    supabase.from('crm_deals').select('value, status, stage_id').eq('workspace_id', ws.workspaceId).limit(5000),
  ]);

  type Stage = { id: string; name: string; color: string; position: number; is_won: boolean; is_lost: boolean };
  type Deal = { value: number | null; status: string; stage_id: string | null };
  const stages = (stagesData ?? []) as Stage[];
  const deals = (dealsData ?? []) as Deal[];

  // Open (non won/lost) stages, in order, get an even probability ladder.
  const openStages = stages.filter((s) => !s.is_won && !s.is_lost);
  const probOf = new Map<string, number>();
  openStages.forEach((s, i) => probOf.set(s.id, (i + 1) / (openStages.length + 1)));

  const sum = new Map<string, { count: number; value: number }>();
  let wonValue = 0, lostValue = 0;
  for (const d of deals) {
    const v = d.value ?? 0;
    if (d.status === 'won') { wonValue += v; continue; }
    if (d.status === 'lost') { lostValue += v; continue; }
    if (!d.stage_id) continue;
    const e = sum.get(d.stage_id) ?? { count: 0, value: 0 };
    e.count += 1; e.value += v; sum.set(d.stage_id, e);
  }

  const openValue = [...sum.values()].reduce((a, x) => a + x.value, 0);
  const weighted = openStages.reduce((a, s) => a + (sum.get(s.id)?.value ?? 0) * (probOf.get(s.id) ?? 0), 0);
  const forecast = weighted + wonValue;
  const money = (v: number) => `₪${Math.round(v).toLocaleString('he-IL')}`;
  const maxRow = Math.max(...openStages.map((s) => sum.get(s.id)?.value ?? 0), 1);

  const Stat = ({ label, value, hint, mint }: { label: string; value: string; hint?: string; mint?: boolean }) => (
    <div className="bg-surface border border-border rounded-2xl p-5">
      <p className="text-[13px] text-ink-muted">{label}</p>
      <p className={`font-display text-[27px] font-extrabold tracking-tight tabular-nums mt-1 ${mint ? 'text-brand-ink' : ''}`}>{value}</p>
      {hint && <p className="text-[12px] text-ink-muted mt-1">{hint}</p>}
    </div>
  );

  return (
    <div className="plug-ambient">
      <div className="max-w-[920px] mx-auto px-5 md:px-10 pt-8 md:pt-10 pb-20">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
          <div>
            <h1 className="font-display text-[26px] md:text-[30px] font-extrabold tracking-tight"><span className="plug-gradient-text">{he ? 'תחזית' : 'Forecast'}</span></h1>
            <p className="text-[14px] text-ink-secondary mt-1">{he ? 'כמה הכנסה הצנרת צפויה להביא, משוקלל לפי שלב.' : 'Expected revenue from your pipeline, weighted by stage.'}</p>
          </div>
          <Link href={`${base}/crm/board`} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2.5 text-[14px] font-semibold text-ink-secondary hover:text-ink hover:border-brand/40 transition">
            <KanbanSquare size={15} aria-hidden /> {he ? 'לוח ההזדמנויות' : 'Opportunities board'}
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8">
          <Stat label={he ? 'תחזית משוקללת' : 'Weighted forecast'} value={money(forecast)} mint hint={he ? 'כולל עסקאות שנסגרו' : 'incl. closed-won'} />
          <Stat label={he ? 'צנרת פתוחה' : 'Open pipeline'} value={money(openValue)} hint={he ? 'סכום כל העסקאות הפתוחות' : 'all open deals'} />
          <Stat label={he ? 'נסגר בהצלחה' : 'Closed won'} value={money(wonValue)} />
          <Stat label={he ? 'אבוד' : 'Lost'} value={money(lostValue)} />
        </div>

        <h2 className="font-display text-[15px] font-extrabold mb-3">{he ? 'צנרת לפי שלב' : 'Pipeline by stage'}</h2>
        <div className="bg-surface border border-border rounded-2xl p-5 flex flex-col gap-3.5">
          {openStages.length === 0 && <p className="text-ink-secondary text-[14px]">{he ? 'אין שלבים פתוחים.' : 'No open stages.'}</p>}
          {openStages.map((s) => {
            const e = sum.get(s.id) ?? { count: 0, value: 0 };
            const p = Math.round((probOf.get(s.id) ?? 0) * 100);
            return (
              <div key={s.id} className="grid grid-cols-[minmax(90px,140px)_minmax(0,1fr)_auto] items-center gap-3">
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold truncate">
                  <span className="size-2.5 rounded-full shrink-0" style={{ background: s.color }} />{s.name}
                  <span className="text-[11px] text-ink-muted">({p}%)</span>
                </span>
                <div className="h-[16px] rounded-md overflow-hidden bg-soft"><span className="block h-full rounded-md" style={{ width: `${Math.max((e.value / maxRow) * 100, e.value > 0 ? 5 : 0)}%`, background: s.color }} /></div>
                <span className="text-[12.5px] font-bold tabular-nums whitespace-nowrap">{money(e.value)} <span className="text-ink-muted font-normal">· {e.count}</span></span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
