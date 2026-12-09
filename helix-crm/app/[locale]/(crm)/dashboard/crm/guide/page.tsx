import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getDict } from '@/lib/i18n';
import { getWorkspace } from '@/lib/crm-workspace';
import CrmOnboarding from '@/components/CrmOnboarding';

export const dynamic = 'force-dynamic';
type Params = Promise<{ locale: string }>;

// The getting-started guide, reachable ANY time from the nav — not only on the
// first run (where the same card auto-shows on the contacts screen until dismissed).
export default async function CrmGuidePage({ params }: { params: Params }) {
  const { locale } = await params;
  const he = locale !== 'en';
  const t = getDict(locale).crm;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) return <div className="max-w-[680px] mx-auto px-5 md:px-10 pt-20 text-center"><p className="text-ink-secondary">{t.setupPending}</p></div>;

  return (
    <div className="plug-ambient">
      <div className="max-w-[820px] mx-auto px-5 md:px-10 pt-8 md:pt-10 pb-20">
        <h1 className="font-display text-[26px] md:text-[30px] font-extrabold tracking-tight mb-1.5"><span className="plug-gradient-text">{he ? 'מדריך התחלה' : 'Getting started'}</span></h1>
        <p className="text-[14px] text-ink-secondary mb-7">{he ? 'כל הצעדים להפעלת ה-CRM, זמינים כאן תמיד.' : 'Every step to get your CRM running, always here.'}</p>
        <CrmOnboarding locale={locale} base={`/${locale}/dashboard`} always />
      </div>
    </div>
  );
}
