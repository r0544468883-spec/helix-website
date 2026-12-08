'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, Square, Plus, Check, Loader2, CalendarDays } from 'lucide-react';
import { crmCreateCompanyTask, crmUpdateTask } from '@/app/crm-actions';

export type CompanyTask = { id: string; title: string; due_date: string | null };

// Open tasks attached directly to a company (not via a contact). Add + complete
// inline. The complete goes through crmUpdateTask (done) like any task.
export default function CrmCompanyTasks({
  locale, companyId, tasks: initial, readOnly,
}: {
  locale: string; companyId: string; tasks: CompanyTask[]; readOnly: boolean;
}) {
  const router = useRouter();
  const he = locale !== 'en';
  const [tasks, setTasks] = useState(initial);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [pending, start] = useTransition();

  function add() {
    const ti = title.trim(); if (!ti) return;
    start(async () => {
      const r = await crmCreateCompanyTask({ locale, company_id: companyId, title: ti });
      setTitle(''); setOpen(false);
      if ('ok' in r && r.ok) { setTasks((t) => [...t, { id: r.id, title: ti, due_date: null }]); router.refresh(); }
    });
  }
  function done(id: string) {
    setTasks((t) => t.filter((x) => x.id !== id));
    start(async () => { await crmUpdateTask({ locale, id, done: true }); router.refresh(); });
  }

  const fmt = (iso: string | null) => {
    if (!iso) return null;
    try { return new Intl.DateTimeFormat(he ? 'he-IL' : 'en-US', { day: 'numeric', month: 'short' }).format(new Date(iso)); } catch { return null; }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="font-display text-[14.5px] font-extrabold">{he ? 'משימות החברה' : 'Company tasks'} {tasks.length > 0 && <span className="text-ink-muted font-semibold">{tasks.length}</span>}</h2>
        {!readOnly && !open && (
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-ink"><Plus size={14} /> {he ? 'משימה' : 'Task'}</button>
        )}
      </div>

      {!readOnly && open && (
        <div className="flex gap-1.5 mb-2.5">
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder={he ? 'לדוגמה: לשלוח הצעת מחיר' : 'e.g. send the quote'} dir="auto"
            className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-[13.5px] focus:outline-none focus:border-brand" />
          <button onClick={add} disabled={pending || !title.trim()} className="rounded-lg bg-brand text-on-brand px-3 text-[13px] font-semibold disabled:opacity-50">
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          </button>
        </div>
      )}

      {tasks.length === 0 ? (
        <p className="text-ink-secondary text-[13px]">{he ? 'אין משימות פתוחות על החברה.' : 'No open company tasks.'}</p>
      ) : (
        <div className="flex flex-col">
          {tasks.map((t) => (
            <div key={t.id} className="flex items-center gap-2.5 py-2 border-t first:border-t-0 border-border">
              <button onClick={() => !readOnly && done(t.id)} disabled={readOnly} aria-label={he ? 'סיום' : 'Done'} className="text-ink-muted hover:text-brand-ink disabled:opacity-50">
                {readOnly ? <Square size={16} /> : <CheckSquare size={16} />}
              </button>
              <span className="flex-1 text-[13.5px] text-ink truncate" dir="auto">{t.title}</span>
              {fmt(t.due_date) && <span className="text-[11.5px] text-ink-muted inline-flex items-center gap-1 shrink-0"><CalendarDays size={12} />{fmt(t.due_date)}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
