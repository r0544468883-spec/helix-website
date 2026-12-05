'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { crmSetCustomValue, type CustomField } from '@/app/crm-actions';

// Shows + inline-edits a record's custom-field values. Saves on blur/change.
export default function CrmCustomValues({
  locale, entity, recordId, fields, values, readOnly, base,
}: {
  locale: string; entity: 'contact' | 'company'; recordId: string;
  fields: CustomField[]; values: Record<string, string>; readOnly: boolean; base: string;
}) {
  const he = locale !== 'en';
  const [vals, setVals] = useState<Record<string, string>>(values ?? {});
  const [, start] = useTransition();

  function save(key: string, value: string) {
    setVals((v) => ({ ...v, [key]: value }));
    start(async () => { await crmSetCustomValue({ locale, entity, recordId, key, value }); });
  }

  if (fields.length === 0) {
    return (
      <div className="text-[13px] text-ink-muted">
        {he ? 'אין שדות מותאמים. ' : 'No custom fields. '}
        {!readOnly && <Link href={`${base}/crm/fields`} className="text-brand-ink font-semibold">{he ? 'הוספת שדות ←' : 'Add fields →'}</Link>}
      </div>
    );
  }

  const input = 'w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-[13.5px] focus:outline-none focus:border-brand disabled:opacity-70';

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1.5 text-ink-muted text-[12px]"><SlidersHorizontal size={13} /> {he ? 'שדות מותאמים' : 'Custom fields'}</div>
      {fields.map((f) => {
        const v = vals[f.key] ?? '';
        return (
          <label key={f.id} className="grid gap-1">
            <span className="text-[12px] text-ink-muted" dir="auto">{f.label}</span>
            {f.type === 'select' ? (
              <select value={v} disabled={readOnly} onChange={(e) => save(f.key, e.target.value)} className={input}>
                <option value="">—</option>
                {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input
                defaultValue={v} disabled={readOnly} dir="auto"
                type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                onBlur={(e) => { if (e.target.value !== v) save(f.key, e.target.value); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                className={input}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
