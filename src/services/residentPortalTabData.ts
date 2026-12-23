/**
 * Customer resident portal — tab-scoped data loaders.
 * Uses preloaded ResidentAccountContext to avoid duplicate SSOT fetches.
 */
import { loadResidentTransferMeterStatus } from '@/src/services/roomTransferResidentMeterStatus';
import {
  getVacatingForBooking,
  listElectricityInvoicesForBooking,
  listPaymentsForBooking,
  listRentInvoicesForBooking,
  listResidentBookingsForCustomer,
  type ResidentBookingRow,
} from '@/src/db/queries/customer';
import type { CustomerSession } from '@/src/lib/auth/session';
import {
  mapDevDurationToBookingMode,
  type DevResidentDurationMode,
} from '@/src/lib/auth/developerTestResident.server';
import { titleCase } from '@/src/lib/format';
import { buildFallbackPgLetterhead } from '@/src/lib/billing/pgLetterheadFallback';
import { paymentLinkPublicUrl } from '@/src/lib/billing/paymentLinkUrl';
import { getDepositRefundSettlementPreview } from '@/src/lib/deposits/depositRefundSettlementPreview';
import type { ConciergeContext } from '@/src/lib/concierge/answers';
import { loadResidentBrainSnapshot } from '@/src/lib/residents/loadResidentBrainSnapshot';
import { loadPortalSectionSafe } from '@/src/lib/residents/residentPortalLoaderSafety';
import { buildResidentBillRowsFromDetail } from '@/src/lib/residents/residentPortalBillRows';
import { loadPriorElectricityCollectionByBooking } from '@/src/lib/billing/electricityPriorCollection';
import { listResidentFinancialInvoiceBillRows } from '@/src/lib/residents/residentFinancialInvoiceDueRows';
import {
  buildResidentPayableNowRows,
  computeResidentPayableNowTotalPaise,
  resolveResidentPayAllPresentation,
} from '@/src/lib/residents/residentPayableNowProjection';
import { ensureResidentPayAllPaymentHref } from '@/src/services/residentPayAllPayment';
import { buildResidentElectricityHistoryItems } from '@/src/lib/residents/residentElectricityHistoryPresentation';
import { loadResidentElectricityBillExplanations } from '@/src/lib/residents/residentElectricityBillExplanation';
import { billingCycleLabel, enrichBillDueRow, moveOutStatusLabel } from '@/src/lib/residents/residentPortalPresentation';
import { isFixedStayDurationMode } from '@/src/lib/checkout/checkoutWorkflow';
import {
  loadPendingRentGenerationNotice,
  loadResidentMonthlyRentDisplay,
  resolveResidentMonthlyRentPaise,
} from '@/src/lib/residents/residentPortalFinancials';
import { loadResidentElectricityBillingState } from '@/src/lib/residents/residentElectricityBillingState';
import { requestTypeLabel, type ActiveRequestItem } from '@/src/lib/residents/requestCenter';
import { resolveActivePortalVacating } from '@/src/lib/residents/residentPortalVacating';
import { getPortalTenancyForCustomer } from '@/src/lib/residentActiveTenancy';
import { getDepositRefundEligibility } from '@/src/lib/vacating/depositRefundEligibility';
import {
  buildSettlementStatementModel,
  type SettlementStatementDocumentModel,
} from '@/src/lib/vacating/settlementStatementModel';
import type { EstimatedSettlementPreview } from '@/src/lib/vacating/estimatedSettlementPreview';
import type { ResidentSettlementStatementContext } from '@/src/components/customer/account/resident/vacating/ResidentEstimatedSettlementBreakdown';
import type { PaidHistoryRow } from '@/src/components/customer/account/resident/ResidentPaymentsV2Hub';
import type { PaymentDueRow } from '@/src/components/customer/account/resident/ResidentPaymentsPanel';
import type { ResidentElectricityHistoryItem } from '@/src/components/customer/account/resident/ResidentElectricityHistory';
import { getCustomerDepositCredit } from '@/src/services/depositCredit';
import { ensureDepositDuePaymentLink } from '@/src/services/depositCollection';
import { getDepositSummaryForBooking } from '@/src/services/deposits';
import {
  getCheckoutSettlementForCustomer,
  getLatestCheckoutSettlementStatusForCustomer,
  getRefundEligibilitySettlementForCustomer,
  getResidentMoveOutSettlementContext,
} from '@/src/services/checkoutSettlement';
import { getBookingFinancialAccount } from '@/src/services/residentFinancialEngine';
import { getRoomElectricityForCustomer } from '@/src/services/meterElectricity';
import { listActiveRejectionsForCustomer } from '@/src/services/paymentProofRejectionService';
import { getLatestPaymentLinkForResident } from '@/src/services/paymentLinks';
import { listResidentDocumentInvoicesForCustomer } from '@/src/services/residentDocumentInvoices';
import { listOpenRequestsForCustomer } from '@/src/services/residentRequests';
import {
  listOpenRoomChangeRequestsForCustomer,
  openRoomChangeStatusLabel,
} from '@/src/lib/roomTransfer/openRoomChangeRequests';
import { getMembershipForDashboard, isActiveTenant } from '@/src/services/playstationMembership';
import { getReferralSummaryForCustomer } from '@/src/services/referrals';
import type { ResidentAccountContext } from '@/src/services/residentAccountContext';
import { getPendingVacatingDateChangeForBooking } from '@/src/services/vacatingDateChange';
import { resolveNoticeGivenDateForVacating } from '@/src/lib/vacating/noticeDateSsot';
import { countActiveBedsInRoom } from '@/src/lib/roomCapacitySsotDb';
import {
  resolveEffectiveRoomCapacity,
  roommateCountFromRoomCapacity,
} from '@/src/lib/roomCapacitySsot';
import type { DepositRefundSettlementPreview } from '@/src/lib/deposits/depositRefundSettlementPreview';
import type { DepositRefundCeiling } from '@/src/lib/deposits/depositRefundCeiling';
import type { ResidentCreditWalletLine } from '@/src/lib/billing/residentCreditWalletPresentation';
import type { ResidentRefundableNow } from '@/src/lib/billing/residentRefundableNow';

