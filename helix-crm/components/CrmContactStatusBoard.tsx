'use client';

import { useMemo, useOptimistic, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GripVertical, ArrowLeftRight, Building2, Search, Plus, X, Check, CheckSquare, Square } from 'lucide-react';
import { crmUpdateContact, crmCreateSavedView, crmDeleteSavedView, crmBulkSetStatus } from '@/app/crm-actions';

export type BoardContact = {
  id: string; full_name: string; status: string; score: number | null;
  company: string | null; source: string | null;
};
export type SavedViewItem = { id: string; name: string; filters: Record<string, unknown> };

// The contact statuses as board columns (path first, then exits), each with a hue.
// Labels mirror the dict's cs_* strings so the board reads the same as the chips.
const STATUS_COLUMNS: { key: string; he: string; en: string; color: string }[] = [
  { key: 'new', he: 'ליד חדש', en: 'New', color: '#94A3B8' },
  { key: 'contacted', he: 'יצרנו קשר', en: 'Contacted', color: '#38BDF8' },
  { key: 'talking', he: 'בשיחה', en: 'Talking', color: '#F59E0B' },
  { key: 'proposal', he: 'הצעה נשלחה', en: 'Proposal', color: '#7C3AED' },
  { key: 'signed', he: 'חתם', en: 'Signed', color: '#FB923C' },
  { key: 'paid', he: 'שולם', en: 'Paid', color: '#10B981' },
  { key: 'client', he: 'לקוח פעיל', en: 'Client', color: '#14B8A6' },
  { key: 'declined', he: 'נדחה', en: 'Declined', color: '#EF4444' },
  { key: 'frozen', he: 'בהקפאה', en: 'Frozen', color: '#64748B' },
];

function tint(hex: string, a: number) { return `color-mix(in srgb, ${hex} ${Math.round(a * 100)}%, transparent)`; }

