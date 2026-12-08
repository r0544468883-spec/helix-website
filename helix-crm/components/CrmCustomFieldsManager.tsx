'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Loader2, Contact, Building2, Check, X } from 'lucide-react';
import { crmCreateCustomField, crmDeleteCustomField, type CustomField } from '@/app/crm-actions';

const TYPES = ['text', 'number', 'date', 'select'] as const;

export default function CrmCustomFieldsManager({ locale, fields: initial }: { locale: string; fields: CustomField[] }) {
  const router = useRouter();
  const he = locale !== 'en';
  const [fields, setFields] = useState(initial);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const typeLabel = (t: string) => he
    ? ({ text: 'טקסט', number: 'מספר', date: 'תאריך', select: 'בחירה' } as Record<string, string>)[t] ?? t
    : t;

  // Two-step delete (destructive: the field disappears from every record card).
  function remove(id: string) {
    setConfirmId(null);
    setFields((f) => f.filter((x) => x.id !== id));
    start(async () => {
      const r = await crmDeleteCustomField({ locale, id });
      if (!r.ok) router.refresh(); // rollback: refetch puts the field back
      else router.refresh();
    });
  }

  return (
    <div className="plug-ambient">
      <div className="max-w-[760px] mx-auto px-5 md:px-10 pt-8 md:pt-10 pb-20">
        <h1 className="font-display text-[26px] md:text-[30px] font-extrabold tracking-tight"><span className="plug-gradient-text">{he ? 'שדות מותאמים' : 'Custom fields'}</span></h1>
        <p className="text-[14px] text-ink-secondary mt-1.5 mb-7">{he ? 'הוסיפו שדות משלכם ללידים ולחברות (למשל: תאריך חידוש, מספר רכב, גודל עסקה).' : 'Add your own fields to contacts and companies.'}</p>

        {(['contact', 'company'] as const).map((entity) => (
          <section key={entity} className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              {entity === 'contact' ? <Contact size={16} className="text-brand-ink" /> : <Building2 size={16} className="text-brand-ink" />}
              <h2 className="font-display text-[15px] font-extrabold">{entity === 'contact' ? (he ? 'שדות לליד' : 'Contact fields') : (he ? 'שדות לחברה' : 'Company fields')}</h2>
            </div>
            <div className="flex flex-col gap-2">
              {fields.filter((f) => f.entity === entity).map((f) => (
                <div key={f.id} className="flex items-center gap-3 bg-surface border border-border rounded-xl px-4 py-3">
                  <span className="flex-1 text-[14px] font-semibold" dir="auto">{f.label}</span>
                  <span className="text-[12px] text-ink-muted bg-ink/5 rounded-full px-2.5 py-0.5">{typeLabel(f.type)}</span>
                  {confirmId === f.id ? (
                    <span className="flex items-center gap-1.5">
                      <button onClick={() => remove(f.id)} disabled={pending} className="rounded-lg bg-danger text-on-danger px-2.5 py-1 text-[12px] font-bold">{he ? 'מחיקה' : 'Delete'}</button>
                      <button onClick={() => setConfirmId(null)} className="text-[12px] text-ink-muted">{he ? 'ביטול' : 'Cancel'}</button>
                    </span>
                  ) : (
                    <button onClick={() => setConfirmId(f.id)} disabled={pending} className="text-ink-muted hover:text-danger" aria-label={he ? 'מחיקה' : 'Delete'}><Trash2 size={15} /></button>
                  )}
                </div>
              ))}
              {fields.filter((f) => f.entity === entity).length === 0 && (
                <p className="text-[13px] text-ink-muted px-1">{he ? 'אין שדות עדיין.' : 'No fields yet.'}</p>
              )}
            </div>
            <AddField locale={locale} entity={entity} he={he} onAdded={(fd) => setFields((x) => [...x, fd])} />
          </section>
        ))}
      </div>
    </div>
  );
}

function AddField({ locale, entity, he, onAdded }: { locale: string; entity: 'contact' | 'company'; he: boolean; onAdded: (f: CustomField) => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<(typeof TYPES)[number]>('text');
  const [options, setOptions] = useState('');
  const [pending, start] = useTransition();

  function submit() {
    const l = label.trim(); if (!l) return;
    start(async () => {
      const opts = type === 'select' ? options.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
      const r = await crmCreateCustomField({ locale, entity, label: l, type, options: opts });
      if ('ok' in r && r.ok) { onAdded(r.field); setLabel(''); setOptions(''); setType('text'); setOpen(false); }
    });
  }

  if (!open) return <button onClick={() => setOpen(true)} className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-ink"><Plus size={15} /> {he ? 'הוספת שדה' : 'Add field'}</button>;
  return (
    <div className="mt-2.5 bg-surface border border-border rounded-xl p-3.5 flex flex-col gap-2.5">
      <div className="flex gap-2">
        <input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && type !== 'select' && submit()} placeholder={he ? 'שם השדה' : 'Field name'} dir="auto" className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-[14px]" />
        <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="rounded-lg border border-border bg-bg px-2.5 py-2 text-[13px]">
          {TYPES.map((t) => <option key={t} value={t}>{he ? ({ text: 'טקסט', number: 'מספר', date: 'תאריך', select: 'בחירה' } as Record<string, string>)[t] : t}</option>)}
        </select>
      </div>
      {type === 'select' && <input value={options} onChange={(e) => setOptions(e.target.value)} placeholder={he ? 'אפשרויות, מופרדות בפסיק' : 'Options, comma-separated'} dir="auto" className="rounded-lg border border-border bg-bg px-3 py-2 text-[13px]" />}
      <div className="flex gap-2">
        <button onClick={submit} disabled={pending || !label.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-brand text-on-brand px-4 py-2 text-[13.5px] font-semibold disabled:opacity-50">{pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {he ? 'יצירה' : 'Create'}</button>
        <button onClick={() => setOpen(false)} className="rounded-lg border border-border px-4 py-2 text-[13.5px]"><X size={14} /></button>
      </div>
    </div>
  );
}