async function buildWalletBalancePresentation(input: {
  walletBookingId: string | null;
  customerId: string;
  hasOpenVacating: boolean;
  refundSettlementPreview: DepositRefundSettlementPreview | null;
  depositRefundCeiling: DepositRefundCeiling | null;
  residentCreditBalancePaise: number;
}): Promise<{
  walletDepositRefundMaxPaise: number;
  walletCheckoutDepositEstimatePaise: number;
  walletResidentCreditBalancePaise: number;
  walletResidentCreditLine: ResidentCreditWalletLine | null;
  walletAvailableRefundPaise: number;
  walletRefundableNow: ResidentRefundableNow | null;
}> {
  const { getBookingMoneyBalances } = await import('@/src/services/bookingMoneyBalances');
  const { getLatestResidentCreditReason } = await import('@/src/services/residentCreditLedger');
  const { buildResidentCreditWalletLine, computeDepositCheckoutEstimatePaise } = await import(
    '@/src/lib/billing/residentCreditWalletPresentation'
  );
  const { getResidentRefundableNowForBooking } = await import('@/src/services/residentRequests');

  const walletRefundableNow =
    input.walletBookingId != null
      ? await getResidentRefundableNowForBooking({
          customerId: input.customerId,
          bookingId: input.walletBookingId,
        })
      : null;

  const walletMoneyBalances = input.walletBookingId
    ? await getBookingMoneyBalances(input.walletBookingId)
    : null;
  const latestCreditReason = await getLatestResidentCreditReason(input.customerId);
  const walletResidentCreditLine = buildResidentCreditWalletLine({
    balancePaise: input.residentCreditBalancePaise,
    primaryReason: latestCreditReason,
    hasOpenVacating: input.hasOpenVacating,
    refundableNowPaise: walletRefundableNow?.prepaidRentRefundableNowPaise ?? 0,
  });

  const walletDepositRefundMaxPaise =
    input.depositRefundCeiling?.availableToRequestPaise ??
    input.refundSettlementPreview?.depositRefundablePaise ??
    0;

  const depositExcess =
    input.depositRefundCeiling?.refundableDepositPaise ??
    input.refundSettlementPreview?.depositRefundablePaise ??
    0;
  const electricityOutstandingPaise =
    input.refundSettlementPreview?.electricityAdjustmentPaise ??
    walletMoneyBalances?.electricity.outstandingPaise ??
    0;

  const walletCheckoutDepositEstimatePaise =
    input.hasOpenVacating && input.refundSettlementPreview?.refundAmountPaise != null
      ? input.refundSettlementPreview.refundAmountPaise
      : computeDepositCheckoutEstimatePaise({
          depositRefundableExcessPaise: depositExcess,
          electricityOutstandingPaise,
        });

  return {
    walletDepositRefundMaxPaise,
    walletCheckoutDepositEstimatePaise,
    walletResidentCreditBalancePaise: input.residentCreditBalancePaise,
    walletResidentCreditLine,
    walletAvailableRefundPaise: walletDepositRefundMaxPaise,
    walletRefundableNow,
  };
}

export type ResidentPortalBookingDetail = {
  booking: ResidentBookingRow;
  bookingId: string;
  bookingCode: string;
  rent: Awaited<ReturnType<typeof listRentInvoicesForBooking>>;
  electricity: Awaited<ReturnType<typeof listElectricityInvoicesForBooking>>;
  deposit: Awaited<ReturnType<typeof getDepositSummaryForBooking>>;
  vacating: Awaited<ReturnType<typeof getVacatingForBooking>>;
  roomElectricity: Awaited<ReturnType<typeof getRoomElectricityForCustomer>>;
};

export type CheckoutSettlementMapValue = {
  status: string;
  rejectionReason?: string | null;
  checkoutSource?: string | null;
  waterfall?: import('@/src/lib/checkout/checkoutSettlementEngineV2').CheckoutSettlementWaterfall | null;
  totalRefundPaise?: number | null;
  payoutUpiId?: string | null;
  refundPaidAt?: Date | null;
};

function labelResidentStatus(value: string | null | undefined): string {
  return titleCase((value ?? 'pending').replace(/_/g, ' '));
}

export async function loadResidentPortalBookingDetail(
  customerId: string,
): Promise<ResidentPortalBookingDetail[]> {
  const bookings = await listResidentBookingsForCustomer(customerId);
  const uniqueBookings: ResidentBookingRow[] =
    bookings.ok && bookings.data.length > 0
      ? Array.from(new Map(bookings.data.map((item) => [item.bookingId, item])).values())
      : [];

  const detail: ResidentPortalBookingDetail[] = [];
  for (const b of uniqueBookings) {
    const [rent, electricity, deposit, vacating, roomElectricity] = await Promise.all([
      listRentInvoicesForBooking(b.bookingId),
      listElectricityInvoicesForBooking(b.bookingId),
      getDepositSummaryForBooking(b.bookingId),
      getVacatingForBooking(b.bookingId),
      getRoomElectricityForCustomer(customerId, b.roomId),
    ]);
    detail.push({
      booking: b,
      bookingId: b.bookingId,
      bookingCode: b.bookingCode,
      rent,
      electricity,
      deposit,
      vacating,
      roomElectricity,
    });
  }
  return detail;
}

