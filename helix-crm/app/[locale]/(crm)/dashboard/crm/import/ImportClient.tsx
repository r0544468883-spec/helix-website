'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { Upload, FileSpreadsheet, Check, ArrowRight } from 'lucide-react';
import { crmImportContacts } from '@/app/crm-actions';

// Universal lead import: paste or upload a CSV/TSV (Excel "Save as CSV", Google
// Sheets/Contacts export, Facebook Lead Ads export, or a manual list), map the
// columns, dedupe, and bulk-create contacts. One flow for every source.

const SOURCES = [
  { v: 'excel', label: 'אקסל / קובץ' },
  { v: 'google', label: 'Google' },
  { v: 'facebook', label: 'Facebook' },
  { v: 'manual', label: 'ידני' },
  { v: 'other', label: 'אחר' },
];

type Parsed = { headers: string[]; rows: string[][] };

function parseDelimited(text: string): Parsed {
  const clean = text.replace(/\r\n?/g, '\n').trim();
  if (!clean) return { headers: [], rows: [] };
  const delim = clean.split('\n')[0].includes('\t') ? '\t' : ',';
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };
  const lines = clean.split('\n').filter((l) => l.trim());
  const headers = parseLine(lines[0]);
  const rows = lines.slice(1).map(parseLine);
  return { headers, rows };
}

function guess(headers: string[], keys: string[]): number {
  const low = headers.map((h) => h.toLowerCase());
  for (let i = 0; i < low.length; i++) if (keys.some((k) => low[i].includes(k))) return i;
  return -1;
}

