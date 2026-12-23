import { getHairSession } from '@/src/hair/lib/auth/session';
import {
  CUSTOMER_ACTION_PERMISSIONS,
  customerActionCapabilities,
  type CustomerActionCapabilities,
  type CustomerBusinessAction,
} from '@/src/hair/lib/auth/customerActionPermissions';
import { getSessionGrants, requireFyhPermission } from '@/src/workforce/permissions/guards';
import type { BusinessAuditActor } from '@/src/hair/services/businessAudit';

export type CustomerActionActor = BusinessAuditActor;

/** Server guard. Throws unless the signed-in person holds every right for `action`. */
export async function requireCustomerBusinessAction(
  action: CustomerBusinessAction,
): Promise<CustomerActionActor> {
  for (const permission of CUSTOMER_ACTION_PERMISSIONS[action]) {
    await requireFyhPermission({ permission, scope: 'org' });
  }
  const session = await getHairSession();
  return {
    employeeId: session?.workforceEmployeeId ?? null,
    adminUserId: session?.admin.id ?? null,
  };
}

/** For pages: which of the actions to offer. */
export async function getCustomerActionCapabilities(): Promise<CustomerActionCapabilities> {
  const session = await getHairSession();
  if (session?.admin.role === 'super_admin') {
    return { walletTopUp: true, membershipSale: true, packageSale: true, bridalProfile: true };
  }
  const grants = await getSessionGrants('fyh_salon');
  return customerActionCapabilities(grants?.permissions ?? []);
}