export async function loadCheckoutSettlementMaps(
  customerId: string,
  detail: ResidentPortalBookingDetail[],
): Promise<{
  checkoutByBooking: Map<string, string>;
  checkoutSettlementByBooking: Map<string, CheckoutSettlementMapValue>;
}> {
  const checkoutByBooking = new Map<string, string>();
  const checkoutSettlementByBooking = new Map<string, CheckoutSettlementMapValue>();

  for (const d of detail) {
    const moveOutCtx = await getResidentMoveOutSettlementContext(customerId, d.bookingId);
    if (moveOutCtx) {
      checkoutByBooking.set(d.bookingId, moveOutCtx.status);
      checkoutSettlementByBooking.set(d.bookingId, moveOutCtx);
      continue;
    }
    const eligibilitySettlement = await getRefundEligibilitySettlementForCustomer(
      customerId,
      d.bookingId,
    );
    if (eligibilitySettlement) {
      checkoutSettlementByBooking.set(d.bookingId, eligibilitySettlement);
      checkoutByBooking.set(d.bookingId, eligibilitySettlement.status);
      continue;
    }
    const openSettlement = await getCheckoutSettlementForCustomer(customerId, d.bookingId);
    if (openSettlement) {
      checkoutByBooking.set(d.bookingId, openSettlement.status);
      checkoutSettlementByBooking.set(d.bookingId, {
        status: openSettlement.status,
        rejectionReason: openSettlement.refundNotes,
        checkoutSource: openSettlement.checkoutSource,
      });
      continue;
    }
    const status = await getLatestCheckoutSettlementStatusForCustomer(customerId, d.bookingId);
    if (status) checkoutByBooking.set(d.bookingId, status);
  }

  return { checkoutByBooking, checkoutSettlementByBooking };
}

async function resolvePrimaryBooking(
  customerId: string,
  detail: ResidentPortalBookingDetail[],
): Promise<ResidentPortalBookingDetail | undefined> {
  const portalTenancy = await getPortalTenancyForCustomer(customerId);
  return (
    (portalTenancy ? detail.find((d) => d.bookingId === portalTenancy.bookingId) : null) ??
    detail.find((d) => d.booking.status === 'confirmed') ??
    detail[0] ??
    undefined
  );
}

function resolvePrimaryBookingFromPreloaded(
  preloaded: ResidentAccountContext,
  detail: ResidentPortalBookingDetail[],
): ResidentPortalBookingDetail | undefined {
  if (preloaded.primaryBooking) {
    return detail.find((d) => d.bookingId === preloaded.primaryBooking!.bookingId);
  }
  return undefined;
}

async function resolvePortalPrimaryBookingDetail(
  preloaded: ResidentAccountContext,
  customerId: string,
  detail: ResidentPortalBookingDetail[],
): Promise<ResidentPortalBookingDetail | undefined> {
  return resolvePrimaryBookingFromPreloaded(preloaded, detail) ??
    (await resolvePrimaryBooking(customerId, detail));
}

export async function loadResidentConciergeTabData(input: {
  preloaded: ResidentAccountContext;
  session: CustomerSession;
}): Promise<ConciergeContext | null> {
  const primaryBooking = input.preloaded.primaryBooking;
  const financialAccount = input.preloaded.financialSummary;
  if (!primaryBooking || !financialAccount) return null;

  const vacating = await getVacatingForBooking(primaryBooking.bookingId);
  return {
    residentName: input.session.fullName || input.preloaded.customer.fullName || 'Resident',
    pgName: primaryBooking.pgName,
    roomNumber: primaryBooking.roomNumber,
    bedCode: primaryBooking.bedCode,
    rentDuePaise: financialAccount.rentOutstandingPaise,
    electricityDuePaise: financialAccount.electricityOutstandingPaise,
    depositBalancePaise: financialAccount.depositHeldPaise,
    depositDuePaise: financialAccount.deposit.outstandingPaise,
    vacatingStatus: vacating.ok && vacating.data ? vacating.data.status : null,
  };
}

export async function loadResidentReferralsTabData(customerId: string) {
  return getReferralSummaryForCustomer(customerId);
}

