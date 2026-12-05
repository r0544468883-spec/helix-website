import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getDict } from '@/lib/i18n';
import { getWorkspace } from '@/lib/crm-workspace';
import CrmCustomFieldsManager from '@/components/CrmCustomFieldsManager';
import type { CustomField } from '@/app/crm-actions';

export const dynamic = 'force-dynamic';
type Params = Promise<{ locale: string }>;

export default async function CrmFieldsPage({ params }: { params: Params }) {
  const { locale } = await params;
  const t = getDict(locale).crm;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) return <div className="max-w-[680px] mx-auto px-5 md:px-10 pt-20 text-center"><p className="text-ink-secondary">{t.setupPending}</p></div>;

  const { data } = await supabase.from('crm_custom_fields').select('id, entity, key, label, type, options, position').eq('workspace_id', ws.workspaceId).order('entity').order('position');
  return <CrmCustomFieldsManager locale={locale} fields={(data ?? []) as CustomField[]} />;
}