export default function ImportClient({ locale }: { locale: string }) {
  const [raw, setRaw] = useState('');
  const [source, setSource] = useState('excel');
  const [nameCol, setNameCol] = useState(-1);
  const [emailCol, setEmailCol] = useState(-1);
  const [phoneCol, setPhoneCol] = useState(-1);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<{ imported: number; duplicates: number; invalid: number } | null>(null);
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();

  const parsed = useMemo(() => parseDelimited(raw), [raw]);

  // auto-map once per paste, until the user overrides a column
  useEffect(() => {
    if (touched || parsed.headers.length === 0) return;
    setNameCol(guess(parsed.headers, ['שם', 'name', 'full']));
    setEmailCol(guess(parsed.headers, ['מייל', 'אימייל', 'email', 'e-mail', 'דוא']));
    setPhoneCol(guess(parsed.headers, ['טלפון', 'נייד', 'phone', 'mobile', 'tel']));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, touched]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setTouched(false); setResult(null); setErr('');
    setRaw(await f.text());
  }

  const mapped = parsed.rows.map((r) => ({
    full_name: nameCol >= 0 ? r[nameCol] ?? '' : '',
    email: emailCol >= 0 ? r[emailCol] ?? '' : '',
    phone: phoneCol >= 0 ? r[phoneCol] ?? '' : '',
  }));
  const usable = mapped.filter((m) => m.full_name || m.email || m.phone);

  function runImport() {
    setErr(''); setResult(null);
    if (!usable.length) { setErr('לא נמצאו שורות לייבוא. ודאו שמיפיתם לפחות עמודה אחת.'); return; }
    start(async () => {
      const res = await crmImportContacts({ locale, source, rows: usable });
      if ('error' in res) setErr(res.error === 'workspace' ? 'אין workspace פעיל.' : 'הייבוא נכשל. נסו שוב.');
      else setResult({ imported: res.imported, duplicates: res.duplicates, invalid: res.invalid });
    });
  }

  const sel = 'rounded-lg border border-border bg-bg text-ink px-3 py-2 text-[14px] focus:outline-none focus:border-brand/50';
  const card = 'bg-surface border border-border rounded-2xl p-5';

  return (
    <div className="plug-ambient">
      <div className="max-w-[820px] mx-auto px-5 md:px-10 pt-8 md:pt-10 pb-20 grid gap-4.5" style={{ gap: 18 }}>
        <div>
          <Link href={`/${locale}/dashboard/crm`} className="text-brand-ink text-[13.5px] font-semibold">← חזרה לאנשי הקשר</Link>
          <h1 className="font-display text-[26px] md:text-[30px] font-extrabold tracking-tight mt-1.5"><span className="plug-gradient-text">ייבוא לידים</span></h1>
          <p className="text-ink-secondary text-[14.5px] leading-relaxed mt-1 mb-0">
            העלו קובץ CSV או הדביקו רשימה, מ-Excel, Google, Facebook או ידני. מַפּים עמודות, ואנחנו מסירים כפילויות ומוסיפים הכל ל-CRM.
          </p>
        </div>

        {/* 1 — source + input */}
        <div className={card}>
          <div className="flex items-center gap-2.5 flex-wrap mb-3.5">
            <strong className="text-[14px]">מקור הלידים:</strong>
            <select value={source} onChange={(e) => setSource(e.target.value)} className={`${sel} min-w-[150px]`}>
              {SOURCES.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
            </select>
            <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg border border-border px-3.5 py-2 text-[14px] font-semibold text-ink-secondary hover:text-ink hover:border-brand/40 transition">
              <Upload size={15} /> העלאת קובץ CSV
              <input type="file" accept=".csv,.tsv,.txt" onChange={onFile} className="hidden" />
            </label>
          </div>
          <textarea
            value={raw}
            onChange={(e) => { setRaw(e.target.value); setTouched(false); setResult(null); setErr(''); }}
            placeholder={'או הדביקו כאן (עם שורת כותרת):\nשם, אימייל, טלפון\nדנה כהן, dana@example.com, 050-1234567'}
            dir="ltr"
            className="w-full min-h-[130px] rounded-xl border border-border bg-bg text-ink p-3 text-[13.5px] font-mono resize-y focus:outline-none focus:border-brand/50"
          />
        </div>

        {/* 2 — column mapping */}
        {parsed.headers.length > 0 && (
          <div className={card}>
            <strong className="block text-[14px] mb-3">מיפוי עמודות ({parsed.rows.length} שורות)</strong>
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
              {[
                { label: 'שם', val: nameCol, set: setNameCol },
                { label: 'אימייל', val: emailCol, set: setEmailCol },
                { label: 'טלפון', val: phoneCol, set: setPhoneCol },
              ].map((m) => (
                <label key={m.label} className="grid gap-1.5 text-[13px]">
                  <span className="text-ink-muted">{m.label}</span>
                  <select value={m.val} onChange={(e) => { setTouched(true); m.set(Number(e.target.value)); }} className={`${sel} w-full`}>
                    <option value={-1}>— ללא —</option>
                    {parsed.headers.map((h, i) => <option key={i} value={i}>{h || `עמודה ${i + 1}`}</option>)}
                  </select>
                </label>
              ))}
            </div>

            {/* preview */}
            {usable.length > 0 && (
              <div className="mt-4">
                <span className="text-[12.5px] text-ink-muted">תצוגה מקדימה ({usable.length} לייבוא):</span>
                <div className="overflow-x-auto mt-1.5">
                  <table className="w-full border-collapse text-[13px]">
                    <thead><tr className="text-ink-muted"><th className="text-start px-2 py-1 font-semibold">שם</th><th className="text-start px-2 py-1 font-semibold">אימייל</th><th className="text-start px-2 py-1 font-semibold">טלפון</th></tr></thead>
                    <tbody>
                      {usable.slice(0, 5).map((m, i) => (
                        <tr key={i} className="border-t border-border">
                          <td className="px-2 py-1.5" dir="auto">{m.full_name || '—'}</td>
                          <td className="px-2 py-1.5" dir="ltr">{m.email || '—'}</td>
                          <td className="px-2 py-1.5" dir="ltr">{m.phone || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {err && <p role="alert" className="text-danger text-[14px] m-0">{err}</p>}

        {result ? (
          <div className="border border-brand/40 bg-brand/5 rounded-2xl p-5">
            <div className="flex items-center gap-2.5 mb-1.5">
              <Check size={18} className="text-brand-ink" />
              <strong className="text-[15px]">הייבוא הסתיים</strong>
            </div>
            <p className="m-0 text-[14px] leading-relaxed">
              נוספו <b>{result.imported}</b> אנשי קשר · דילגנו על <b>{result.duplicates}</b> כפולים · <b>{result.invalid}</b> שורות ריקות.
            </p>
            <Link href={`/${locale}/dashboard/crm`} className="inline-flex items-center gap-1.5 mt-3 text-[14px] font-bold text-brand-ink">
              לאנשי הקשר ב-CRM <ArrowRight size={15} style={{ transform: 'scaleX(-1)' }} />
            </Link>
          </div>
        ) : (
          <button
            type="button" onClick={runImport} disabled={pending || !usable.length}
            className="justify-self-start inline-flex items-center gap-2 rounded-xl bg-brand text-on-brand px-6 py-3 text-[15px] font-extrabold transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet size={17} /> {pending ? 'מייבא…' : `ייבוא ${usable.length} לידים`}
          </button>
        )}
      </div>
    </div>
  );
}