export async function loadResidentProfileTabData(input: {
  preloaded: ResidentAccountContext;
  session: CustomerSession;
  simulatedDurationMode: DevResidentDurationMode | null;
  developerTestMode: boolean;
}) {
  const { preloaded, session } = input;
  const customer = preloaded.customer;
  const detail = await loadResidentPortalBookingDetail(session.customerId);
  const primaryBooking = await resolvePortalPrimaryBookingDetail(preloaded, session.customerId, detail);
  const effectiveDurationMode =
    primaryBooking && input.developerTestMode && input.simulatedDurationMode
      ? mapDevDurationToBookingMode(input.simulatedDurationMode)
      : primaryBooking?.booking.durationMode;

  const [depositWallet, tenantActive, checkoutMaps] = await Promise.all([
    getCustomerDepositCredit(session.customerId),
    isActiveTenant(session.customerId),
    loadCheckoutSettlementMaps(session.customerId, detail),
  ]);
  const ps4Membership = tenantActive ? await getMembershipForDashboard(session.customerId) : null;

  const depositDueCards = await Promise.all(
    detail.map(async (d) => {
      const account = await getBookingFinancialAccount({
        bookingId: d.bookingId,
        customerId: session.customerId,
        customerName: session.fullName || customer.fullName || 'Resident',
        customerPhone: customer.phone ?? '',
        bookingCode: d.bookingCode,
        pgId: d.booking.pgId,
        pgName: d.booking.pgName,
        roomNumber: d.booking.roomNumber,
        depositPaise: d.booking.depositPaise,
        depositDuePaise: d.booking.depositDuePaise,
      });
      const depositDuePaise = account.deposit.outstandingPaise;
      const collected = account.deposit.paidPaise;
      let paymentLinkUrl: string | null = null;
      const existing = await getLatestPaymentLinkForResident(session.customerId, 'deposit');
      if (depositDuePaise > 0) {
        paymentLinkUrl =
          existing?.status === 'active' && existing.bookingId === d.bookingId
            ? paymentLinkPublicUrl(existing.id)
            : await ensureDepositDuePaymentLink(d.bookingId);
      }
      return {
        bookingId: d.bookingId,
        depositPaise: account.deposit.requiredPaise,
        collectedPaise: collected,
        depositDuePaise,
      };
    }),
  );

  const primaryDepositCard = depositDueCards[0];
  const primaryVacating = primaryBooking?.vacating.ok ? primaryBooking.vacating.data : null;
  const hasOpenVacating = Boolean(
    primaryVacating && ['pending', 'approved'].includes(primaryVacating.status),
  );

  const walletBooking =
    detail.reduce(
      (best, d) => {
        const bal = d.deposit?.refundableBalancePaise ?? 0;
        const bestBal = best?.deposit?.refundableBalancePaise ?? 0;
        return bal >= bestBal ? d : best;
      },
      detail[0] ?? null,
    ) ?? primaryBooking;

  const activeTenancy = await getPortalTenancyForCustomer(session.customerId);
  const refundSettlementPreview = walletBooking
    ? await getDepositRefundSettlementPreview(walletBooking.bookingId)
    : null;

  const { getDepositRefundCeilingForBooking } = await import(
    '@/src/lib/deposits/depositRefundCeiling'
  );
  const depositRefundCeiling = walletBooking
    ? await getDepositRefundCeilingForBooking(walletBooking.bookingId)
    : null;
  const { getResidentCreditBalance, reconcileStaleMoveOutUnusedRentWalletCredits } = await import(
    '@/src/services/residentCreditLedger'
  );
  await reconcileStaleMoveOutUnusedRentWalletCredits({ customerId: session.customerId });
  const residentCreditBalancePaise = await getResidentCreditBalance(session.customerId);

  const refundEligibility = walletBooking
    ? getDepositRefundEligibility({
        vacating: walletBooking.vacating.ok ? walletBooking.vacating.data : null,
        booking: {
          status: walletBooking.booking.status,
          durationMode: walletBooking.booking.durationMode,
          expectedCheckoutDate: walletBooking.booking.expectedCheckoutDate,
          createdAt: walletBooking.booking.createdAt,
        },
        settlement: checkoutMaps.checkoutSettlementByBooking.get(walletBooking.bookingId) ?? null,
        monthlyRentPaise: walletBooking.booking.monthlyRentPaise,
        hasActiveBedToday: Boolean(activeTenancy?.bookingId === walletBooking.bookingId),
      })
    : { canRequestRefund: false, lockReason: 'No active booking found.' };

  const walletDepositHeldPaise =
    depositRefundCeiling?.heldPaise ??
    (depositWallet.totalHeldPaise > 0
      ? depositWallet.totalHeldPaise
      : (walletBooking?.deposit?.refundableBalancePaise ??
        primaryBooking?.deposit?.refundableBalancePaise ??
        0));

  const walletPresentation = await buildWalletBalancePresentation({
    walletBookingId: walletBooking?.bookingId ?? null,
    customerId: session.customerId,
    hasOpenVacating,
    refundSettlementPreview,
    depositRefundCeiling,
    residentCreditBalancePaise,
  });
  const walletAvailableRefundPaise = walletPresentation.walletAvailableRefundPaise;
  const walletDepositRefundMaxPaise = walletPresentation.walletDepositRefundMaxPaise;
  const walletCheckoutDepositEstimatePaise = walletPresentation.walletCheckoutDepositEstimatePaise;
  const walletResidentCreditBalancePaise = walletPresentation.walletResidentCreditBalancePaise;
  const walletResidentCreditLine = walletPresentation.walletResidentCreditLine;
  const walletRefundableNow = walletPresentation.walletRefundableNow;

  const walletVacatingActive =
    walletBooking?.vacating.ok &&
    walletBooking.vacating.data &&
    ['pending', 'approved'].includes(walletBooking.vacating.data.status)
      ? walletBooking.vacating.data
      : null;

  const walletUnusedPrepaidRentPaise = walletVacatingActive
    ? (refundSettlementPreview?.unusedPrepaidRentPaise ?? 0)
    : 0;
  const walletDepositRefundablePaise =
    refundSettlementPreview?.depositRefundablePaise ??
    depositRefundCeiling?.refundableDepositPaise ??
    0;

  const referralSummary = await getReferralSummaryForCustomer(session.customerId);
  const monthlyRentDisplay =
    primaryBooking != null
      ? await loadResidentMonthlyRentDisplay({
          bookingId: primaryBooking.bookingId,
          customerId: session.customerId,
        })
      : null;
  const monthlyRentPaise =
    monthlyRentDisplay?.monthlyRentPaise ??
    (primaryBooking != null
      ? await resolveResidentMonthlyRentPaise(primaryBooking.bookingId)
      : 0);

  const moveOutStatus = moveOutStatusLabel({
    vacatingStatus: primaryVacating?.status ?? null,
    checkoutStatus: checkoutMaps.checkoutByBooking.get(primaryBooking?.bookingId ?? '') ?? null,
  });

  const primaryCheckoutSettlement = primaryBooking
    ? checkoutMaps.checkoutSettlementByBooking.get(primaryBooking.bookingId) ?? null
    : null;

  const primaryCheckoutStatus = primaryBooking
    ? checkoutMaps.checkoutByBooking.get(primaryBooking.bookingId) ?? null
    : null;

  const canRequestVacatingDateChange =
    primaryVacating?.status === 'approved' &&
    !primaryCheckoutStatus &&
    !primaryVacating.checkoutSettlementSuppressed &&
    !isFixedStayDurationMode(effectiveDurationMode ?? primaryBooking?.booking.durationMode);

  const depositEntries =
    walletBooking?.deposit?.entries ?? primaryBooking?.deposit?.entries ?? [];

  const roomId = primaryBooking?.booking.roomId ?? null;
  const activeBedCount = roomId ? await countActiveBedsInRoom(roomId) : 0;
  const roomCapacity = resolveEffectiveRoomCapacity({ activeBedCount });
  const roommatesCount = roommateCountFromRoomCapacity(roomCapacity);

  return {
    primaryBooking,
    customer,
    primaryDepositCard,
    primaryVacating,
    hasOpenVacating,
    monthlyRentDisplay,
    monthlyRentPaise,
    moveOutStatus,
    walletDepositHeldPaise,
    walletAvailableRefundPaise,
    walletDepositRefundMaxPaise,
    walletCheckoutDepositEstimatePaise,
    walletResidentCreditBalancePaise,
    walletResidentCreditLine,
    walletRefundableNow,
    walletUnusedPrepaidRentPaise,
    walletDepositRefundablePaise,
    depositRefundCeiling,
    depositEntries,
    refundEligibility,
    refundSettlementPreview,
    referralSummary,
    ps4Membership,
    primaryCheckoutSettlement,
    checkoutByBooking: checkoutMaps.checkoutByBooking,
    effectiveDurationMode,
    canRequestVacatingDateChange,
    roomCapacity,
    roommatesCount,
  };
}

