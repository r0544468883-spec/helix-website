import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getDict } from '@/lib/i18n';
import { getWorkspace, canWrite } from '@/lib/crm-workspace';
import { crmEnsureStages } from '@/app/crm-actions';
import CrmPipelineBoard, { type BoardStage, type BoardDeal } from '@/components/CrmPipelineBoard';

export const dynamic = 'force-dynamic';

type Params = Promise<{ locale: string }>;
type Search = Promise<{ pipeline?: string }>;

// The opportunities board (HubSpot-style): a column per editable pipeline stage,
// each with a count + value sum; deal cards show the contact, source, value and
// a row of activity counts. This is the CRM's primary working surface.
export default async function CrmBoardPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale } = await params;
  const { pipeline: pipeParam } = await searchParams;
  const t = getDict(locale).crm;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) {
    return <div className="max-w-[680px] mx-auto px-5 md:px-10 pt-20 text-center"><p className="text-ink-secondary">{t.setupPending}</p></div>;
  }
  const readOnly = !canWrite(ws.role);

  // Make sure the workspace has a pipeline + stages (seeds defaults on first visit).
  await crmEnsureStages(locale).catch(() => {});

  const { data: pipesData } = await supabase.from('crm_pipelines').select('id, name, is_default, position').eq('workspace_id', ws.workspaceId).order('position');
  const pipelines = (pipesData ?? []) as { id: string; name: string; is_default: boolean; position: number }[];
  const activePipelineId = (pipeParam && pipelines.some((p) => p.id === pipeParam)) ? pipeParam
    : (pipelines.find((p) => p.is_default)?.id ?? pipelines[0]?.id ?? null);

  let stagesQuery = supabase.from('crm_stages').select('id, name, color, position, is_won, is_lost').eq('workspace_id', ws.workspaceId);
  if (activePipelineId) stagesQuery = stagesQuery.eq('pipeline_id', activePipelineId);
  const [{ data: stagesData }, { data: dealsData }, { data: viewsData }] = await Promise.all([
    stagesQuery.order('position', { ascending: true }),
    supabase.from('crm_deals').select('id, title, value, currency, stage_id, contact_id, crm_contacts(full_name, source, score)').eq('workspace_id', ws.workspaceId).order('created_at', { ascending: false }).limit(400),
    supabase.from('crm_saved_views').select('id, name, filters').eq('workspace_id', ws.workspaceId).eq('scope', 'board').order('position'),
  ]);
  const views = (viewsData ?? []) as { id: string; name: string; filters: Record<string, unknown> }[];

  const stages = (stagesData ?? []) as BoardStage[];
  type DealRow = { id: string; title: string; value: number | null; currency: string | null; stage_id: string | null; contact_id: string | null; crm_contacts: { full_name: string; source: string | null; score: number | null } | { full_name: string; source: string | null; score: number | null }[] | null };
  const rows = (dealsData ?? []) as DealRow[];

  // Activity counts per contact, by type — fed into each card's icon row.
  const contactIds = Array.from(new Set(rows.map((r) => r.contact_id).filter(Boolean))) as string[];
  const counts = new Map<string, Record<string, number>>();
  if (contactIds.length) {
    const { data: acts } = await supabase.from('crm_activities').select('contact_id, type').eq('workspace_id', ws.workspaceId).in('contact_id', contactIds).limit(5000);
    for (const a of (acts ?? []) as { contact_id: string | null; type: string }[]) {
      if (!a.contact_id) continue;
      const m = counts.get(a.contact_id) ?? {};
      m[a.type] = (m[a.type] ?? 0) + 1;
      counts.set(a.contact_id, m);
    }
  }

  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  const deals: BoardDeal[] = rows.map((r) => {
    const co = one(r.crm_contacts);
    return {
      id: r.id,
      title: r.title,
      value: r.value ?? 0,
      currency: r.currency ?? 'ILS',
      stageId: r.stage_id,
      contactId: r.contact_id,
      contactName: co?.full_name ?? r.title,
      source: co?.source ?? null,
      score: co?.score ?? null,
      activity: r.contact_id ? (counts.get(r.contact_id) ?? {}) : {},
    };
  });

  return (
    <CrmPipelineBoard locale={locale} stages={stages} deals={deals} readOnly={readOnly} views={views}
      pipelines={pipelines} activePipelineId={activePipelineId} />
  );
}
