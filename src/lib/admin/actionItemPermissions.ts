/**
 * Rights needed to run an Action Center button. Used both to offer the button and
 * to run it, so the screen and the server agree. Types not listed only navigate
 * or update the item itself.
 */
import { adminHasPermission, type AdminPermission, type AdminRole } from '@/src/lib/auth/roles';

const ACTION_ITEM_PERMISSIONS: Record<string, AdminPermission> = {
  send_whatsapp: 'collections:remind',
  send_email: 'collections:remind',
  generate_payment_link: 'payments:write',
  open_payment_qr: 'payments:write',
};

export function canRunActionItemType(role: AdminRole, actionType: string): boolean {
  const permission = ACTION_ITEM_PERMISSIONS[actionType];
  return !permission || adminHasPermission(role, permission);
}