export async function loadResidentPaymentsTabData(input: {
  preloaded: ResidentAccountContext;
  session: CustomerSession;
}) {
  const { preloaded, session } = input;
  const detail = await loadResidentPortalBookingDetail(session.customerId);
  const primaryBooking = await resolvePortalPrimaryBookingDetail(preloaded, session.customerId, detail);

  let optionalDegraded = preloaded.portalOptionalDegraded === true;

  const brainLoad = await loadPortalSectionSafe(
    {
      section: 'brain_snapshot',
      customerId: session.customerId,
      bookingId: primaryBooking?.bookingId ?? null,
      loader: 'loadResidentBrainSnapshot',
      required: false,
    },
    () =>
      loadResidentBrainSnapshot({
        customerId: session.customerId,
        bookingIds: detail.map((d) => d.bookingId),
        financialAccount: preloaded.financialSummary,
      }),
  );
  const brain = brainLoad.ok ? brainLoad.data : null;
  if (!brainLoad.ok) optionalDegraded = true;

  const [activeRejectionsRaw, documentInvoices] = await Promise.all([
    listActiveRejectionsForCustomer(session.customerId),
    listResidentDocumentInvoicesForCustomer(session.customerId),
  ]);
  const activeRejections = new Map(
    activeRejectionsRaw.map((r) => [`${r.entityType}:${r.entityId}`, r] as const),
  );

  const dueBillRows: PaymentDueRow[] = [];
  const pendingApprovalRows: PaymentDueRow[] = [];
  const rejectedBillRows: PaymentDueRow[] = [];
  const paidBillRows: PaidHistoryRow[] = [];
  const cancelledBillRows: PaidHistoryRow[] = [];

  if (detail.length > 0) {
    const paymentProviders = new Map<string, string | null>();
    for (const d of detail) {
      const payments = await listPaymentsForBooking(d.bookingId);
      if (payments.ok) {
        for (const p of payments.data) {
          paymentProviders.set(p.id, p.provider);
        }
      }
    }

    const priorCollectionLoad = await loadPortalSectionSafe(
      {
        section: 'electricity_history',
        customerId: session.customerId,
        bookingId: primaryBooking?.bookingId ?? null,
        loader: 'loadPriorElectricityCollectionByBooking',
        required: false,
      },
      () =>
        loadPriorElectricityCollectionByBooking(
          session.customerId,
          detail.map((d) => ({
            bookingId: d.bookingId,
            electricity: d.electricity.ok
              ? { ok: true as const, data: d.electricity.data }
              : { ok: false as const, data: [] },
          })),
        ),
    );
    const electricityPriorCollectionByBooking = priorCollectionLoad.ok
      ? priorCollectionLoad.data
      : new Map<string, Map<string, number>>();
    if (!priorCollectionLoad.ok) optionalDegraded = true;

    const rejectionOpts = {
      activeRejections,
      paymentProviders,
      electricityPriorCollectionByBooking,
    };
    const allBills = buildResidentBillRowsFromDetail(detail, rejectionOpts);
    dueBillRows.push(...allBills.dueBillRows);
    pendingApprovalRows.push(...allBills.pendingApprovalRows);
    rejectedBillRows.push(...allBills.rejectedBillRows);
    paidBillRows.push(...allBills.paidBillRows);
    cancelledBillRows.push(...allBills.cancelledBillRows);

    // Room-change / custom financial invoices (not rent_invoices / electricity_invoices).
    const financialDue = await listResidentFinancialInvoiceBillRows(session.customerId);
    dueBillRows.push(...financialDue.dueBillRows);
    pendingApprovalRows.push(...financialDue.pendingApprovalRows);

    const primaryDepositCard = detail[0]
      ? await getBookingFinancialAccount({
          bookingId: detail[0].bookingId,
          customerId: session.customerId,
          customerName: session.fullName || preloaded.customer.fullName || 'Resident',
          customerPhone: preloaded.customer.phone ?? '',
          bookingCode: detail[0].bookingCode,
          pgId: detail[0].booking.pgId,
          pgName: detail[0].booking.pgName,
          roomNumber: detail[0].booking.roomNumber,
          depositPaise: detail[0].booking.depositPaise,
          depositDuePaise: detail[0].booking.depositDuePaise,
        }).then((account) => ({
          depositDuePaise: account.deposit.outstandingPaise,
          bookingCode: detail[0]!.bookingCode,
          depositDueDate: detail[0]!.booking.depositDueDate,
          depositCollectionStatus: detail[0]!.booking.depositCollectionStatus,
        }))
      : null;

    if (primaryDepositCard && primaryDepositCard.depositDuePaise > 0) {
      const existing = await getLatestPaymentLinkForResident(session.customerId, 'deposit');
      const paymentLinkUrl =
        existing?.status === 'active' && existing.bookingId === detail[0]!.bookingId
          ? paymentLinkPublicUrl(existing.id)
          : null;
      const depositHref = paymentLinkUrl != null ? `/pay/${paymentLinkUrl.split('/').pop()}` : null;
      const paymentProofPending = Boolean(
        existing?.status === 'active' &&
          existing.bookingId === detail[0]!.bookingId &&
          existing.paymentProofUrl,
      );
      const depositRow: PaymentDueRow = {
        key: 'deposit-due',
        label: 'Security deposit',
        amountPaise: primaryDepositCard.depositDuePaise,
        dueDate: primaryDepositCard.depositDueDate,
        href: depositHref,
        status: paymentProofPending
          ? 'Waiting for admin approval'
          : labelResidentStatus(primaryDepositCard.depositCollectionStatus),
        invoiceNumber: `DEP-${primaryDepositCard.bookingCode}`,
      };
      if (paymentProofPending) {
        pendingApprovalRows.push(depositRow);
      } else {
        dueBillRows.push(depositRow);
      }
    }
  }

  for (const inv of documentInvoices) {
    paidBillRows.push({
      id: inv.id,
      label: inv.label,
      amountPaise: inv.amountPaise,
      paidAt: inv.issuedAt,
      status: inv.status,
      invoiceNumber: inv.invoiceNumber,
      detailHref: inv.detailHref,
      subtitle: inv.stayLabel ? `Stay ${inv.stayLabel}` : null,
    });
  }

  const walletBooking =
    detail.reduce(
      (best, d) => {
        const bal = d.deposit?.refundableBalancePaise ?? 0;
        const bestBal = best?.deposit?.refundableBalancePaise ?? 0;
        return bal >= bestBal ? d : best;
      },
      detail[0] ?? null,
    ) ?? primaryBooking;

  const electricityHistory: ResidentElectricityHistoryItem[] = detail.flatMap((d) => {
    const rows = d.electricity.ok ? d.electricity.data : [];
    return buildResidentElectricityHistoryItems(rows);
  });

  const electricityInvoiceIds = [
    ...dueBillRows,
    ...pendingApprovalRows,
    ...rejectedBillRows,
  ]
    .map((row) => row.electricityInvoiceId)
    .filter((id): id is string => Boolean(id))
    .concat(electricityHistory.map((item) => item.id));
  const explanationsLoad = await loadPortalSectionSafe(
    {
      section: 'electricity_explanations',
      customerId: session.customerId,
      bookingId: primaryBooking?.bookingId ?? null,
      loader: 'loadResidentElectricityBillExplanations',
      required: false,
    },
    () => loadResidentElectricityBillExplanations(electricityInvoiceIds, session.customerId),
  );
  const electricityExplanations = explanationsLoad.ok ? explanationsLoad.data : new Map();
  if (!explanationsLoad.ok) optionalDegraded = true;

  const enrichedDueRows = dueBillRows.map((row) => {
    const enriched = enrichBillDueRow(row);
    if (row.electricityInvoiceId) {
      return {
        ...enriched,
        electricityExplanation: electricityExplanations.get(row.electricityInvoiceId) ?? null,
        calc: undefined,
      };
    }
    return enriched;
  });

  const electricityHistoryWithExplanations = electricityHistory.map((item) => ({
    ...item,
    explanation: electricityExplanations.get(item.id) ?? null,
  }));

  const electricityBillingPending =
    primaryBooking != null
      ? await loadResidentElectricityBillingState({
          roomId: primaryBooking.booking.roomId,
          bookingId: primaryBooking.bookingId,
        })
      : null;

  const pendingRentNotice =
    primaryBooking != null
      ? await loadPendingRentGenerationNotice({
          bookingId: primaryBooking.bookingId,
          customerId: session.customerId,
        })
      : null;

  const financialAccount = brain?.financialAccount ?? preloaded.financialSummary;
  const lifetimeTotals = {
    rentPaidPaise: financialAccount?.rent.paidPaise ?? 0,
    depositPaidPaise: financialAccount?.deposit.paidPaise ?? 0,
    electricityPaidPaise: financialAccount?.electricity.paidPaise ?? 0,
    otherPaidPaise: financialAccount?.other.paidPaise ?? 0,
  };

  const payableNowRows = buildResidentPayableNowRows({
    dueRows: dueBillRows,
    rejectedRows: rejectedBillRows,
    bookingId: primaryBooking?.bookingId ?? null,
  });
  const payableNowTotalPaise = computeResidentPayableNowTotalPaise(payableNowRows);
  const payAllDraft = resolveResidentPayAllPresentation(payableNowRows);
  let payAllHref = payAllDraft.href;
  if (
    payAllDraft.needsAggregateLink &&
    primaryBooking &&
    payableNowRows.length > 1
  ) {
    payAllHref = await ensureResidentPayAllPaymentHref({
      customerId: session.customerId,
      bookingId: primaryBooking.bookingId,
      pgId: primaryBooking.booking.pgId,
      pgName: primaryBooking.booking.pgName,
      roomNumber: primaryBooking.booking.roomNumber,
      bedCode: primaryBooking.booking.bedCode,
      payables: payableNowRows,
    });
  }

  return {
    primaryBooking,
    enrichedDueRows,
    pendingApprovalRows,
    rejectedBillRows,
    paidHistory: paidBillRows.sort((a, b) => (b.paidAt ?? '').localeCompare(a.paidAt ?? '')),
    cancelledBillRows,
    pendingRentNotice,
    electricityBillingPending,
    electricityHistory: electricityHistoryWithExplanations,
    historyHref: walletBooking ? `/account/resident/history/${walletBooking.bookingId}` : null,
    lifetimeTotals,
    payableNowTotalPaise,
    payAll: {
      visible: payAllDraft.visible && Boolean(payAllHref),
      href: payAllHref,
      totalPaise: payableNowTotalPaise,
    },
    optionalDegraded,
  };
}

