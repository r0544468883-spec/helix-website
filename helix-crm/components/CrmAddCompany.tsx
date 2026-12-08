'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Plus, X, Loader2 } from 'lucide-react';
import { crmCreateCompany } from '@/app/crm-actions';

// Inline "create company" used on the companies index. Before this there was no
// way to create a company at all, so a contact could never be linked to one.
export default function CrmAddCompany({ locale }: { locale: string }) {
  const router = useRouter();
  const he = locale !== 'en';
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();

  const t = he
    ? { add: 'הוספת חברה', name: 'שם החברה', industry: 'תחום (לא חובה)', website: 'אתר (לא חובה)', save: 'יצירה', cancel: 'ביטול', fail: 'היצירה נכשלה. נסו שוב.', ph: 'לדוגמה: אקמה בע״מ' }
    : { add: 'Add company', name: 'Company name', industry: 'Industry (optional)', website: 'Website (optional)', save: 'Create', cancel: 'Cancel', fail: 'Could not create. Try again.', ph: 'e.g. Acme Ltd' };

  function submit() {
    if (!name.trim()) return;
    setErr('');
    start(async () => {
      const res = await crmCreateCompany({ locale, name, industry, website });
      if ('ok' in res && res.ok) {
        setName(''); setIndustry(''); setWebsite(''); setOpen(false);
        router.refresh();
      } else {
        setErr(('message' in res && res.message) ? res.message : t.fail);
      }
    });
  }

  if (!open) {
    return (
      <button
        type="button" onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-brand text-on-brand px-4 py-2.5 text-[14px] font-semibold hover:opacity-90 transition"
      >
        <Plus size={16} aria-hidden /> {t.add}
      </button>
    );
  }

  return (
    <div className="bg-surface border border-border rounded-2xl p-4 md:p-5 mb-5 rise">
      <div className="flex items-center gap-2 mb-3">
        <span className="grid place-items-center size-8 rounded-lg bg-brand/10 text-brand-ink"><Building2 size={16} aria-hidden /></span>
        <strong className="text-[15px]">{t.add}</strong>
        <button type="button" onClick={() => setOpen(false)} className="ms-auto text-ink-muted hover:text-ink" aria-label={t.cancel}><X size={18} /></button>
      </div>
      <div className="flex flex-col gap-2.5">
        <input
          autoFocus value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={t.ph} aria-label={t.name} dir="auto"
          className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-[15px] focus:outline-none focus:border-brand"
        />
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder={t.industry} aria-label={t.industry} dir="auto"
            className="flex-1 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-brand" />
          <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder={t.website} aria-label={t.website} dir="ltr"
            className="flex-1 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-brand" />
        </div>
        {err && <p role="alert" className="text-[13px] text-danger">{err}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={submit} disabled={pending || !name.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand text-on-brand px-4 py-2.5 text-[14px] font-semibold disabled:opacity-50">
            {pending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} {t.save}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-border px-4 py-2.5 text-[14px]">{t.cancel}</button>
        </div>
      </div>
    </div>
  );
}
