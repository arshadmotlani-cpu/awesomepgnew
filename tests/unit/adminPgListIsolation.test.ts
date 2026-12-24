import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  adminScopedPgIds,
  filterRowsByAdminPgScope,
} from '../../src/lib/auth/pgAccess';

const manager = { role: 'pg_manager' as const, pgScope: ['pg-a'] };
const owner = { role: 'super_admin' as const, pgScope: [] as string[] };

describe('admin PG list isolation', () => {
  it('keeps Super Admin unrestricted and filters other roles to pgScope', () => {
    assert.equal(adminScopedPgIds(owner), undefined);
    assert.deepEqual(adminScopedPgIds(manager), ['pg-a']);
    const rows = [
      { pgId: 'pg-a', name: 'A' },
      { pgId: 'pg-b', name: 'B' },
    ];
    assert.deepEqual(
      filterRowsByAdminPgScope(manager, rows).map((row) => row.pgId),
      ['pg-a'],
    );
    assert.equal(filterRowsByAdminPgScope(owner, rows).length, 2);
  });

  it('scopes deposit, PG, invoice and overview loaders to the signed-in admin', () => {
    const deposits = readFileSync(join(process.cwd(), 'app/(admin)/admin/deposits/page.tsx'), 'utf8');
    const pgs = readFileSync(join(process.cwd(), 'app/(admin)/admin/pgs/page.tsx'), 'utf8');
    const invoices = readFileSync(join(process.cwd(), 'app/(admin)/admin/invoices/page.tsx'), 'utf8');
    const overview = readFileSync(join(process.cwd(), 'src/services/overviewReportingService.ts'), 'utf8');
    const estimated = readFileSync(join(process.cwd(), 'src/services/estimatedRevenueService.ts'), 'utf8');
    assert.match(deposits, /listDepositInvoiceRecords\(\{ view, session \}\)/);
    assert.match(pgs, /filterRowsByAdminPgScope/);
    assert.match(invoices, /getInvoiceCommandCenterData\(selectedDate, session\)/);
    assert.match(overview, /adminScopedPgIds\(session\)/);
    assert.match(overview, /filterRowsByAdminPgScope/);
    assert.match(estimated, /ANY\(\$\{bedIdArray\}\)/);
    assert.doesNotMatch(estimated, /ANY\(\$\{bedIds\}::uuid\[\]\)/);
    const invoiceCenter = readFileSync(
      join(process.cwd(), 'src/services/invoiceCommandCenter.ts'),
      'utf8',
    );
    assert.match(invoiceCenter, /getFinancialTimelineForDate\(selectedDate, session\)/);
    assert.match(invoiceCenter, /getDailyCollectionTotals\(selectedDate, session\)/);
    const residents = readFileSync(
      join(process.cwd(), 'app/(admin)/admin/residents/page.tsx'),
      'utf8',
    );
    assert.match(residents, /requireAdminPagePermission\('bookings:write'\)/);
    const pricing = readFileSync(
      join(process.cwd(), 'src/services/pricingCommandCenterLoader.ts'),
      'utf8',
    );
    assert.match(pricing, /filterRowsByAdminPgScope/);
    const collections = readFileSync(
      join(process.cwd(), 'app/(admin)/admin/collections/page.tsx'),
      'utf8',
    );
    assert.match(collections, /todayString\(\)/);
    assert.doesNotMatch(collections, /formatDate\(new Date\(\)\)/);
    assert.match(collections, /filterRowsByAdminPgScope/);
    const billing = readFileSync(join(process.cwd(), 'app/(admin)/admin/billing/page.tsx'), 'utf8');
    assert.match(billing, /filterRowsByAdminPgScope/);
    assert.match(billing, /getBillingHealthSnapshot\(session\)/);
    const billingRecon = readFileSync(
      join(process.cwd(), 'src/services/billingCycleReconciliation.ts'),
      'utf8',
    );
    assert.match(billingRecon, /adminPgIdInScopeSql\(rentInvoices\.pgId, session\)/);
    assert.match(billingRecon, /sumPaidRentForBillingMonth\(billingMonth, session\)/);
    const billingHealth = readFileSync(join(process.cwd(), 'src/services/billingHealth.ts'), 'utf8');
    assert.match(billingHealth, /adminPgIdInScopeSql\(rentInvoices\.pgId, session\)/);
    const kyc = readFileSync(
      join(process.cwd(), 'app/(admin)/admin/residents/kyc/page.tsx'),
      'utf8',
    );
    assert.match(kyc, /requireAdminPagePermission\('kyc:write'\)/);
    assert.match(kyc, /listPendingKycSubmissionsForAdmin/);
    const supplementary = readFileSync(
      join(process.cwd(), 'src/lib/operations/supplementaryOperationsQueue.ts'),
      'utf8',
    );
    assert.match(supplementary, /listPendingKycSubmissionsForAdmin/);
    const residentsOps = readFileSync(
      join(process.cwd(), 'src/services/residentOperationsDashboard.ts'),
      'utf8',
    );
    assert.match(residentsOps, /listPendingKycSubmissionsForAdmin\(session\)/);
    assert.match(residentsOps, /filterRowsByAdminPgScope\(session, openRentRes\.ok \? openRentRes\.data : \[\]\)/);
    const residentsPage = readFileSync(
      join(process.cwd(), 'src/services/residentOperationsResidentsPage.ts'),
      'utf8',
    );
    assert.match(residentsPage, /filterRowsByAdminPgScope\(session, openRentRes\.ok \? openRentRes\.data : \[\]\)/);
    const operationsQueue = readFileSync(
      join(process.cwd(), 'src/services/unifiedOperationsQueue.ts'),
      'utf8',
    );
    assert.match(operationsQueue, /session\.role !== 'super_admin'/);
    assert.match(operationsQueue, /!row\.pgId/);
    const pgLayout = readFileSync(
      join(process.cwd(), 'app/(admin)/admin/pgs/[pgId]/layout.tsx'),
      'utf8',
    );
    assert.match(pgLayout, /requireAdminPagePermission\('pgs:write'\)/);
    assert.match(pgLayout, /adminCanAccessPg\(session, pgId\)/);
    assert.match(pgLayout, /notFound\(\)/);
  });
});
