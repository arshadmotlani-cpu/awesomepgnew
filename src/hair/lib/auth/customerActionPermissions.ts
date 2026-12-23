/**
 * Rights needed for direct customer money / business actions. Shared by the server
 * guard and by pages, so what the UI offers matches what the server accepts.
 */
import { permissionSatisfied } from '@/src/workforce/permissions/aliases';

export const CUSTOMER_ACTION_PERMISSIONS = {
  walletTopUp: ['quick_sale.sale.complete'],
  membershipSale: ['quick_sale.sale.complete'],
  packageSale: ['quick_sale.sale.complete', 'packages.package.sell'],
  bridalProfile: ['customers.customer.edit'],
} as const;

export type CustomerBusinessAction = keyof typeof CUSTOMER_ACTION_PERMISSIONS;
export type CustomerActionCapabilities = Record<CustomerBusinessAction, boolean>;

/** Every listed right is required. */
export function customerActionCapabilities(
  grantedKeys: readonly string[],
): CustomerActionCapabilities {
  const can = (action: CustomerBusinessAction) =>
    CUSTOMER_ACTION_PERMISSIONS[action].every((key) => permissionSatisfied(grantedKeys, key));
  return {
    walletTopUp: can('walletTopUp'),
    membershipSale: can('membershipSale'),
    packageSale: can('packageSale'),
    bridalProfile: can('bridalProfile'),
  };
}
