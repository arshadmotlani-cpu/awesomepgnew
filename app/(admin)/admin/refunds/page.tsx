import { RefundConsoleWorkspace } from '@/src/components/admin/refunds/RefundConsoleWorkspace';
import { requireAdminPagePermission, requireAdminSession } from '@/src/lib/auth/guards';
import { assertAdminBookingAccess } from '@/src/lib/auth/pgAccess';
import { toRefundConsoleWorkspaceDTO } from '@/src/lib/refund/refundConsoleDto';
import { getRefundConsoleWorkspace } from '@/src/services/refundConsole';
import styles from './refunds.module.css';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Refund of Deposit · Admin',
  description: 'Deposit refund payout workspace.',
};

function assertClientSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export default async function RefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string; customer?: string }>;
}) {
  const session = await requireAdminSession('/admin/refunds');
  await requireAdminPagePermission('deposits:write');

  const sp = await searchParams;
  const bookingId = sp.booking?.trim() ?? '';
  const customerId = sp.customer?.trim() ?? '';

  let initialWorkspace = null;
  let initialLoadError: string | null = null;

  if (bookingId) {
    try {
      await assertAdminBookingAccess(session, bookingId);
      const workspace = await getRefundConsoleWorkspace(bookingId);
      if (!workspace) {
        initialLoadError = 'Booking not found.';
      } else {
        try {
          initialWorkspace = assertClientSerializable(toRefundConsoleWorkspaceDTO(workspace));
        } catch {
          initialLoadError = 'Could not prepare refund workspace for display.';
        }
      }
    } catch (err) {
      initialLoadError =
        err instanceof Error ? err.message : 'Could not load refund workspace.';
    }
  }

  return (
    <div data-refund-console-workspace className={styles.workspace}>
      <RefundConsoleWorkspace
        initialBookingId={bookingId || null}
        initialCustomerId={customerId || null}
        initialWorkspace={initialWorkspace}
        initialLoadError={initialLoadError}
      />
    </div>
  );
}