export async function loadResidentRequestsTabData(input: {
  preloaded: ResidentAccountContext;
  session: CustomerSession;
  simulatedDurationMode: DevResidentDurationMode | null;
  developerTestMode: boolean;
}) {
  const { preloaded, session } = input;
  const detail = await loadResidentPortalBookingDetail(session.customerId);
  const primaryBooking = await resolvePortalPrimaryBookingDetail(preloaded, session.customerId, detail);
  if (!primaryBooking) return null;

  const effectiveDurationMode =
    input.developerTestMode && input.simulatedDurationMode
      ? mapDevDurationToBookingMode(input.simulatedDurationMode)
      : primaryBooking.booking.durationMode;

  const [openRequests, openRoomChanges, checkoutMaps, activeTenancy, depositWallet] = await Promise.all([
    listOpenRequestsForCustomer(session.customerId),
    listOpenRoomChangeRequestsForCustomer(session.customerId),
    loadCheckoutSettlementMaps(session.customerId, detail),
    getPortalTenancyForCustomer(session.customerId),
    getCustomerDepositCredit(session.customerId),
  ]);

  const primaryVacating = resolveActivePortalVacating(primaryBooking.vacating);

  const depositDueCards = await Promise.all(
    detail.map(async (d) => {
      const account = await getBookingFinancialAccount({
        bookingId: d.bookingId,
        customerId: session.customerId,
        customerName: session.fullName || preloaded.customer.fullName || 'Resident',
        customerPhone: preloaded.customer.phone ?? '',
        bookingCode: d.bookingCode,
        pgId: d.booking.pgId,
        pgName: d.booking.pgName,
        roomNumber: d.booking.roomNumber,
        depositPaise: d.booking.depositPaise,
        depositDuePaise: d.booking.depositDuePaise,
      });
      return { depositDuePaise: account.deposit.outstandingPaise };
    }),
  );
  const hasDepositDueFlag = depositDueCards.some((c) => c.depositDuePaise > 0);

  const walletBooking =
    detail.reduce(
      (best, d) => {
        const bal = d.deposit?.refundableBalancePaise ?? 0;
        const bestBal = best?.deposit?.refundableBalancePaise ?? 0;
        return bal >= bestBal ? d : best;
      },
      detail[0] ?? null,
    ) ?? primaryBooking;

  const refundSettlementPreview = walletBooking
    ? await getDepositRefundSettlementPreview(walletBooking.bookingId)
    : null;

  const { getDepositRefundCeilingForBooking } = await import(
    '@/src/lib/deposits/depositRefundCeiling'
  );
  const depositRefundCeiling = walletBooking
    ? await getDepositRefundCeilingForBooking(walletBooking.bookingId)
    : null;

  const { getResidentCreditBalance } = await import('@/src/services/residentCreditLedger');
  const residentCreditBalancePaise = await getResidentCreditBalance(session.customerId);
  const hasOpenVacatingRequests = Boolean(
    primaryVacating && ['pending', 'approved'].includes(primaryVacating.status),
  );

  const walletPresentation = await buildWalletBalancePresentation({
    walletBookingId: walletBooking?.bookingId ?? null,
    customerId: session.customerId,
    hasOpenVacating: hasOpenVacatingRequests,
    refundSettlementPreview,
    depositRefundCeiling,
    residentCreditBalancePaise,
  });
  const walletAvailableRefundPaise = walletPresentation.walletAvailableRefundPaise;
  const walletDepositRefundMaxPaise = walletPresentation.walletDepositRefundMaxPaise;
  const walletCheckoutDepositEstimatePaise = walletPresentation.walletCheckoutDepositEstimatePaise;
  const walletResidentCreditBalancePaise = walletPresentation.walletResidentCreditBalancePaise;
  const walletResidentCreditLine = walletPresentation.walletResidentCreditLine;
  const walletRefundableNow = walletPresentation.walletRefundableNow;

  const walletDepositHeldPaise =
    depositRefundCeiling?.heldPaise ??
    (depositWallet.totalHeldPaise > 0
      ? depositWallet.totalHeldPaise
      : (walletBooking?.deposit?.refundableBalancePaise ?? 0));

  const monthlyRentDisplay = await loadResidentMonthlyRentDisplay({
    bookingId: primaryBooking.bookingId,
    customerId: session.customerId,
  });
  const monthlyRentPaise =
    monthlyRentDisplay?.monthlyRentPaise ??
    (await resolveResidentMonthlyRentPaise(primaryBooking.bookingId));

  let primaryEstimatedSettlement: EstimatedSettlementPreview | null = null;
  let primaryNoticeDisplay: import('@/src/lib/vacating/noticeDeductionPresentation').NoticeSettlementDisplay | null =
    null;
  let primaryPendingDateChangeRequestId: string | null = null;
  let primaryPendingDateChangePreview: import('@/src/services/vacatingDateChange').VacatingDateChangePreview | null =
    null;
  let primarySettlementContext: ResidentSettlementStatementContext | null = null;
  let primarySettlementDocument: SettlementStatementDocumentModel | null = null;
  let primaryExitBrainSnapshot: import('@/src/lib/exit/exitBrainTypes').ResidentExitBrainSnapshot | null =
    null;

  if (primaryVacating) {
    const exitBrainLoad = await loadPortalSectionSafe(
      {
        section: 'exit_brain',
        customerId: session.customerId,
        bookingId: primaryBooking.bookingId,
        loader: 'loadResidentExitBrainSnapshot',
        required: false,
      },
      async () => {
        const { loadResidentExitBrainSnapshot } = await import(
          '@/src/lib/exit/loadResidentExitBrainSnapshot'
        );
        return loadResidentExitBrainSnapshot(primaryBooking.bookingId);
      },
    );
    primaryExitBrainSnapshot = exitBrainLoad.ok ? exitBrainLoad.data : null;
  }

  if (primaryVacating && ['pending', 'approved'].includes(primaryVacating.status)) {
    const immutableNoticeDate = resolveNoticeGivenDateForVacating({
      noticeGivenDate: primaryVacating.noticeGivenDate,
      originalNoticeSubmittedAt: primaryVacating.originalNoticeSubmittedAt,
    });
    const settlementLoad = await loadPortalSectionSafe(
      {
        section: 'vacating_settlement',
        customerId: session.customerId,
        bookingId: primaryBooking.bookingId,
        loader: 'loadVacatingBillingPresentationBundle',
        required: false,
      },
      async () => {
        const { loadVacatingBillingPresentationBundle } = await import(
          '@/src/lib/vacating/loadVacatingBillingPresentation'
        );
        const pendingDateChange = await getPendingVacatingDateChangeForBooking(primaryBooking.bookingId);
        const bundle = await loadVacatingBillingPresentationBundle({
          bookingId: primaryBooking.bookingId,
          noticeGivenDate: immutableNoticeDate,
          vacatingDate: primaryVacating.vacatingDate,
          monthlyRentPaiseSnapshot: primaryVacating.monthlyRentPaiseSnapshot,
          durationMode: effectiveDurationMode ?? primaryBooking.booking.durationMode,
          mode: 'estimate',
          treatAsApprovedForTail: true,
          explanationMeta: {
            bookingCode: primaryBooking.bookingCode,
            residentName: session.fullName || preloaded.customer.fullName || 'Resident',
            vacatingRequestId: primaryVacating.id,
          },
        });
        return { bundle, pendingDateChange };
      },
    );

    if (settlementLoad.ok) {
      const { bundle, pendingDateChange } = settlementLoad.data;
      primaryEstimatedSettlement = bundle?.estimatedSettlement ?? null;
      primaryNoticeDisplay = bundle?.noticeDisplay ?? null;
      primaryPendingDateChangeRequestId = pendingDateChange?.id ?? null;
      primaryPendingDateChangePreview = pendingDateChange?.preview ?? null;
    }

    primarySettlementContext = {
      vacatingRequestId: primaryVacating.id,
      bookingId: primaryBooking.bookingId,
      customerName: session.fullName || preloaded.customer.fullName || 'Resident',
      customerPhone: preloaded.customer.phone ?? undefined,
      bookingCode: primaryBooking.bookingCode,
      pgName: primaryBooking.booking.pgName,
      roomNumber: primaryBooking.booking.roomNumber,
      bedCode: primaryBooking.booking.bedCode,
      noticeGivenDate: resolveNoticeGivenDateForVacating({
        noticeGivenDate: primaryVacating.noticeGivenDate,
        originalNoticeSubmittedAt: primaryVacating.originalNoticeSubmittedAt,
      }),
      vacatingDate: String(primaryVacating.vacatingDate),
    };
    if (primaryEstimatedSettlement && primarySettlementContext) {
      primarySettlementDocument = buildSettlementStatementModel({
        preview: primaryEstimatedSettlement,
        explanations: settlementLoad.ok ? settlementLoad.data.bundle?.settlementExplanations ?? null : null,
        vacatingRequestId: primaryVacating.id,
        bookingId: primaryBooking.bookingId,
        customerName: primarySettlementContext.customerName,
        customerPhone: primarySettlementContext.customerPhone ?? '—',
        bookingCode: primarySettlementContext.bookingCode,
        pgName: primarySettlementContext.pgName,
        roomNumber: primarySettlementContext.roomNumber,
        bedCode: primarySettlementContext.bedCode,
        noticeGivenDate: primarySettlementContext.noticeGivenDate,
        vacatingDate: primarySettlementContext.vacatingDate,
        letterhead: buildFallbackPgLetterhead(primarySettlementContext.pgName),
      });
    }
  }

  const activeRequests: ActiveRequestItem[] = [];
  for (const r of openRequests) {
    activeRequests.push({
      id: r.id,
      type: r.type,
      typeLabel: requestTypeLabel(r.type),
      status: r.status,
      createdAt: r.createdAt,
      adminNotes: r.adminNotes,
    });
  }
  const transferMeters = await loadResidentTransferMeterStatus(openRoomChanges.map((rc) => rc.id));
  for (const rc of openRoomChanges) {
    if (rc.bookingId !== primaryBooking.bookingId) continue;
    activeRequests.unshift({
      id: rc.id,
      type: 'room_change',
      typeLabel: requestTypeLabel('room_change'),
      status: openRoomChangeStatusLabel(rc.workflowState, rc.transferMode),
      createdAt: rc.createdAt,
      roomChangeRequestId: rc.id,
      expectedTransferDate: rc.expectedTransferDate ?? rc.requestedShiftDate,
      toBedLabel: `R${rc.toRoomNumber} · ${rc.toBedCode}`,
      transferMode: rc.transferMode,
      canCancel: true,
      bookingId: rc.bookingId,
      transferMeter: transferMeters.get(rc.id) ?? null,
    });
  }
  if (primaryVacating && ['pending', 'approved'].includes(primaryVacating.status)) {
    activeRequests.unshift({
      id: `vacating-${primaryVacating.id}`,
      type: 'vacating',
      typeLabel: requestTypeLabel('vacating'),
      status: primaryVacating.status,
      createdAt: primaryVacating.createdAt,
      isVacating: true,
    });
  }

  return {
    primaryBooking,
    primaryVacating,
    fromBedId: activeTenancy?.bedId ?? '',
    roomLabel: `${primaryBooking.booking.pgName} · R${primaryBooking.booking.roomNumber}`,
    walletAvailableRefundPaise,
    walletDepositHeldPaise,
    walletDepositRefundMaxPaise,
    walletCheckoutDepositEstimatePaise,
    walletResidentCreditBalancePaise,
    walletResidentCreditLine,
    walletRefundableNow,
    depositRefundCeiling,
    hasDepositDue: hasDepositDueFlag,
    activeRequests,
    monthlyRentPaise,
    effectiveDurationMode,
    checkoutByBooking: checkoutMaps.checkoutByBooking,
    checkoutSettlementByBooking: checkoutMaps.checkoutSettlementByBooking,
    primaryEstimatedSettlement,
    primaryPendingDateChangeRequestId,
    primaryPendingDateChangePreview,
    primarySettlementContext,
    primarySettlementDocument,
    primaryNoticeDisplay,
    primaryExitBrainSnapshot,
  };
}
