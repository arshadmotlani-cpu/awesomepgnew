/**
 * Permission granting and salary viewing/management belong to the Owner only.
 * Applied when grants are resolved, so role templates stored in the database and
 * per-employee overrides cannot hand these to anyone else.
 *
 * "Own salary" keys (finance.view_own_salary, payroll.own.*) are not restricted.
 */
import { normalizeAccessRole } from '@/src/workforce/accessRoles';
import { permissionSatisfied } from '@/src/workforce/permissions/aliases';
import type { WorkforcePermissionKey } from '@/src/workforce/permissions/library';

export const OWNER_ONLY_CAPABILITIES = [
  'permissions.manage',
  'system.settings',
  'finance.view_salary',
  'finance.manage_salary',
  'finance.pay_salary',
  'finance.view_salary_qr',
  'payroll.salary.view',
  'payroll.salary.generate',
  'payroll.salary.approve',
  'payroll.salary.edit',
  'payroll.payment.record',
  'payroll.advance.manage',
  'payroll.tips.manage',
  'payroll.incentive.manage',
  'payroll.export',
  'payroll.view_reports',
  'reports.salary.view',
  'expenses.salary.view',
  'expenses.salary.add',
  'expenses.salary.edit',
  'staff.view_financials',
  'staff.banking.view',
] as const;

/** True when holding `key` would satisfy any Owner-only capability. */
export function isOwnerOnlyGrant(key: string): boolean {
  return OWNER_ONLY_CAPABILITIES.some((capability) => permissionSatisfied([key], capability));
}

/**
 * What someone who is not the Owner may not change on an employee profile.
 * Setting another person's password or login email would let the editor sign in as
 * them, and so see their pay or use rights the editor does not hold.
 */
export function nonOwnerProfileEditError(input: {
  actorEmployeeId: string | null;
  target: { id: string; accessRole: string; email: string | null };
  submitted: { accessRole: string; email: string; password: string };
}): string | null {
  const { actorEmployeeId, target, submitted } = input;
  if (normalizeAccessRole(target.accessRole) === 'owner') {
    return 'Only the owner can edit an owner profile.';
  }
  if (submitted.accessRole && submitted.accessRole !== normalizeAccessRole(target.accessRole)) {
    return 'Only the owner can change access roles.';
  }
  if (target.id === actorEmployeeId) return null;
  if (submitted.password) return 'Only the owner can set another person’s password.';
  const email = submitted.email.trim().toLowerCase();
  if (email && email !== (target.email ?? '').trim().toLowerCase()) {
    return 'Only the owner can change another person’s login email.';
  }
  return null;
}

export function restrictGrantsToRole(
  accessRole: string | null | undefined,
  permissions: readonly WorkforcePermissionKey[],
): WorkforcePermissionKey[] {
  if (normalizeAccessRole(accessRole) !== 'owner') {
    return permissions.filter((key) => !isOwnerOnlyGrant(key));
  }
  // Owners who manage staff also manage permissions.
  if (permissions.includes('staff.edit') && !permissions.includes('permissions.manage')) {
    return [...permissions, 'permissions.manage'];
  }
  return [...permissions];
}
