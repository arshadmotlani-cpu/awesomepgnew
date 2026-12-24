import { ModuleBreadcrumbs } from '@/src/components/admin/ModuleBreadcrumbs';
import { PageHeader } from '@/src/components/admin/PageHeader';
import { SitePublicContentForm } from '@/src/components/admin/SitePublicContentForm';
import { requireAdminSession } from '@/src/lib/auth/guards';
import { notFound } from 'next/navigation';
import { getSitePublicContent } from '@/src/services/sitePublicContent';

export const dynamic = 'force-dynamic';

export default async function SettingsWebsitePage() {
  const session = await requireAdminSession('/admin/settings/website');
  if (session.role !== 'super_admin') notFound();
  const content = await getSitePublicContent();

  return (
    <>
      <ModuleBreadcrumbs items={[{ label: 'Settings', href: '/admin/settings' }, { label: 'Website' }]} />
      <PageHeader
        title="Website copy"
        description="Homepage and About headings for the public customer website. Property listings stay on each PG."
      />
      <SitePublicContentForm
        homepageHeading={content.homepageHeading}
        homepageHeadingAccent={content.homepageHeadingAccent}
        homepageSubheading={content.homepageSubheading}
        aboutHeading={content.aboutHeading}
        aboutBody={content.aboutBody}
      />
    </>
  );
}
