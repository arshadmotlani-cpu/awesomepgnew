import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function SettingsWebsitePage() {
  const session = await requireAdminSession('/admin/settings/website');
  if (session.role !== 'super_admin' && session.role !== 'pg_manager') notFound();
  redirect('/admin/website');
}
