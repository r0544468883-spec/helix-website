'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, AlertTriangle, CalendarClock, Mail } from 'lucide-react';
import { crmListReminders, type ReminderItem } from '@/app/crm-actions';

// A floating reminders bell for the CRM: open tasks that are overdue or due
// today. Daily EMAIL digest is marked "coming soon" (needs the scheduled send).
export default function CrmRemindersBell({ locale }: { locale: string }) {
  const he = locale !== 'en';
  const base = `/${locale}/dashboard`;
  const [items, setItems] = useState<ReminderItem[] | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    crmListReminders().then((r) => { if (alive && 'ok' in r && r.ok) setItems(r.items); });
    return () => { alive = false; };
  }, []);

  const count = items?.length ?? 0;
  const overdue = items?.filter((i) => i.overdue).length ?? 0;

  // Below the sticky h-16 z-50 header — top-2.5 put the bell UNDER it (z-40),
  // invisible and unclickable. top-20 floats it just beneath the nav.
  return (
    <div className="fixed top-20 z-40" style={{ insetInlineEnd: 16 }}>
      <button onClick={() => setOpen((o) => !o)} aria-label={he ? 'תזכורות' : 'Reminders'}
        className="relative grid place-items-center size-10 rounded-full bg-surface border border-border shadow-md hover:border-brand/40 transition">
        <Bell size={18} className="text-ink-secondary" />
        {count > 0 && (
          <span className={`absolute -top-1 ${locale === 'en' ? '-right-1' : '-left-1'} min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full text-[10px] font-bold ${overdue > 0 ? 'bg-danger text-on-danger' : 'bg-brand text-on-brand'}`}>{count}</span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[-1]" onClick={() => setOpen(false)} />
          <div className="absolute mt-2 w-[300px] max-h-[70vh] overflow-y-auto bg-surface border border-border rounded-2xl shadow-2xl p-3" style={{ insetInlineEnd: 0 }}>
            <div className="flex items-center justify-between mb-2 px-1">
              <strong className="text-[14px]">{he ? 'תזכורות' : 'Reminders'}</strong>
              {count > 0 && <span className="text-[11.5px] text-ink-muted">{overdue > 0 ? `${overdue} ${he ? 'באיחור' : 'overdue'}` : `${count} ${he ? 'להיום' : 'today'}`}</span>}
            </div>
            {items === null ? (
              <p className="text-[13px] text-ink-muted px-1 py-4 text-center">…</p>
            ) : items.length === 0 ? (
              <p className="text-[13px] text-ink-muted px-1 py-5 text-center">{he ? 'אין משימות להיום. כל הכבוד 🎉' : 'Nothing due. Nice 🎉'}</p>
            ) : (
              <div className="flex flex-col gap-1">
                {items.map((it) => (
                  <Link key={it.id} href={it.contactId ? `${base}/crm/${it.contactId}` : `${base}/crm/tasks`} onClick={() => setOpen(false)}
                    className="flex items-start gap-2 rounded-lg px-2.5 py-2 hover:bg-brand/5">
                    {it.overdue ? <AlertTriangle size={14} className="text-danger mt-0.5 shrink-0" /> : <CalendarClock size={14} className="text-amber-500 mt-0.5 shrink-0" />}
                    <span className="text-[13px] text-ink leading-snug" dir="auto">{it.title}</span>
                  </Link>
                ))}
              </div>
            )}
            <div className="mt-2 pt-2 border-t border-border flex items-center gap-1.5 px-1 text-[11.5px] text-ink-muted">
              <Mail size={12} /> {he ? 'דיגסט יומי במייל' : 'Daily email digest'}
              <span className="text-[10px] font-bold bg-ink/10 rounded-full px-1.5 py-0.5">{he ? 'בקרוב' : 'soon'}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
