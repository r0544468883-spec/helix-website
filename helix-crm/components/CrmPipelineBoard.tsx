'use client';

import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Phone, MessageCircle, Mail, CheckSquare, CalendarDays, StickyNote,
  Plus, MoreHorizontal, X, Check, GripVertical, ArrowLeftRight, Building2, Search,
} from 'lucide-react';
import {
  crmMoveDealToStage, crmCreateStage, crmUpdateStage, crmDeleteStage, crmCreateDeal,
  crmCreateSavedView, crmDeleteSavedView, crmCreatePipeline,
} from '@/app/crm-actions';

export type SavedViewItem = { id: string; name: string; filters: Record<string, unknown> };
export type PipelineItem = { id: string; name: string; is_default: boolean; position: number };

export type BoardStage = { id: string; name: string; color: string; position: number; is_won: boolean; is_lost: boolean };
export type BoardDeal = {
  id: string; title: string; value: number; currency: string;
  stageId: string | null; contactId: string | null; contactName: string;
  source: string | null; score: number | null; activity: Record<string, number>;
};

// Soft palette offered when creating / recoloring a stage.
const PALETTE = ['#F43F5E', '#F59E0B', '#FBBF24', '#38BDF8', '#7C3AED', '#A78BFA', '#FB923C', '#10B981', '#14B8A6', '#94A3B8'];
const ACTIVITY_ICONS: { key: string; Icon: typeof Phone; label: string }[] = [
  { key: 'call', Icon: Phone, label: 'שיחות' },
  { key: 'whatsapp', Icon: MessageCircle, label: 'וואטסאפ' },
  { key: 'email', Icon: Mail, label: 'מיילים' },
  { key: 'meeting', Icon: CalendarDays, label: 'פגישות' },
  { key: 'task', Icon: CheckSquare, label: 'משימות' },
  { key: 'note', Icon: StickyNote, label: 'הערות' },
];

function money(v: number, currency: string) {
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₪';
  return `${sym}${Math.round(v).toLocaleString('he-IL')}`;
}
function tint(hex: string, alpha: number) {
  return `color-mix(in srgb, ${hex} ${Math.round(alpha * 100)}%, transparent)`;
}

