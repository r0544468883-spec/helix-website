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

  const sel: React.CSSProperties = { padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border,#2a3344)', background: 'var(--bg,#0d1320)', color: 'inherit', fontSize: 14, minWidth: 150 };
  const card: React.CSSProperties = { background: 'var(--surface,#131a2a)', border: '1px solid var(--border,#2a3344)', borderRadius: 14, padding: 18 };

  return (
    <div dir="rtl" style={{ maxWidth: 820, margin: '0 auto', padding: '24px 18px', display: 'grid', gap: 18 }}>
      <div>
        <Link href={`/${locale}/dashboard/crm`} style={{ fontSize: 13, opacity: 0.7, textDecoration: 'none' }}>← חזרה לאנשי הקשר</Link>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: '6px 0 2px' }}>ייבוא לידים</h1>
        <p style={{ opacity: 0.7, margin: 0, fontSize: 14.5, lineHeight: 1.6 }}>
          העלו קובץ CSV או הדביקו רשימה, מ-Excel, Google, Facebook או ידני. מַפּים עמודות, ואנחנו מסירים כפילויות ומוסיפים הכל ל-CRM.
        </p>
      </div>

      {/* 1 — source + input */}
      <div style={card}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
          <strong style={{ fontSize: 14 }}>מקור הלידים:</strong>
          <select value={source} onChange={(e) => setSource(e.target.value)} style={sel}>
            {SOURCES.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', padding: '8px 14px', borderRadius: 8, border: '1px solid var(--border,#2a3344)', fontSize: 14, fontWeight: 600 }}>
            <Upload size={15} /> העלאת קובץ CSV
            <input type="file" accept=".csv,.tsv,.txt" onChange={onFile} style={{ display: 'none' }} />
          </label>
        </div>
        <textarea
          value={raw}
          onChange={(e) => { setRaw(e.target.value); setTouched(false); setResult(null); setErr(''); }}
          placeholder={'או הדביקו כאן (עם שורת כותרת):\nשם, אימייל, טלפון\nדנה כהן, dana@example.com, 050-1234567'}
          dir="ltr"
          style={{ width: '100%', minHeight: 130, padding: 12, borderRadius: 10, border: '1px solid var(--border,#2a3344)', background: 'var(--bg,#0d1320)', color: 'inherit', fontSize: 13.5, fontFamily: 'monospace', resize: 'vertical' }}
        />
      </div>

      {/* 2 — column mapping */}
      {parsed.headers.length > 0 && (
        <div style={card}>
          <strong style={{ fontSize: 14, display: 'block', marginBottom: 12 }}>מיפוי עמודות ({parsed.rows.length} שורות)</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            {[
              { label: 'שם', val: nameCol, set: setNameCol },
              { label: 'אימייל', val: emailCol, set: setEmailCol },
              { label: 'טלפון', val: phoneCol, set: setPhoneCol },
            ].map((m) => (
              <label key={m.label} style={{ display: 'grid', gap: 5, fontSize: 13 }}>
                <span style={{ opacity: 0.75 }}>{m.label}</span>
                <select value={m.val} onChange={(e) => { setTouched(true); m.set(Number(e.target.value)); }} style={{ ...sel, width: '100%' }}>
                  <option value={-1}>— ללא —</option>
                  {parsed.headers.map((h, i) => <option key={i} value={i}>{h || `עמודה ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>

          {/* preview */}
          {usable.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <span style={{ fontSize: 12.5, opacity: 0.7 }}>תצוגה מקדימה ({usable.length} לייבוא):</span>
              <div style={{ overflowX: 'auto', marginTop: 6 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead><tr style={{ opacity: 0.6 }}><th style={{ textAlign: 'start', padding: '4px 8px' }}>שם</th><th style={{ textAlign: 'start', padding: '4px 8px' }}>אימייל</th><th style={{ textAlign: 'start', padding: '4px 8px' }}>טלפון</th></tr></thead>
                  <tbody>
                    {usable.slice(0, 5).map((m, i) => (
                      <tr key={i} style={{ borderTop: '1px solid var(--border,#2a3344)' }}>
                        <td style={{ padding: '6px 8px' }}>{m.full_name || '—'}</td>
                        <td style={{ padding: '6px 8px' }} dir="ltr">{m.email || '—'}</td>
                        <td style={{ padding: '6px 8px' }} dir="ltr">{m.phone || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {err && <p role="alert" style={{ color: '#f87171', fontSize: 14, margin: 0 }}>{err}</p>}

      {result ? (
        <div style={{ ...card, borderColor: 'rgba(35,206,134,.4)', background: 'rgba(35,206,134,.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Check size={18} style={{ color: '#23ce86' }} />
            <strong style={{ fontSize: 15 }}>הייבוא הסתיים</strong>
          </div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>
            ✅ נוספו <b>{result.imported}</b> אנשי קשר · 🔁 דילגנו על <b>{result.duplicates}</b> כפולים · ⚠️ <b>{result.invalid}</b> שורות ריקות.
          </p>
          <Link href={`/${locale}/dashboard/crm`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, fontSize: 14, fontWeight: 700, color: '#23ce86', textDecoration: 'none' }}>
            לאנשי הקשר ב-CRM <ArrowRight size={15} style={{ transform: 'scaleX(-1)' }} />
          </Link>
        </div>
      ) : (
        <button
          type="button" onClick={runImport} disabled={pending || !usable.length}
          style={{ justifySelf: 'start', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 24px', borderRadius: 12, border: 'none', cursor: usable.length ? 'pointer' : 'not-allowed', fontWeight: 800, fontSize: 15.5, background: 'linear-gradient(180deg,#23ce86,#1cb677)', color: '#04261a', opacity: usable.length ? 1 : 0.5 }}
        >
          <FileSpreadsheet size={17} /> {pending ? 'מייבא…' : `ייבוא ${usable.length} לידים`}
        </button>
      )}
    </div>
  );
}
