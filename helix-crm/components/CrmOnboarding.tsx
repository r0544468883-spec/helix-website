'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sparkles, UserPlus, Upload, Building2, KeyRound, Mail, X, ArrowLeft } from 'lucide-react';

const DISMISS_KEY = 'crm_onboarding_dismissed';

// First-run guide for a new CRM. Shown while the workspace is still small (so a
// community member whose CRM already has a few auto-leads from the community
// still sees it), until they dismiss it — the dismissal persists so veterans
// never see it again. `hasLeads` tailors the opener to "your first lead already
// arrived from the community".
export default function CrmOnboarding({ locale, base, hasLeads = false, always = false }: { locale: string; base: string; hasLeads?: boolean; always?: boolean }) {
  const he = locale !== 'en';
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (always) return; // the guide page shows it unconditionally, with no X
    try { if (localStorage.getItem(DISMISS_KEY)) setHidden(true); } catch { /* ignore */ }
  }, [always]);
  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
    setHidden(true);
  }
  if (hidden && !always) return null;

  const t = he
    ? {
        title: 'ברוכים הבאים ל-CRM שלך',
        sub: 'הכל במקום אחד: לקוחות, עסקאות, דיוור ואוטומציות. ככה מתחילים.',
        steps: [
          { icon: UserPlus, label: 'הוסיפו ליד ראשון', desc: 'עם הכפתור "הוספת ליד" למעלה', href: null },
          { icon: Upload, label: 'ייבאו לידים מאקסל/גוגל/פייסבוק', desc: 'קובץ CSV והכל נכנס', href: `${base}/crm/import` },
          { icon: Building2, label: 'צרו חברה וקשרו אליה לידים', desc: 'כל אנשי הקשר של לקוח במקום אחד', href: `${base}/crm/companies` },
          { icon: Mail, label: 'שלחו דיוור ללקוחות', desc: 'קמפיינים ורשימות תפוצה', href: `${base}/email` },
          { icon: KeyRound, label: 'חברו את המיני-סייט שלכם', desc: 'מפתח API — לידים נכנסים אוטומטית', href: `${base}/crm/api` },
        ],
        fromCommunity: 'הליד הראשון שלך כבר הגיע מהקהילה 🎉 הוא מחכה לך ברשימה למטה.',
        dismiss: 'הבנתי, תסגרו את זה',
      }
    : {
        title: 'Welcome to your CRM',
        sub: 'Everything in one place: contacts, deals, email and automations. Here is how to start.',
        steps: [
          { icon: UserPlus, label: 'Add your first lead', desc: 'Use the "Add lead" button above', href: null },
          { icon: Upload, label: 'Import leads from Excel/Google/Facebook', desc: 'One CSV and they are all in', href: `${base}/crm/import` },
          { icon: Building2, label: 'Create a company and link leads', desc: 'All of a client’s people together', href: `${base}/crm/companies` },
          { icon: Mail, label: 'Send email to clients', desc: 'Campaigns and lists', href: `${base}/email` },
          { icon: KeyRound, label: 'Connect your mini-site', desc: 'API key — leads flow in automatically', href: `${base}/crm/api` },
        ],
        fromCommunity: 'Your first lead already arrived from the community 🎉 It is waiting in the list below.',
        dismiss: 'Got it, hide this',
      };

  return (
    <div className="relative bg-surface border border-border rounded-2xl p-5 md:p-6 mb-6 overflow-hidden">
      <div className="absolute -top-16 -end-16 size-40 rounded-full bg-brand/10 blur-2xl pointer-events-none" aria-hidden />
      {!always && (
        <button type="button" onClick={dismiss} aria-label={t.dismiss}
          className="absolute top-3 end-3 text-ink-muted hover:text-ink transition"><X size={18} /></button>
      )}
      <div className="relative flex items-center gap-2.5 mb-1.5">
        <span className="grid place-items-center size-9 rounded-xl bg-brand text-white shrink-0"><Sparkles size={18} aria-hidden /></span>
        <h2 className="font-display text-[19px] md:text-[21px] font-extrabold tracking-tight">{t.title}</h2>
      </div>
      <p className="relative text-[14px] text-ink-secondary mb-3 max-w-[60ch]">{t.sub}</p>
      {hasLeads && (
        <p className="relative inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-brand-ink bg-brand/10 rounded-lg px-3 py-1.5 mb-4">{t.fromCommunity}</p>
      )}
      <div className="relative grid gap-2 sm:grid-cols-2">
        {t.steps.map(({ icon: Icon, label, desc, href }) => {
          const inner = (
            <>
              <span className="grid place-items-center size-9 rounded-lg bg-brand/10 text-brand-ink shrink-0"><Icon size={17} aria-hidden /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-semibold text-ink">{label}</span>
                <span className="block text-[12.5px] text-ink-muted">{desc}</span>
              </span>
              {href && <ArrowLeft size={15} className="text-ink-muted shrink-0 rtl:rotate-0 ltr:rotate-180" aria-hidden />}
            </>
          );
          const cls = 'flex items-center gap-3 rounded-xl border border-border bg-bg px-3.5 py-3 min-h-[56px]';
          return href
            ? <Link key={label} href={href} className={`${cls} hover:border-brand/40 transition`}>{inner}</Link>
            : <div key={label} className={cls}>{inner}</div>;
        })}
      </div>
    </div>
  );
}