export default function CrmContactStatusBoard({
  locale, contacts: initial, readOnly, base, views = [],
}: {
  locale: string; contacts: BoardContact[]; readOnly: boolean; base: string; views?: SavedViewItem[];
}) {
  const router = useRouter();
  const he = locale !== 'en';
  const [contacts, moveC] = useOptimistic(
    initial,
    (state: BoardContact[], m: { id: string; status: string }) => state.map((c) => (c.id === m.id ? { ...c, status: m.status } : c)),
  );
  const [, start] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [moveCard, setMoveCard] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkPending, startBulk] = useTransition();
  const [q, setQ] = useState('');

  function toggleSel(id: string) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function bulkTo(status: string) {
    const ids = [...selected]; if (!ids.length) return;
    startBulk(async () => {
      await crmBulkSetStatus({ locale, ids, status });
      setSelected(new Set());
      router.refresh();
    });
  }
  const [src, setSrc] = useState('');
  const [sort, setSort] = useState<'recent' | 'score' | 'name'>('recent');
  const [activeView, setActiveView] = useState<string | null>(null);
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState('');
  const [, startViewTx] = useTransition();

  function applyView(v: SavedViewItem) {
    const f = (v.filters ?? {}) as { q?: string; src?: string; sort?: string };
    setQ(f.q ?? ''); setSrc(f.src ?? ''); setSort((f.sort as typeof sort) ?? 'recent'); setActiveView(v.id);
  }
  function resetView() { setQ(''); setSrc(''); setSort('recent'); setActiveView(null); }
  function saveView() {
    const name = viewName.trim(); if (!name) return;
    startViewTx(async () => {
      const r = await crmCreateSavedView({ locale, scope: 'contacts', name, filters: { q, src, sort } });
      setViewName(''); setSavingView(false);
      if ('ok' in r && r.ok) router.refresh();
    });
  }
  function removeView(id: string) {
    startViewTx(async () => { await crmDeleteSavedView({ locale, id }); if (activeView === id) resetView(); router.refresh(); });
  }

  const sources = useMemo(() => Array.from(new Set(contacts.map((c) => c.source).filter(Boolean))) as string[], [contacts]);

  const byStatus = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const m = new Map<string, BoardContact[]>();
    for (const s of STATUS_COLUMNS) m.set(s.key, []);
    for (const c of contacts) {
      if (src && c.source !== src) continue;
      if (needle && !`${c.full_name} ${c.company ?? ''} ${c.source ?? ''}`.toLowerCase().includes(needle)) continue;
      const k = m.has(c.status) ? c.status : 'new'; m.get(k)!.push(c);
    }
    if (sort !== 'recent') {
      for (const list of m.values()) {
        list.sort((a, b) => (sort === 'score' ? (b.score ?? 0) - (a.score ?? 0) : a.full_name.localeCompare(b.full_name, 'he')));
      }
    }
    return m;
  }, [contacts, q, src, sort]);

  // Only show columns that have cards OR are on the main path — keeps empty exit
  // columns from cluttering, but always shows the working pipeline.
  const PATH = new Set(['new', 'contacted', 'talking', 'proposal', 'signed', 'paid', 'client']);
  const columns = STATUS_COLUMNS.filter((s) => PATH.has(s.key) || (byStatus.get(s.key)?.length ?? 0) > 0);

  function move(id: string, status: string) {
    const c = contacts.find((x) => x.id === id);
    if (!c || c.status === status) return;
    start(async () => {
      moveC({ id, status });
      const res = await crmUpdateContact({ locale, id, status });
      if ('error' in res && res.error) router.refresh();
    });
  }

  return (
    <div>
      <style>{CSS}</style>
      {/* Saved view tabs */}
      <div className="mb-2.5 flex items-center gap-1.5 flex-wrap">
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

      <div className="mb-3 flex items-center gap-2 flex-wrap">
        <div className="relative">
          <Search size={15} className="absolute top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" style={{ insetInlineStart: 10 }} aria-hidden />
          <input
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={he ? 'חיפוש ליד…' : 'Search lead…'} aria-label={he ? 'חיפוש לידים' : 'Search leads'}
            className="rounded-xl border border-border bg-surface pe-3 py-2.5 text-[14px] w-[180px] focus:w-[240px] focus:outline-none focus:border-brand/50 transition-all"
            style={{ paddingInlineStart: 30 }}
          />
        </div>
        <select value={src} onChange={(e) => setSrc(e.target.value)} aria-label={he ? 'סינון לפי מקור' : 'Filter by source'}
          className="rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px] text-ink-secondary focus:outline-none focus:border-brand/50">
          <option value="">{he ? 'כל המקורות' : 'All sources'}</option>
          {sources.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={he ? 'מיון' : 'Sort'}
          className="rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px] text-ink-secondary focus:outline-none focus:border-brand/50">
          <option value="recent">{he ? 'מיון: אחרונים' : 'Sort: recent'}</option>
          <option value="score">{he ? 'מיון: ניקוד' : 'Sort: score'}</option>
          <option value="name">{he ? 'מיון: שם' : 'Sort: name'}</option>
        </select>
        {(src || q) && <button onClick={() => { setSrc(''); setQ(''); }} className="text-[13px] text-brand-ink font-semibold">{he ? 'ניקוי' : 'Clear'}</button>}
      </div>
      <div className="cpb-scroll pb-4">
      {columns.map((s) => {
        const list = byStatus.get(s.key) ?? [];
        return (
          <section
            key={s.key}
            className={`cpb-col${over === s.key ? ' cpb-col-over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(s.key); }}
            onDragLeave={() => setOver((v) => (v === s.key ? null : v))}
            onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain') || dragId; if (id) move(id, s.key); setDragId(null); setOver(null); }}
          >
            <header className="cpb-col-head" style={{ background: tint(s.color, 0.14), borderColor: tint(s.color, 0.35) }}>
              <span className="size-2.5 rounded-full shrink-0" style={{ background: s.color }} aria-hidden />
              <strong className="text-[14px] text-ink truncate flex-1">{he ? s.he : s.en}</strong>
              <span className="text-[12px] text-ink-secondary tabular-nums shrink-0">{list.length}</span>
            </header>
            <div className="cpb-col-body">
              {list.length === 0 && <p className="text-[12.5px] text-ink-muted px-1 py-6 text-center">{he ? 'אין כאן לידים' : 'No leads here'}</p>}
              {list.map((c) => (
                <article
                  key={c.id}
                  draggable={!readOnly}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.id); setDragId(c.id); }}
                  onDragEnd={() => { setDragId(null); setOver(null); }}
                  className={`cpb-card${dragId === c.id ? ' cpb-card-drag' : ''}${selected.has(c.id) ? ' cpb-card-sel' : ''}`}
                >
                  <div className="flex items-start gap-2">
                    {!readOnly && (
                      <button onClick={(e) => { e.stopPropagation(); toggleSel(c.id); }} className="mt-0.5 shrink-0" aria-label={he ? 'בחירה' : 'Select'}>
                        {selected.has(c.id) ? <CheckSquare size={15} className="text-brand-ink" /> : <Square size={15} className="text-ink-soft hover:text-ink-muted" />}
                      </button>
                    )}
                    {!readOnly && <GripVertical size={14} className="text-ink-soft mt-0.5 shrink-0 cursor-grab" aria-hidden />}
                    <div className="flex-1 min-w-0">
                      <Link href={`${base}/crm/${c.id}`} draggable={false} className="block text-[14px] font-semibold text-ink truncate hover:text-brand-ink" dir="auto">{c.full_name}</Link>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {c.company && <span className="cpb-chip inline-flex items-center gap-1"><Building2 size={11} aria-hidden />{c.company}</span>}
                        {c.source && <span className="cpb-chip" dir="auto">{c.source}</span>}
                        {typeof c.score === 'number' && <span className="text-[12px] font-bold text-brand-ink tabular-nums">{c.score}</span>}
                      </div>
                    </div>
                    <span className="cpb-avatar" aria-hidden>{c.full_name?.trim().charAt(0)}</span>
                  </div>
                  {!readOnly && (
                    <div className="flex items-center mt-2 pt-2 border-t border-border/70">
                      <button className="ms-auto cpb-move" onClick={() => setMoveCard(moveCard === c.id ? null : c.id)} aria-label={he ? 'העבר לסטטוס' : 'Move to'}>
                        <ArrowLeftRight size={14} />
                      </button>
                    </div>
                  )}
                  {moveCard === c.id && !readOnly && (
                    <div className="cpb-move-menu">
                      {STATUS_COLUMNS.filter((x) => x.key !== c.status).map((x) => (
                        <button key={x.key} onClick={() => { move(c.id, x.key); setMoveCard(null); }} className="cpb-move-item">
                          <span className="size-2 rounded-full" style={{ background: x.color }} /> {he ? x.he : x.en}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        );
      })}
      </div>

      {selected.size > 0 && !readOnly && (
        <div className="cpb-bulkbar">
          <span className="text-[13px] font-bold">{selected.size} {he ? 'נבחרו' : 'selected'}</span>
          <select defaultValue="" disabled={bulkPending} onChange={(e) => { const v = e.target.value; e.currentTarget.value = ''; if (v) bulkTo(v); }}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-ink">
            <option value="">{he ? 'העבר לסטטוס…' : 'Move to…'}</option>
            {STATUS_COLUMNS.map((s) => <option key={s.key} value={s.key}>{he ? s.he : s.en}</option>)}
          </select>
          <button onClick={() => setSelected(new Set())} className="text-[13px] text-ink-secondary hover:text-ink">{he ? 'נקה' : 'Clear'}</button>
        </div>
      )}
    </div>
  );
}

const CSS = `
.cpb-scroll{ display:flex; gap:14px; overflow-x:auto; scroll-snap-type:x proximity; -webkit-overflow-scrolling:touch; align-items:flex-start; }
.cpb-scroll::-webkit-scrollbar{ height:10px; } .cpb-scroll::-webkit-scrollbar-thumb{ background:var(--color-border-strong); border-radius:999px; }
.cpb-col{ scroll-snap-align:start; flex:0 0 272px; width:272px; background:color-mix(in srgb,var(--color-surface) 70%,transparent); border:1px solid var(--color-border); border-radius:16px; display:flex; flex-direction:column; max-height:calc(100vh - 230px); }
.cpb-col-over{ border-color:var(--color-brand); box-shadow:0 0 0 2px color-mix(in srgb,var(--color-brand) 25%,transparent); }
.cpb-col-head{ display:flex; align-items:center; gap:7px; padding:9px 11px; border:1px solid; border-radius:15px 15px 0 0; }
.cpb-col-body{ padding:6px 8px; display:flex; flex-direction:column; gap:8px; overflow-y:auto; flex:1; min-height:40px; scrollbar-width:thin; scrollbar-color:var(--color-border-strong) transparent; }
.cpb-col-body::-webkit-scrollbar{ width:6px; } .cpb-col-body::-webkit-scrollbar-thumb{ background:var(--color-border-strong); border-radius:999px; }
.cpb-card{ background:var(--color-surface); border:1px solid var(--color-border); border-radius:12px; padding:11px 12px; transition:border-color .18s ease, box-shadow .18s ease; }
.cpb-card:hover{ border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); box-shadow:0 8px 22px -14px rgba(16,185,129,.4); }
.cpb-card-drag{ opacity:.5; }
.cpb-card-sel{ border-color:var(--color-brand); box-shadow:0 0 0 1px var(--color-brand); }
.cpb-bulkbar{ position:fixed; inset-inline:0; bottom:18px; margin-inline:auto; width:fit-content; z-index:50; display:flex; align-items:center; gap:12px; background:var(--color-surface); border:1px solid var(--color-border-strong); border-radius:14px; padding:10px 16px; box-shadow:0 18px 44px -16px rgba(0,0,0,.45); }
.cpb-chip{ font-size:11px; color:var(--color-ink-secondary); background:color-mix(in srgb,var(--color-ink) 6%,transparent); border-radius:999px; padding:1px 8px; }
.cpb-avatar{ display:grid; place-items:center; width:26px; height:26px; border-radius:50%; background:linear-gradient(135deg,var(--color-brand),var(--color-accent)); color:#fff; font-size:12px; font-weight:800; flex-shrink:0; }
.cpb-move{ display:grid; place-items:center; color:var(--color-ink-muted); border-radius:6px; padding:2px; } .cpb-move:hover{ color:var(--color-brand-ink); background:color-mix(in srgb,var(--color-brand) 10%,transparent); }
.cpb-move-menu{ margin-top:8px; display:flex; flex-direction:column; gap:2px; background:var(--color-bg); border:1px solid var(--color-border); border-radius:10px; padding:4px; max-height:220px; overflow-y:auto; }
.cpb-move-item{ display:flex; align-items:center; gap:7px; font-size:12.5px; color:var(--color-ink); padding:5px 7px; border-radius:7px; text-align:start; } .cpb-move-item:hover{ background:color-mix(in srgb,var(--color-brand) 9%,transparent); }
.cpb-tab{ font-size:12.5px; font-weight:600; color:var(--color-ink-secondary); background:var(--color-surface); border:1px solid var(--color-border); border-radius:999px; padding:5px 12px; transition:all .15s ease; }
.cpb-tab:hover{ border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); color:var(--color-ink); }
.cpb-tab-on{ background:color-mix(in srgb,var(--color-brand) 12%,transparent); border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); color:var(--color-ink); font-weight:700; }
.cpb-tab-wrap{ display:inline-flex; align-items:center; gap:2px; background:var(--color-surface); border:1px solid var(--color-border); border-radius:999px; padding-inline-end:6px; }
.cpb-tab-wrap.cpb-tab-on{ background:color-mix(in srgb,var(--color-brand) 12%,transparent); border-color:color-mix(in srgb,var(--color-brand) 35%,var(--color-border)); }
.cpb-tab-label{ font-size:12.5px; font-weight:600; color:var(--color-ink); padding:5px 10px; }
.cpb-tab-x{ display:grid; place-items:center; color:var(--color-ink-muted); border-radius:50%; width:16px; height:16px; } .cpb-tab-x:hover{ color:var(--color-danger,#ef4444); background:color-mix(in srgb,var(--color-ink) 7%,transparent); }
@media (prefers-reduced-motion: reduce){ .cpb-card{ transition:none; } }
`;