export default function CrmPipelineBoard({
  locale, stages: initialStages, deals: initialDeals, readOnly, views = [], pipelines = [], activePipelineId = null,
}: {
  locale: string; stages: BoardStage[]; deals: BoardDeal[]; readOnly: boolean; views?: SavedViewItem[];
  pipelines?: PipelineItem[]; activePipelineId?: string | null;
}) {
  const router = useRouter();
  const he = locale !== 'en';
  const base = `/${locale}/dashboard`;
  const [stages, setStages] = useState(initialStages);
  const [deals, moveDeal] = useOptimistic(
    initialDeals,
    (state: BoardDeal[], m: { id: string; stageId: string }) => state.map((d) => (d.id === m.id ? { ...d, stageId: m.stageId } : d)),
  );
  const [, startMove] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [menuStage, setMenuStage] = useState<string | null>(null);
  const [addingStage, setAddingStage] = useState(false);
  const [moveCard, setMoveCard] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [src, setSrc] = useState('');
  const [sort, setSort] = useState<'recent' | 'value' | 'name'>('recent');
  const [activeView, setActiveView] = useState<string | null>(null);
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState('');
  const [, startViewTx] = useTransition();
  const [newPipe, setNewPipe] = useState(false);
  const [pipeName, setPipeName] = useState('');

  function switchPipeline(id: string) { router.push(`${base}/crm/board?pipeline=${id}`); }
  function createPipeline() {
    const name = pipeName.trim(); if (!name) return;
    startViewTx(async () => {
      const r = await crmCreatePipeline({ locale, name });
      setPipeName(''); setNewPipe(false);
      if ('ok' in r && r.ok) router.push(`${base}/crm/board?pipeline=${r.id}`);
    });
  }

  function applyView(v: SavedViewItem) {
    const f = (v.filters ?? {}) as { q?: string; src?: string; sort?: string };
    setQ(f.q ?? ''); setSrc(f.src ?? ''); setSort((f.sort as typeof sort) ?? 'recent'); setActiveView(v.id);
  }
  function resetView() { setQ(''); setSrc(''); setSort('recent'); setActiveView(null); }
  function saveView() {
    const name = viewName.trim(); if (!name) return;
    startViewTx(async () => {
      const r = await crmCreateSavedView({ locale, scope: 'board', name, filters: { q, src, sort } });
      setViewName(''); setSavingView(false);
      if ('ok' in r && r.ok) router.refresh();
    });
  }
  function removeView(id: string) {
    startViewTx(async () => { await crmDeleteSavedView({ locale, id }); if (activeView === id) resetView(); router.refresh(); });
  }

  const sources = useMemo(() => Array.from(new Set(deals.map((d) => d.source).filter(Boolean))) as string[], [deals]);

  const byStage = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const m = new Map<string, BoardDeal[]>();
    for (const s of stages) m.set(s.id, []);
    for (const d of deals) {
      if (src && d.source !== src) continue;
      if (needle && !`${d.contactName} ${d.source ?? ''} ${d.title} ${d.value}`.toLowerCase().includes(needle)) continue;
      if (d.stageId && m.has(d.stageId)) m.get(d.stageId)!.push(d);
    }
    if (sort !== 'recent') {
      for (const list of m.values()) {
        list.sort((a, b) => (sort === 'value' ? b.value - a.value : a.contactName.localeCompare(b.contactName, 'he')));
      }
    }
    return m;
  }, [stages, deals, q, src, sort]);

  function doMove(dealId: string, stageId: string) {
    const d = deals.find((x) => x.id === dealId);
    if (!d || d.stageId === stageId) return;
    startMove(async () => {
      moveDeal({ id: dealId, stageId });
      const res = await crmMoveDealToStage({ locale, dealId, stageId });
      if (!res.ok) router.refresh();
    });
  }

  const T = he
    ? { title: 'הזדמנויות', deals: 'עסקאות', addStage: 'טור חדש', addDeal: 'הוסף', rename: 'שינוי שם', color: 'צבע', remove: 'מחיקת הטור', moveTo: 'העבר לטור', stageName: 'שם הטור', create: 'יצירה', cancel: 'ביטול', dealTitle: 'כותרת ההזדמנות', value: 'שווי', empty: 'אין הזדמנויות בטור הזה', noSource: 'ללא מקור' }
    : { title: 'Opportunities', deals: 'deals', addStage: 'New column', addDeal: 'Add', rename: 'Rename', color: 'Color', remove: 'Delete column', moveTo: 'Move to', stageName: 'Column name', create: 'Create', cancel: 'Cancel', dealTitle: 'Opportunity title', value: 'Value', empty: 'No opportunities here', noSource: 'No source' };

  const totalValue = deals.reduce((s, d) => s + d.value, 0);

  return (
    <div className="plug-ambient min-h-[70vh]">
      <style>{CSS}</style>
      <div className="px-4 md:px-8 pt-7 pb-3">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-[26px] md:text-[30px] font-extrabold tracking-tight"><span className="plug-gradient-text">{T.title}</span></h1>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {pipelines.length > 0 && (
                <select value={activePipelineId ?? ''} onChange={(e) => { if (e.target.value === '__new__') setNewPipe(true); else switchPipeline(e.target.value); }}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-bold text-ink focus:outline-none focus:border-brand/50">
                  {pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  {!readOnly && <option value="__new__">＋ {he ? 'תהליך חדש' : 'New pipeline'}</option>}
                </select>
              )}
              {newPipe && !readOnly && (
                <span className="inline-flex items-center gap-1">
                  <input autoFocus value={pipeName} onChange={(e) => setPipeName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && createPipeline()}
                    placeholder={he ? 'שם התהליך' : 'Pipeline name'} dir="auto" className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] w-[130px]" />
                  <button onClick={createPipeline} className="cpb-tab cpb-tab-on"><Check size={13} /></button>
                  <button onClick={() => setNewPipe(false)} className="cpb-tab"><X size={13} /></button>
                </span>
              )}
              <span className="text-[13px] text-ink-secondary">{deals.length} {T.deals} · <span className="font-semibold text-ink">{money(totalValue, 'ILS')}</span></span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={15} className="absolute inset-inline-start-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" style={{ insetInlineStart: 10 }} aria-hidden />
              <input
                value={q} onChange={(e) => setQ(e.target.value)}
                placeholder={he ? 'חיפוש…' : 'Search…'} aria-label={he ? 'חיפוש הזדמנויות' : 'Search opportunities'}
                className="rounded-xl border border-border bg-surface ps-8 pe-3 py-2.5 text-[14px] w-[160px] focus:w-[220px] focus:outline-none focus:border-brand/50 transition-all"
                style={{ paddingInlineStart: 30 }}
              />
            </div>
            <Link href={`${base}/crm`} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2.5 text-[14px] font-semibold text-ink-secondary hover:text-ink hover:border-brand/40 transition">
              <ArrowLeftRight size={15} aria-hidden /> {he ? 'רשימת אנשי קשר' : 'Contacts list'}
            </Link>
          </div>
        </div>
      </div>

      {/* Saved view tabs */}
      <div className="px-4 md:px-8 pb-2 flex items-center gap-1.5 flex-wrap">
        <button onClick={resetView} className={`cpb-tab${activeView === null ? ' cpb-tab-on' : ''}`}>{he ? 'הכל' : 'All'}</button>
        {views.map((v) => (
          <span key={v.id} className={`cpb-tab-wrap${activeView === v.id ? ' cpb-tab-on' : ''}`}>
            <button onClick={() => applyView(v)} className="cpb-tab-label" dir="auto">{v.name}</button>
            {!readOnly && <button onClick={() => removeView(v.id)} className="cpb-tab-x" aria-label={he ? 'מחיקת תצוגה' : 'Delete view'}><X size={11} /></button>}
          </span>
        ))}
        {!readOnly && (savingView ? (
          <span className="inline-flex items-center gap-1">
            <input autoFocus value={viewName} onChange={(e) => setViewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveView()}
              placeholder={he ? 'שם התצוגה' : 'View name'} dir="auto" className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] w-[120px]" />
            <button onClick={saveView} className="cpb-tab cpb-tab-on"><Check size={13} /></button>
            <button onClick={() => setSavingView(false)} className="cpb-tab"><X size={13} /></button>
          </span>
        ) : (
          <button onClick={() => setSavingView(true)} className="cpb-tab inline-flex items-center gap-1 text-brand-ink"><Plus size={13} /> {he ? 'שמור תצוגה' : 'Save view'}</button>
        ))}
      </div>

      {/* Filter + sort bar */}
      <div className="px-4 md:px-8 pb-3 flex items-center gap-2 flex-wrap">
        <select value={src} onChange={(e) => setSrc(e.target.value)} aria-label={he ? 'סינון לפי מקור' : 'Filter by source'}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-[13px] text-ink-secondary focus:outline-none focus:border-brand/50">
          <option value="">{he ? 'כל המקורות' : 'All sources'}</option>
          {sources.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={he ? 'מיון' : 'Sort'}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-[13px] text-ink-secondary focus:outline-none focus:border-brand/50">
          <option value="recent">{he ? 'מיון: אחרונים' : 'Sort: recent'}</option>
          <option value="value">{he ? 'מיון: שווי גבוה' : 'Sort: value'}</option>
          <option value="name">{he ? 'מיון: שם' : 'Sort: name'}</option>
        </select>
        {(src || q) && (
          <button onClick={() => { setSrc(''); setQ(''); }} className="text-[13px] text-brand-ink font-semibold">
            {he ? 'ניקוי' : 'Clear'}
          </button>
        )}
      </div>

      {/* The board — one scrollable row of columns. */}
      <div className="cpb-scroll px-4 md:px-8 pb-10">
        {stages.map((s) => {
          const list = byStage.get(s.id) ?? [];
          const sum = list.reduce((a, d) => a + d.value, 0);
          const isOver = overStage === s.id;
          return (
            <section
              key={s.id}
              className={`cpb-col${isOver ? ' cpb-col-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOverStage(s.id); }}
              onDragLeave={() => setOverStage((v) => (v === s.id ? null : v))}
              onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain') || dragId; if (id) doMove(id, s.id); setDragId(null); setOverStage(null); }}
            >
              <header className="cpb-col-head" style={{ background: tint(s.color, 0.14), borderColor: tint(s.color, 0.35) }}>
                <span className="size-2.5 rounded-full shrink-0" style={{ background: s.color }} aria-hidden />
                <strong className="text-[14px] text-ink truncate flex-1" dir="auto">{s.name}</strong>
                <span className="text-[12px] text-ink-secondary tabular-nums shrink-0">{list.length}</span>
                {!readOnly && (
                  <button className="cpb-col-menu" aria-label={T.rename} onClick={() => setMenuStage(menuStage === s.id ? null : s.id)}>
                    <MoreHorizontal size={16} />
                  </button>
                )}
                {menuStage === s.id && !readOnly && (
                  <StageMenu locale={locale} stage={s} stages={stages} he={he} T={T}
                    onClose={() => setMenuStage(null)}
                    onLocal={(patch) => setStages((st) => st.map((x) => (x.id === s.id ? { ...x, ...patch } : x)))}
                    onRemoved={() => { setStages((st) => st.filter((x) => x.id !== s.id)); router.refresh(); }}
                  />
                )}
              </header>
              <div className="cpb-col-sum" style={{ color: s.color }}>{money(sum, 'ILS')}</div>

              <div className="cpb-col-body">
                {list.length === 0 && <p className="text-[12.5px] text-ink-muted px-1 py-6 text-center">{T.empty}</p>}
                {list.map((d) => (
                  <article
                    key={d.id}
                    draggable={!readOnly}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.id); setDragId(d.id); }}
                    onDragEnd={() => { setDragId(null); setOverStage(null); }}
                    className={`cpb-card${dragId === d.id ? ' cpb-card-drag' : ''}`}
                  >
                    <div className="flex items-start gap-2">
                      {!readOnly && <GripVertical size={14} className="text-ink-soft mt-0.5 shrink-0 cursor-grab" aria-hidden />}
                      <div className="flex-1 min-w-0">
                        {d.contactId ? (
                          <Link href={`${base}/crm/${d.contactId}`} draggable={false} className="block text-[14px] font-semibold text-ink truncate hover:text-brand-ink" dir="auto">{d.contactName}</Link>
                        ) : (
                          <span className="block text-[14px] font-semibold text-ink truncate" dir="auto">{d.contactName}</span>
                        )}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {d.source && <span className="cpb-chip" dir="auto">{d.source}</span>}
                          <span className="text-[12.5px] font-bold text-brand-ink tabular-nums">{money(d.value, d.currency)}</span>
                        </div>
                      </div>
                      {d.contactName && <span className="cpb-avatar" aria-hidden>{d.contactName.trim().charAt(0)}</span>}
                    </div>

                    {/* activity icon row with counts */}
                    <div className="flex items-center gap-2.5 mt-2.5 pt-2 border-t border-border/70">
                      {ACTIVITY_ICONS.map(({ key, Icon, label }) => {
                        const n = d.activity[key] ?? 0;
                        return (
                          <span key={key} className={`cpb-act${n ? ' cpb-act-on' : ''}`} title={`${label}: ${n}`}>
                            <Icon size={14} aria-hidden />
                            {n > 0 && <span className="cpb-act-n">{n}</span>}
                          </span>
                        );
                      })}
                      {!readOnly && (
                        <button className="ms-auto cpb-move" onClick={() => setMoveCard(moveCard === d.id ? null : d.id)} aria-label={T.moveTo}>
                          <ArrowLeftRight size={14} />
                        </button>
                      )}
                    </div>
                    {moveCard === d.id && !readOnly && (
                      <div className="cpb-move-menu">
                        {stages.filter((x) => x.id !== d.stageId).map((x) => (
                          <button key={x.id} onClick={() => { doMove(d.id, x.id); setMoveCard(null); }} className="cpb-move-item">
                            <span className="size-2 rounded-full" style={{ background: x.color }} /> {x.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>

              {!readOnly && <AddDeal locale={locale} stageId={s.id} he={he} T={T} onDone={() => router.refresh()} />}
            </section>
          );
        })}

        {/* add a column */}
        {!readOnly && (
          <div className="cpb-addcol">
            {addingStage ? (
              <AddStage locale={locale} he={he} T={T} pipelineId={activePipelineId} onClose={() => setAddingStage(false)}
                onAdded={(s) => { setStages((st) => [...st, s]); setAddingStage(false); }} />
            ) : (
              <button className="cpb-addcol-btn" onClick={() => setAddingStage(true)}>
                <Plus size={17} /> {T.addStage}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Stage menu: rename, recolor, delete ──────────────────────────────────────
function StageMenu({ locale, stage, stages, he, T, onClose, onLocal, onRemoved }: {
  locale: string; stage: BoardStage; stages: BoardStage[]; he: boolean; T: Record<string, string>;
  onClose: () => void; onLocal: (p: Partial<BoardStage>) => void; onRemoved: () => void;
}) {
  const [name, setName] = useState(stage.name);
  const [pending, start] = useTransition();
  function saveName() {
    const n = name.trim(); if (!n || n === stage.name) { onClose(); return; }
    onLocal({ name: n });
    start(async () => { await crmUpdateStage({ locale, id: stage.id, name: n }); onClose(); });
  }
  function setColor(c: string) { onLocal({ color: c }); start(async () => { await crmUpdateStage({ locale, id: stage.id, color: c }); }); }
  function remove() {
    if (stages.length <= 1) return;
    start(async () => { const r = await crmDeleteStage({ locale, id: stage.id }); if ('ok' in r && r.ok) onRemoved(); });
  }
  return (
    <>
      <div className="cpb-backdrop" onClick={onClose} />
      <div className="cpb-menu" role="menu">
        <label className="block text-[11px] text-ink-muted mb-1">{T.stageName}</label>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveName()} onBlur={saveName} dir="auto"
          className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-[13px] mb-2.5" />
        <label className="block text-[11px] text-ink-muted mb-1">{T.color}</label>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {PALETTE.map((c) => (
            <button key={c} onClick={() => setColor(c)} aria-label={c}
              className="size-5 rounded-full ring-1 ring-ink/10" style={{ background: c, outline: stage.color === c ? '2px solid var(--color-ink)' : 'none', outlineOffset: 1 }} />
          ))}
        </div>
        <button onClick={remove} disabled={pending || stages.length <= 1} className="text-[12.5px] text-danger font-semibold disabled:opacity-40">{T.remove}</button>
      </div>
    </>
  );
}

// ── Add a new column ─────────────────────────────────────────────────────────
function AddStage({ locale, he, T, pipelineId, onClose, onAdded }: {
  locale: string; he: boolean; T: Record<string, string>; pipelineId: string | null; onClose: () => void; onAdded: (s: BoardStage) => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[4]);
  const [pending, start] = useTransition();
  function submit() {
    const n = name.trim(); if (!n) return;
    start(async () => { const r = await crmCreateStage({ locale, name: n, color, pipelineId: pipelineId ?? undefined }); if ('ok' in r && r.ok) onAdded(r.stage); });
  }
  return (
    <div className="cpb-col">
      <div className="cpb-col-head" style={{ background: tint(color, 0.14), borderColor: tint(color, 0.35) }}>
        <span className="size-2.5 rounded-full" style={{ background: color }} />
        <strong className="text-[14px] flex-1">{T.addStage}</strong>
        <button onClick={onClose} aria-label={T.cancel}><X size={15} /></button>
      </div>
      <div className="p-2.5 flex flex-col gap-2">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder={T.stageName} dir="auto"
          className="w-full rounded-lg border border-border bg-bg px-2.5 py-2 text-[13.5px]" />
        <div className="flex flex-wrap gap-1.5">
          {PALETTE.map((c) => (
            <button key={c} onClick={() => setColor(c)} className="size-5 rounded-full ring-1 ring-ink/10" style={{ background: c, outline: color === c ? '2px solid var(--color-ink)' : 'none', outlineOffset: 1 }} aria-label={c} />
          ))}
        </div>
        <button onClick={submit} disabled={pending || !name.trim()} className="rounded-lg bg-brand text-on-brand px-3 py-2 text-[13.5px] font-semibold disabled:opacity-50">{T.create}</button>
      </div>
    </div>
  );
}

// ── Inline add-deal at the bottom of a column ────────────────────────────────
function AddDeal({ locale, stageId, he, T, onDone }: {
  locale: string; stageId: string; he: boolean; T: Record<string, string>; onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('');
  const [pending, start] = useTransition();
  function submit() {
    const ti = title.trim(); if (!ti) return;
    start(async () => {
      await crmCreateDeal({ locale, title: ti, value: Number(value) || 0, stage_id: stageId });
      setTitle(''); setValue(''); setOpen(false); onDone();
    });
  }
  if (!open) return <button className="cpb-adddeal" onClick={() => setOpen(true)}><Plus size={14} /> {T.addDeal}</button>;
  return (
    <div className="p-2 flex flex-col gap-1.5">
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder={T.dealTitle} dir="auto" className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-[13px]" />
      <div className="flex gap-1.5">
        <input value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder={T.value} inputMode="numeric" dir="ltr" className="flex-1 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-[13px]" />
        <button onClick={submit} disabled={pending || !title.trim()} className="rounded-lg bg-brand text-on-brand px-3 text-[13px] font-semibold disabled:opacity-50"><Check size={14} /></button>
      </div>
    </div>
  );
}

const CSS = `
.cpb-scroll{ display:flex; gap:14px; overflow-x:auto; scroll-snap-type:x proximity; -webkit-overflow-scrolling:touch; align-items:flex-start; }
.cpb-scroll::-webkit-scrollbar{ height:10px; } .cpb-scroll::-webkit-scrollbar-thumb{ background:var(--color-border-strong); border-radius:999px; }
.cpb-col{ scroll-snap-align:start; flex:0 0 288px; width:288px; background:color-mix(in srgb,var(--color-surface) 70%,transparent); border:1px solid var(--color-border); border-radius:16px; display:flex; flex-direction:column; max-height:calc(100vh - 190px); }
.cpb-col-over{ border-color:var(--color-brand); box-shadow:0 0 0 2px color-mix(in srgb,var(--color-brand) 25%,transparent); }
.cpb-col-head{ position:relative; display:flex; align-items:center; gap:7px; padding:9px 11px; border:1px solid; border-radius:15px 15px 0 0; }
.cpb-col-menu{ display:grid; place-items:center; color:var(--color-ink-muted); border-radius:6px; padding:1px; } .cpb-col-menu:hover{ color:var(--color-ink); background:color-mix(in srgb,var(--color-ink) 6%,transparent); }
.cpb-col-sum{ font-size:12px; font-weight:800; font-variant-numeric:tabular-nums; padding:6px 12px 2px; }
.cpb-col-body{ padding:6px 8px; display:flex; flex-direction:column; gap:8px; overflow-y:auto; flex:1; min-height:40px; scrollbar-width:thin; scrollbar-color:var(--color-border-strong) transparent; }
.cpb-col-body::-webkit-scrollbar{ width:6px; } .cpb-col-body::-webkit-scrollbar-thumb{ background:var(--color-border-strong); border-radius:999px; }
.cpb-card{ background:var(--color-surface); border:1px solid var(--color-border); border-radius:12px; padding:11px 12px; transition:border-color .18s ease, box-shadow .18s ease, transform .18s ease; }
.cpb-card:hover{ border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); box-shadow:0 8px 22px -14px rgba(16,185,129,.4); }
.cpb-card-drag{ opacity:.5; }
.cpb-chip{ font-size:11px; color:var(--color-ink-secondary); background:color-mix(in srgb,var(--color-ink) 6%,transparent); border-radius:999px; padding:1px 8px; }
.cpb-avatar{ display:grid; place-items:center; width:26px; height:26px; border-radius:50%; background:linear-gradient(135deg,var(--color-brand),var(--color-accent)); color:#fff; font-size:12px; font-weight:800; flex-shrink:0; }
.cpb-act{ display:inline-flex; align-items:center; gap:2px; color:var(--color-ink-soft); }
.cpb-act-on{ color:var(--color-brand-ink); }
.cpb-act-n{ font-size:10px; font-weight:800; font-variant-numeric:tabular-nums; }
.cpb-move{ display:grid; place-items:center; color:var(--color-ink-muted); border-radius:6px; padding:2px; } .cpb-move:hover{ color:var(--color-brand-ink); background:color-mix(in srgb,var(--color-brand) 10%,transparent); }
.cpb-move-menu{ margin-top:8px; display:flex; flex-direction:column; gap:2px; background:var(--color-bg); border:1px solid var(--color-border); border-radius:10px; padding:4px; }
.cpb-move-item{ display:flex; align-items:center; gap:7px; font-size:12.5px; color:var(--color-ink); padding:5px 7px; border-radius:7px; text-align:start; } .cpb-move-item:hover{ background:color-mix(in srgb,var(--color-brand) 9%,transparent); }
.cpb-adddeal{ display:flex; align-items:center; justify-content:center; gap:5px; margin:4px 8px 10px; padding:7px; border-radius:10px; border:1px dashed var(--color-border-strong); color:var(--color-ink-secondary); font-size:13px; font-weight:600; } .cpb-adddeal:hover{ border-color:var(--color-brand); color:var(--color-brand-ink); }
.cpb-addcol{ flex:0 0 220px; }
.cpb-addcol-btn{ width:100%; display:flex; align-items:center; justify-content:center; gap:6px; padding:13px; border-radius:16px; border:1px dashed var(--color-border-strong); color:var(--color-ink-secondary); font-size:14px; font-weight:700; } .cpb-addcol-btn:hover{ border-color:var(--color-brand); color:var(--color-brand-ink); background:color-mix(in srgb,var(--color-brand) 5%,transparent); }
.cpb-tab{ font-size:12.5px; font-weight:600; color:var(--color-ink-secondary); background:var(--color-surface); border:1px solid var(--color-border); border-radius:999px; padding:5px 12px; transition:all .15s ease; }
.cpb-tab:hover{ border-color:var(--color-brand-35,color-mix(in srgb,var(--color-brand) 35%,var(--color-border))); color:var(--color-ink); }
.cpb-tab-on{ background:color-mix(in srgb,var(--color-brand) 12%,transparent); border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); color:var(--color-ink); font-weight:700; }
.cpb-tab-wrap{ display:inline-flex; align-items:center; gap:2px; background:var(--color-surface); border:1px solid var(--color-border); border-radius:999px; padding-inline-end:6px; }
.cpb-tab-wrap.cpb-tab-on{ background:color-mix(in srgb,var(--color-brand) 12%,transparent); border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); }
.cpb-tab-label{ font-size:12.5px; font-weight:600; color:var(--color-ink); padding:5px 10px; }
.cpb-tab-x{ display:grid; place-items:center; color:var(--color-ink-muted); border-radius:50%; width:16px; height:16px; } .cpb-tab-x:hover{ color:var(--color-danger,#ef4444); background:color-mix(in srgb,var(--color-ink) 7%,transparent); }
.cpb-backdrop{ position:fixed; inset:0; z-index:40; }
.cpb-menu{ position:absolute; z-index:50; top:38px; inset-inline-end:6px; width:220px; background:var(--color-surface); border:1px solid var(--color-border); border-radius:12px; padding:11px; box-shadow:0 18px 44px -18px rgba(0,0,0,.4); }
@media (prefers-reduced-motion: reduce){ .cpb-card{ transition:none; } }
`;
