import { notFound } from 'next/navigation';
import { PgPublicListingControls } from '@/src/components/pg-product-admin/PgPublicListingControls';
import { PgAdminForm } from '@/src/components/admin/PgAdminForm';
import { requireAdminPagePermission } from '@/src/lib/auth/guards';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { isBlobPublicConfigured } from '@/src/lib/storage/blob';
import { getPgForAdmin } from '@/src/services/pgAdmin';
import { uploadPgImageAction, uploadPgVideoAction } from '../../actions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function PgListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ pgId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const session = await requireAdminPagePermission('pgs:write');
  const { pgId } = await params;
  const sp = await searchParams;
  const pg = await getPgForAdmin(pgId, session);
  if (!pg) notFound();

  const blobUpload = isBlobPublicConfigured();

  const newProduct = await isNewProductStagingForRequest();

  return (
    <section>
      {newProduct ? (
        <PgPublicListingControls
          pgId={pg.id}
          status={pg.publicListingStatus}
          propertyName={pg.name}
        />
      ) : null}
      {sp.created === '1' ? (
        <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
          PG created. Next: open{' '}
          <strong>2. Rooms & electricity</strong> to add beds and meter readings, then{' '}
          <strong>3. Collections</strong> for QR payments.
        </p>
      ) : null}
      <PgAdminForm
        mode="edit"
        pg={pg}
        blobUploadConfigured={blobUpload}
        blobImageUploadAction={blobUpload ? uploadPgImageAction : undefined}
        blobVideoUploadAction={blobUpload ? uploadPgVideoAction : undefined}
      />
    </section>
  );
}
