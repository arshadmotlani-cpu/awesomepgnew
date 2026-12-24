/**
 * Overview reporting SSOT composer — delegates to existing services only.
 * No SQL, filters, aggregations, or business rules in this module.
 */

import { listPgs, type DashboardStats } from '@/src/db/queries/admin';
import { resolveBillingMonth } from '@/src/lib/dateDefaults';
import { todayString } from '@/src/lib/dates';
import { OPS_QUEUE_FILTERS, type OpsQueueFilter } from '@/src/lib/operations/operationsFilterLinks';
import type { AdminSession } from '@/src/lib/auth/session';
import { adminScopedPgIds, filterRowsByAdminPgScope } from '@/src/lib/auth/pgAccess';
import {
  getCachedDashboardStats,
  getCachedVisitorCountSummary,
} from '@/src/services/adminKpiCache';
import { loadBillingCommandCenterSnapshot } from '@/src/services/billingCommandCenter';
import {
  computeOutstandingMoneyFromInvoices,
  loadInvoiceOutstandingSnapshot,
  loadRentInvoiceStats,
  type InvoiceOutstandingSnapshot,
  type OutstandingMoneyFromInvoices,
  type RentInvoiceStats,
} from '@/src/services/financialSummaryService';
import { getMoveOutPipelineSnapshot } from '@/src/services/moveOutPipelineService';
import { getUpcomingCheckinsCount } from '@/src/services/operationsCenter';
import { getRevenueCommandCenterData, type RevenueCommandCenterData } from '@/src/services/revenueCommandCenter';
import {
  loadEstimatedRevenueSnapshot,
  type EstimatedRevenueSnapshot,
} from '@/src/services/estimatedRevenueService';
import { getUnifiedOperationsQueueForRequest, emptyUnifiedOperationsQueue } from '@/src/services/unifiedOperationsQueue';
import { getActiveTenantCount } from '@/src/services/visitorAnalytics';

export type OperationsQueueCounts = Record<OpsQueueFilter, number>;

export type OverviewReportingSnapshot = {
  billingMonth: string;
  monthLabel: string;
  invoiceSnapshot: InvoiceOutstandingSnapshot;
  invoiceOutstanding: OutstandingMoneyFromInvoices;
  rentStats: RentInvoiceStats | null;
  revenue: RevenueCommandCenterData;
  billingCenter: Awaited<ReturnType<typeof loadBillingCommandCenterSnapshot>>;
  operationsQueueCounts: OperationsQueueCounts;
  dashboard: DashboardStats | null;
  visitors: Awaited<ReturnType<typeof getCachedVisitorCountSummary>>;
  activeTenants: number;
  upcomingCheckins: number;
  moveOutPipeline: Awaited<ReturnType<typeof getMoveOutPipelineSnapshot>>;
  pgCount: number;
  estimatedRevenue: EstimatedRevenueSnapshot;
};

const EMPTY_VISITORS = {
  today: 0,
  week: 0,
  month: 0,
  allTime: 0,
  uniqueToday: 0,
  uniqueWeek: 0,
  uniqueMonth: 0,
  uniqueAllTime: 0,
  returningToday: 0,
  returningWeek: 0,
  returningMonth: 0,
  returningAllTime: 0,
};

function queueCountsFromFilterCounts(
  filterCounts: Array<{ id: OpsQueueFilter; count: number }>,
): OperationsQueueCounts {
  const counts = Object.fromEntries(OPS_QUEUE_FILTERS.map((id) => [id, 0])) as OperationsQueueCounts;
  for (const row of filterCounts) {
    counts[row.id] = row.count;
  }
  return counts;
}

export async function loadOverviewReportingSnapshot(
  session: AdminSession,
  billingMonthInput?: string,
  opts?: { reconcile?: boolean },
): Promise<OverviewReportingSnapshot> {
  const billingMonth = resolveBillingMonth(billingMonthInput);
  const scopedPgIds = adminScopedPgIds(session);
  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${billingMonth}T00:00:00.000Z`));

  const invoiceSnapshot = await loadInvoiceOutstandingSnapshot(session);
  const invoiceOutstanding = computeOutstandingMoneyFromInvoices(invoiceSnapshot);

  const [
    rentStats,
    revenue,
    billingCenter,
    operationsQueue,
    dashboardResult,
    visitors,
    activeTenants,
    upcomingCheckins,
    moveOutPipeline,
    pgs,
    estimatedRevenue,
  ] = await Promise.all([
    loadRentInvoiceStats(session, invoiceSnapshot).catch(() => null),
    getRevenueCommandCenterData({
      billingMonth,
      session,
      invoiceSnapshot,
    }),
    loadBillingCommandCenterSnapshot(session, billingMonth, opts),
    getUnifiedOperationsQueueForRequest(session, null).catch((err) => {
      console.error('[overview] operations queue failed', err);
      return emptyUnifiedOperationsQueue(null);
    }),
    getCachedDashboardStats().catch(() => ({ ok: false as const, error: '' })),
    getCachedVisitorCountSummary().catch((err) => {
      console.error('[overview] visitor analytics query failed', err);
      return EMPTY_VISITORS;
    }),
    getActiveTenantCount().catch(() => 0),
    getUpcomingCheckinsCount(session).catch(() => 0),
    getMoveOutPipelineSnapshot(session).catch((err) => {
      console.error('[overview] move-out pipeline failed', err);
      return {
        activeItems: [],
        approvalItems: [],
        settlementItems: [],
        moveOutNoticeItems: [],
        bedsReleasingItems: [],
        counts: {
          moveOutApprovalRequests: 0,
          moveOutNotices: 0,
          bedsReleasing30Days: 0,
          activeCheckoutSettlements: 0,
        },
        activeVacatingRequestIds: [],
      };
    }),
    listPgs().catch(() => ({ ok: false as const, error: '' })),
    loadEstimatedRevenueSnapshot(scopedPgIds ? { pgIds: scopedPgIds } : undefined).catch((err) => {
      console.error('[overview] estimated revenue failed', err);
      return {
        asOfDate: todayString(),
        monthlyRevenuePaise: 0,
        yearlyRevenuePaise: 0,
        rentableBeds: 0,
        occupiedBeds: 0,
        vacantRentableBeds: 0,
        maintenanceBeds: 0,
        blockedBeds: 0,
        byPg: [],
      } satisfies EstimatedRevenueSnapshot;
    }),
  ]);

  const scopedRevenueByPg = filterRowsByAdminPgScope(session, revenue.byPg);
  const scopedRevenue = {
    ...revenue,
    byPg: scopedRevenueByPg,
    depositPortfolio: {
      ...revenue.depositPortfolio,
      heldPaise: scopedRevenueByPg.reduce((sum, row) => sum + (row.depositHeldPaise ?? 0), 0),
    },
  };
  const scopedPgs = pgs.ok
    ? {
        ...pgs,
        data: filterRowsByAdminPgScope(
          session,
          pgs.data.map((row) => ({ ...row, pgId: row.id })),
        ),
      }
    : pgs;

  return {
    billingMonth,
    monthLabel,
    invoiceSnapshot,
    invoiceOutstanding,
    rentStats,
    revenue: scopedRevenue,
    billingCenter,
    operationsQueueCounts: queueCountsFromFilterCounts(operationsQueue.filterCounts),
    dashboard: dashboardResult.ok ? dashboardResult.data : null,
    visitors,
    activeTenants,
    upcomingCheckins,
    moveOutPipeline,
    pgCount: scopedPgs.ok ? scopedPgs.data.length : scopedRevenue.byPg.length,
    estimatedRevenue,
  };
}
