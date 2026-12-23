import type { hairDb } from '@/src/hair/db/client';
import { tenantOrgDefaults } from '@/src/hair/lib/tenant/filters';
import type { TenantContext } from '@/src/hair/lib/tenant/types';
import { wfAuditLog } from '@/src/workforce/db/schema';

export type BusinessAuditActor = {
  employeeId: string | null;
  /** Kept in the diff so legacy admin sessions without an employee record stay traceable. */
  adminUserId: string | null;
};

/** Write an audit row. Pass the transaction of the change being audited. */
export async function recordBusinessAudit(
  db: typeof hairDb,
  input: { action: string; actor: BusinessAuditActor; diff: Record<string, unknown> },
  ctx?: TenantContext | null,
): Promise<void> {
  await db.insert(wfAuditLog).values({
    actorEmployeeId: input.actor.employeeId,
    action: input.action,
    diff: { ...input.diff, actorAdminUserId: input.actor.adminUserId },
    ...tenantOrgDefaults(ctx),
  });
}
