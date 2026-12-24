import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { pgs } from '@/src/db/schema';
import { adminCanAccessPg, adminHasPermission } from '@/src/lib/auth/roles';
import type { AdminSession } from '@/src/lib/auth/session';

/**
 * Preserved production screenshots and investigation snapshots.
 * They stay outside public/. A file is served only through the admin evidence route.
 *
 * `pgSlug` is set only when the file itself records that property.
 * Files with no property are Super Admin only, so a manager cannot open
 * another property's residents by guessing a filename.
 */
export const SHANTINAGAR_PG_SLUG = 'shantinagar-awesome-pg';

export type EvidenceFile = {
  /** Path under qa-evidence/, using forward slashes. */
  relativePath: string;
  contentType: string;
  pgSlug: string | null;
};

const PNG = 'image/png';
const JSON_TYPE = 'application/json';

function png(relativePath: string, pgSlug: string | null): EvidenceFile {
  return { relativePath, contentType: PNG, pgSlug };
}

function json(relativePath: string, pgSlug: string | null): EvidenceFile {
  return { relativePath, contentType: JSON_TYPE, pgSlug };
}

const HARISH = 'prod-verify-harish-2026-06-23';
const EXPRESS = 'express-booking-e2e';

export const EVIDENCE_FILES: readonly EvidenceFile[] = [
  json('checkout-investigation/investigation.json', SHANTINAGAR_PG_SLUG),
  json('checkout-investigation/repair.json', SHANTINAGAR_PG_SLUG),
  json('checkout-investigation/scrape.json', null),
  json('prod-checkout-complete-smoke/report.json', null),
  json(`${HARISH}/followup.json`, null),
  json(`${HARISH}/result.json`, null),
  json('shantinagar-cert-baseline.json', SHANTINAGAR_PG_SLUG),
  json('shantinagar-production-cert-report.json', SHANTINAGAR_PG_SLUG),
  json('shantinagar-production-cert-report-live.json', SHANTINAGAR_PG_SLUG),
  ...[
    '01-checkout-settlements-list.png',
    '01b-tab-completed.png',
    '02-residents-search-harish.png',
    '03-settlement-detail-before.png',
    '03b-settlement-expanded.png',
    '04-settlement-already-complete.png',
    '04-settlement-detail-after-complete.png',
    '05-deposits-ledger.png',
    '05b-deposits-detail.png',
    '05c-deposits-harish-full.png',
    '06-bed-map.png',
    '06c-shantinagar-pg.png',
    '07-awaiting-resident-queue.png',
    '07b-awaiting-review-queue.png',
    '08-refund-pending-queue.png',
    '08b-completed-queue.png',
    '09-vacating-queue.png',
    '10-resident-view.png',
    '11-settlement-done-tab-ref.png',
    '12-harish-deposit-detail.png',
    '13-completed-queue.png',
    '14-bed-map-room203.png',
    '15-resident-account.png',
    '16-deposits-settled-tab.png',
  ].map((name) => png(`${HARISH}/${name}`, null)),
  ...[
    'desktop-01-live-search.png',
    'desktop-02-waqar-active-tenancy.png',
    'desktop-03-historical-fixed-stay.png',
    'desktop-04-monthly-stay.png',
    'desktop-05-paid-invoice.png',
    'desktop-06-due-invoice.png',
    'mobile-01-live-search.png',
    'mobile-02-waqar-active-tenancy.png',
    'mobile-03-historical-fixed-stay.png',
    'mobile-04-monthly-stay.png',
    'mobile-05-paid-invoice.png',
    'mobile-06-due-invoice.png',
  ].map((name) => png(`${EXPRESS}/${name}`, null)),
];

export const STAGING_PG_A_SLUG = 'staging-pg-a';

export const STAGING_EVIDENCE_FILES: readonly EvidenceFile[] = [
  json('synthetic-report.json', STAGING_PG_A_SLUG),
  png('synthetic-meter.png', STAGING_PG_A_SLUG),
  png('synthetic-kyc-selfie.png', STAGING_PG_A_SLUG),
];

const PRODUCTION_BY_PATH = new Map(EVIDENCE_FILES.map((file) => [file.relativePath, file]));
const STAGING_BY_PATH = new Map(STAGING_EVIDENCE_FILES.map((file) => [file.relativePath, file]));

/** Production keeps the preserved files. Staging and other non-production hosts never serve them. */
export function usesProductionEvidencePack(): boolean {
  return process.env.VERCEL_ENV === 'production';
}

export function evidenceAllowlist(): readonly EvidenceFile[] {
  return usesProductionEvidencePack() ? EVIDENCE_FILES : STAGING_EVIDENCE_FILES;
}

export function evidenceRoot(): string {
  return path.join(process.cwd(), usesProductionEvidencePack() ? 'qa-evidence' : 'qa-evidence-staging');
}

/** Reject traversal and anything that is not an allowlisted evidence file. */
export function resolveEvidenceFile(segments: string[]): EvidenceFile | null {
  if (segments.length === 0) return null;
  if (segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('/'))) {
    return null;
  }
  const relativePath = segments.join('/');
  const file = (usesProductionEvidencePack() ? PRODUCTION_BY_PATH : STAGING_BY_PATH).get(relativePath);
  if (!file) return null;
  const absolute = path.join(evidenceRoot(), relativePath);
  if (!absolute.startsWith(evidenceRoot() + path.sep)) return null;
  return file;
}

export function readEvidenceBytes(file: EvidenceFile): Buffer | null {
  const absolute = path.join(evidenceRoot(), file.relativePath);
  if (!absolute.startsWith(evidenceRoot() + path.sep) || !existsSync(absolute)) return null;
  return readFileSync(absolute);
}

export async function adminCanReadEvidence(
  session: AdminSession,
  file: EvidenceFile,
): Promise<boolean> {
  if (session.role === 'super_admin') return true;
  if (!file.pgSlug) return false;
  if (!adminHasPermission(session.role, 'kyc:write')) return false;
  const [pg] = await db.select({ id: pgs.id }).from(pgs).where(eq(pgs.slug, file.pgSlug)).limit(1);
  if (!pg) return false;
  return adminCanAccessPg({ role: session.role, pgScope: session.pgScope }, pg.id);
}

export async function listEvidenceForAdmin(session: AdminSession): Promise<EvidenceFile[]> {
  const visible: EvidenceFile[] = [];
  for (const file of evidenceAllowlist()) {
    if (await adminCanReadEvidence(session, file)) visible.push(file);
  }
  return visible;
}
