'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Merge, Search, Loader2, X } from 'lucide-react';
import { crmSearchIndex, crmMergeContacts } from '@/app/crm-actions';

type Row = { id: string; name: string; company?: string; email?: string };

// Merge a duplicate contact INTO this one. The current contact is kept; the
// chosen duplicate's deals/activities/tasks move over and it is deleted.
export default function CrmMergeContact({ locale, keepId, keepName }: { locale: string; keepId: string; keepName: string }) {
  const router = useRouter();
  const he = locale !== 'en';
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function load() {
    setOpen(true);
    if (rows) return;
    const res = await crmSearchIndex();
    if ('ok' in res && res.ok) setRows((res.index.contacts as Row[]).filter((r) => r.id !== keepId));
  }
  function doMerge(mergeId: string) {
    start(async () => {
      const r = await crmMergeContacts({ locale, keepId, mergeId });
      setOpen(false); setConfirmId(null);
      if (r.ok) router.refresh();
    });
  }

  const filtered = (rows ?? []).filter((r) => {
    const n = q.trim().toLowerCase();
    return !n || `${r.name} ${r.company ?? ''} ${r.email ?? ''}`.toLowerCase().includes(n);
  }).slice(0, 30);

  return (
    <>
      <button onClick={load} className="inline-flex items-center gap-1.5 rounded-xl border border-border text-ink-secondary hover:text-ink hover:border-brand/40 px-3.5 py-2 text-[13.5px] font-semibold transition">
        <Merge size={15} /> {he ? 'מיזוג כפילות' : 'Merge duplicate'}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md bg-surface border border-border rounded-2xl p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <strong className="text-[15px]">{he ? 'מיזוג כפילות אל' : 'Merge into'} <span className="text-brand-ink" dir="auto">{keepName}</span></strong>
              <button onClick={() => setOpen(false)} aria-label={he ? 'סגירה' : 'Close'}><X size={18} className="text-ink-muted" /></button>
            </div>
            <p className="text-[12.5px] text-ink-muted mb-3">{he ? 'בחרו את הכרטיס הכפול. הנתונים שלו (עסקאות, פעילויות, משימות) יעברו לכאן, והכפל יימחק.' : 'Pick the duplicate. Its data moves here and it is deleted.'}</p>
            <div className="relative mb-2">
              <Search size={15} className="absolute top-1/2 -translate-y-1/2 text-ink-muted" style={{ insetInlineStart: 10 }} />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={he ? 'חיפוש…' : 'Search…'} dir="auto"
                className="w-full rounded-lg border border-border bg-bg py-2 text-[14px]" style={{ paddingInlineStart: 30, paddingInlineEnd: 10 }} />
            </div>
            <div className="max-h-[300px] overflow-y-auto flex flex-col gap-1">
              {rows === null && <p className="text-[13px] text-ink-muted py-4 text-center"><Loader2 size={15} className="animate-spin inline" /></p>}
              {rows && filtered.length === 0 && <p className="text-[13px] text-ink-muted py-4 text-center">{he ? 'לא נמצא' : 'None found'}</p>}
              {filtered.map((r) => (
                <div key={r.id}>
                  {confirmId === r.id ? (
                    <div className="flex items-center gap-2 bg-red-500/5 border border-red-500/30 rounded-lg px-3 py-2">
                      <span className="flex-1 text-[13px]">{he ? 'למזג ולמחוק את' : 'Merge + delete'} <strong dir="auto">{r.name}</strong>?</span>
                      <button onClick={() => doMerge(r.id)} disabled={pending} className="rounded-lg bg-danger text-on-danger px-3 py-1 text-[12.5px] font-semibold">{pending ? '…' : (he ? 'מיזוג' : 'Merge')}</button>
                      <button onClick={() => setConfirmId(null)} className="text-ink-muted text-[12.5px]">{he ? 'ביטול' : 'Cancel'}</button>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmId(r.id)} className="w-full text-start flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-brand/5">
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink truncate" dir="auto">{r.name}</span>
                        {(r.company || r.email) && <span className="block text-[11.5px] text-ink-muted truncate" dir="auto">{[r.company, r.email].filter(Boolean).join(' · ')}</span>}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
