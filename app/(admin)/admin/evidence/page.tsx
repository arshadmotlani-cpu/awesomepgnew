import { requireAdminSession } from '@/src/lib/auth/guards';
import { listEvidenceForAdmin } from '@/src/lib/evidence/residentEvidence';

export const dynamic = 'force-dynamic';

export default async function AdminEvidencePage() {
  const session = await requireAdminSession('/admin/evidence');
  const files = await listEvidenceForAdmin(session);

  return (
    <main className="space-y-4 p-6">
      <h1 className="text-xl font-semibold text-white">Preserved resident evidence</h1>
      <p className="text-sm text-apg-silver">
        These files are not public. Open or download only the files your property access allows.
      </p>
      {files.length === 0 ? (
        <p className="text-sm text-apg-silver">No preserved files are available for your access.</p>
      ) : (
        <ul className="space-y-2">
          {files.map((file) => {
            const href = `/api/admin/evidence/${file.relativePath}`;
            return (
              <li key={file.relativePath} className="flex flex-wrap gap-3 text-sm">
                <a className="text-apg-orange underline" href={href}>
                  {file.relativePath}
                </a>
                <a className="text-apg-silver underline" href={`${href}?download=1`}>
                  Download
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
