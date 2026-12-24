import { getAdminSession } from '@/src/lib/auth/session';
import {
  adminCanReadEvidence,
  readEvidenceBytes,
  resolveEvidenceFile,
} from '@/src/lib/evidence/residentEvidence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return Response.json({ error: 'Admin sign-in required.' }, { status: 401 });
  }

  const { path: segments } = await context.params;
  const file = resolveEvidenceFile(segments ?? []);
  if (!file || !(await adminCanReadEvidence(session, file))) {
    return Response.json({ error: 'Not found.' }, { status: 404 });
  }

  const bytes = readEvidenceBytes(file);
  if (!bytes) {
    return Response.json({ error: 'Not found.' }, { status: 404 });
  }

  const download = new URL(request.url).searchParams.get('download') === '1';
  const filename = file.relativePath.split('/').pop() ?? 'evidence';
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
    },
  });
}
