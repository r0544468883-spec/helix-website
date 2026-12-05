import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getWorkspace } from '@/lib/crm-workspace';
import ImportClient from './ImportClient';

export const dynamic = 'force-dynamic';

export default async function ImportContactsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const ws = await getWorkspace(supabase, { id: user.id, email: user.email });
  if (!ws) redirect(`/${locale}/dashboard/crm`);
  return <ImportClient locale={locale} />;
}
