# Move-out settlement — business rules (SSOT)

**Status:** Canonical rule book for Awesome PG move-out money.  
**Scope:** Monthly / open-ended stays with vacating + checkout settlement V2. Fixed-stay rules noted where different.

Every engine calculation must map to exactly one **BR-*** rule below. Implementation lives in the linked modules — do not duplicate math in UI or scripts.

**Related:** [BILLING_COVERAGE_MODEL.md](./BILLING_COVERAGE_MODEL.md) · [BILLING_ENGINE.md](./BILLING_ENGINE.md) · [BILLING_ENGINE_INVARIANTS.md](./BILLING_ENGINE_INVARIANTS.md)

---

## Rule index

| ID | Summary |
|----|---------|
| BR-ANCHOR | Anniversary billing day anchored to move-in; periods clamped to check-in |
| BR-FIRST-MONTH | First rent period / checkout proration at move-in |
| BR-MOVEIN-COVERAGE | Expand move-in-day clamped invoice coverage when full month rent collected at checkout |
| BR-LAST-MONTH | Final anniversary period, invoice suppression, tail rent |
| BR-RENT-PAID | Total rent collected on booking |
| BR-RENT-CONSUMED | Stay-based rent usage capped at paid |
| BR-RENT-UNUSED | Paid minus consumed |
| BR-NOTICE-CHARGE | Missing notice days × daily rent |
| BR-NOTICE-PREPAID | Prepaid rent after vacate offsets notice (coverage model) |
| BR-NOTICE-ORDER | Unused rent bucket first, then deposit |
| BR-DEPOSIT-ESCROW | Deposit held is escrow balance, not spendable credit |
| BR-DEPOSIT-PARTIAL | Partial deposit due is outside move-out waterfall until collected |
| BR-TAIL-CHARGE | When tail rent applies |
| BR-TAIL-NONE | When tail rent does not apply |
| BR-REFUND | Total refund composition |
| BR-FIXED-STAY | Notice and monthly tail rules off |
| BR-ELECTRICITY | Electricity deducted from deposit at checkout |
| BR-DAMAGE | Damage charges in checkout other bucket |
| BR-OTHER | Cleaning/custom checkout deductions |
| BR-INVOICE-SUPPRESS | Approved move-out suppresses pending anniversary invoice |
| BR-MONTHLY-STAY | Monthly product: notice + anniversary + room electricity |

---

## BR-ANCHOR — Billing anchor

**Rule:** Rent billing uses an **anniversary cycle** derived from move-in day-of-month (`billingDay`). Paid invoice windows are mapped to `[periodStart, periodEnd]` per due date. **Coverage never starts before actual move-in** — raw invoice periods are clamped to `moveInDate`.

**SSOT:** `clampPaidPeriodToMoveIn`, `clampPaidInvoiceCoverage` in [`src/lib/billing/billingCoverageModel.ts`](../src/lib/billing/billingCoverageModel.ts); anniversary helpers in [`src/services/billing.ts`](../src/services/billing.ts).

**Inputs:** `moveInDate`, paid `rent_invoices`, `billingDay`.  
**Outputs:** `paidInvoiceCoverage`, `currentBillingPeriod`, `paidUntilDate`.

---

## BR-FIRST-MONTH — First month / move-in

**Rule:** The resident’s first billing period may be partial (move-in mid-cycle). Checkout booking payment may include pro-rated first invoice rent; ongoing anniversary generation follows scheduler rules in BILLING_ENGINE. Move-out settlement **does not re-prorate history** — it uses **rent paid ledger total** (BR-RENT-PAID) and **inclusive stay days** from check-in through vacating date.

**SSOT:** Checkout proration [`src/lib/billing/checkoutRentProration.ts`](../src/lib/billing/checkoutRentProration.ts); invoice generation [`src/services/billingScheduler.ts`](../src/services/billingScheduler.ts).

**Settlement boundary:** First-month quirks are reflected in **rent paid** and **paid invoice coverage**, not a separate “first month” line in V2.

---

## BR-MOVEIN-COVERAGE — Move-in checkout invoice coverage

**Rule:** When the first paid rent invoice’s anniversary window **ends on move-in day** (due date = move-in), `clampPaidPeriodToMoveIn` can leave **one day** of paid coverage while checkout collected **≥ one full month** of rent. Expand clamped coverage to the **move-in anniversary period** `[moveInDate, periodEnd]` so tail/notice SSOT matches checkout rent collected. Prevents double-charging the same stay days via **rent consumed** and **tail rent** (regression Case F / APG-2026-0082).

**Does not apply:** Partial first-month rent received &lt; monthly rent; multiple invoices; fixed-stay.

**SSOT:** `expandMoveInCheckoutPeriodCoverage` in [`billingCoverageModel.ts`](../src/lib/billing/billingCoverageModel.ts); `rentReceivedPaise` on `buildBillingCoverageModel` input (from `getBookingMoneyBalances` in loader).

**Regression:** Case F in [`billingCoverageRegression.test.ts`](../tests/unit/billingCoverageRegression.test.ts).

---

## BR-LAST-MONTH — Last month (final period)

**Rule:** For **approved** monthly move-out, if vacating falls in an **unpaid** anniversary period before that period’s end, the platform **suppresses** the pending anniversary rent invoice for that period and collects **tail rent** through checkout deposit deductions instead of a separate invoice.

**SSOT:** [`computeVacatingFinalPeriodRentDecision`](../src/lib/billing/vacatingFinalPeriodRent.ts) → BCM `tailRent`, `finalInvoiceSuppression`, `tailRentPaise`; wired into V2 as `checkoutTailRentPaise`.

**Preview vs live:** Settlement **previews** use `treatAsApprovedForTail: true` so projected tail matches post-approval behavior. Live invoice suppression requires approved vacating (see BR-TAIL-CHARGE).

---

## BR-TAIL-CHARGE — When tail rent is charged

**Rule:** Tail applies when:

1. Vacating is **approved** (or treated as approved for preview), and  
2. Final-period decision sets `shouldSuppressFinalInvoice`, and  
3. Tail day count &gt; 0 per final-period logic (including **Case B**: vacate one day after first unpaid day → **one tail day**).

**Formula (conceptual):** `tailRentPaise = tailDays × dailyRateFromMonthly(monthlyRent)`.

**SSOT:** [`vacatingFinalPeriodRent.ts`](../src/lib/billing/vacatingFinalPeriodRent.ts), BCM, V2 `depositBucket.tailRentPaise`.

---

## BR-TAIL-NONE — When tail rent is not charged

**Rule:** No tail when:

- Vacating **inside** a **paid** anniversary/calendar window — leftover prepaid days are **unused prepaid rent credit**, never `checkoutTailRentPaise` on the deposit bucket. 
- Vacating on **period end** with no unpaid tail window (Case A).  
- Vacating **not approved** and not in preview mode (no suppression).  
- Fixed-stay product (no anniversary tail path).

**Regression fixtures:** [`tests/unit/billingCoverageRegression.test.ts`](../tests/unit/billingCoverageRegression.test.ts) Cases A–C, **F** (move-in checkout / 0082).

---

## BR-RENT-PAID — Rent paid

**Rule:** **Rent paid** is the total rent **received** on the booking money ledger (checkout + monthly payments), before move-out allocation.

**SSOT:** [`getBookingMoneyBalances`](../src/services/bookingMoneyBalances.ts) → V2 input `rentPaidPaise`.

**Maps to explainability:** `RULE_RENT_PAID_TOTAL` in [`moveOutSettlementExplanation.ts`](../src/lib/vacating/moveOutSettlementExplanation.ts).

---

## BR-RENT-CONSUMED — Rent used (consumed)

**Rule:** **Rent consumed** for settlement display = inclusive calendar days from the **paid billing period start** (or check-in if later) through vacating date × period daily rate, capped at rent paid.

For a calendar-month resident leaving on the 25th with August prepaid: consumed = 1–25 August; unused = 26–month-end.

**SSOT:** [`computeCheckoutSettlementV2`](../src/lib/checkout/checkoutSettlementEngineV2.ts) rent bucket; stay window from [`loadVacatingSettlementWaterfallContext`](../src/lib/vacating/computeVacatingSettlementPreview.ts).

---

## BR-RENT-UNUSED — Unused rent

**Rule:** When paid coverage extends past vacating date, **unused prepaid rent** = BCM `prepaidAfterVacatingPaise` (calendar days after vacate through paid-through × period daily rate). That amount is **refundable unused prepaid rent**, not deposit tail rent.

Do **not** cap unused prepaid by `rentPaid − (fullStayDays × dailyRate)` when fullStayDays is from original check-in through vacate — that zeroes unused rent for long stays that already paid the current month.

When there is no prepaid-after-vacate coverage, unused rent = `max(0, rentPaid − stayConsumed)` for the rent-consumption window.

**SSOT:** V2 rent bucket `prepaidAfterVacatingPaise` from BCM; wiring in `loadVacatingSettlementWaterfallContext` uses the **paid billing period start** (not original check-in) as V2 `stayCheckInDate` for consumption display.

**Maps to:** `RULE_UNUSED_RENT`.

---

## BR-NOTICE-CHARGE — Notice charge

**Rule:** When notice policy applies (`noticeApplies !== false`), **full notice charge** = `missingNoticeDays × dailyRent`, where missing days come from notice engine vs required minimum (e.g. 5 days) given notice given date and vacating date, considering **clamped paid coverage**.

**SSOT:** [`computeNoticeDeductionBreakdown`](../src/lib/vacating/noticeDeductionEngine.ts) via BCM `noticeBreakdown`; V2 `notice.fullPaise`.

**Maps to:** `RULE_NOTICE_CHARGE`.

---

## BR-NOTICE-PREPAID — Prepaid after vacate (notice display)

**Rule:** If paid rent coverage extends **strictly past** vacating date, calendar/paise **prepaid after vacate** can reduce chargeable notice (displayed as notice covered by prepaid rent). This is computed in BCM / notice engine, not by re-reading invoices in UI.

**SSOT:** BCM `paidUntilDate`, `prepaidAfterVacatingDays/Paise`, notice display via [`noticeDisplayFromBillingCoverage`](../src/lib/vacating/loadVacatingBillingPresentation.ts).

---

## BR-NOTICE-ORDER — Settlement order for notice

**Rule (V2 order):**

1. Compute full notice charge.  
2. Apply to **unused rent** first (`notice.fromUnusedRentPaise = min(unusedRent, noticeFull)`).  
3. Remainder from **deposit** (`notice.fromDepositPaise`).  
4. Leftover unused rent after notice may credit refund.

**SSOT:** V2 steps 3–4 in [`checkoutSettlementEngineV2.ts`](../src/lib/checkout/checkoutSettlementEngineV2.ts) header comment.

**Maps to:** `RULE_NOTICE_FROM_UNUSED_FIRST`, `RULE_NOTICE_FROM_DEPOSIT`.

---

## BR-DEPOSIT-ESCROW — Deposit held

**Rule:** Deposit in move-out settlement is **escrow refundable balance** (`getDepositSummaryForBooking.refundableBalancePaise`), not resident credit balance. Credit balance is a separate product (BILLING_ENGINE locked decisions).

**SSOT:** [`getDepositSummaryForBooking`](../src/services/deposits.ts) → V2 `depositCollectedPaise`.

---

## BR-DEPOSIT-PARTIAL — Partial deposit / deposit due

**Rule:** **Deposit due** (partial collection, Operations deposit_due queue) is a **collections** concern. Move-out waterfall uses **held escrow** only. If deposit is incomplete, held balance reflects what was collected; settlement does not invent deposit that was never paid.

**SSOT:** Deposit due labels [`src/lib/depositCollectionLabels.ts`](../src/lib/depositCollectionLabels.ts); allocation at payment review [`applyAdminPaymentAllocation`](../src/services/bookingMoneyBalances.ts) — **outside** V2 waterfall.

**Scope boundary:** Move-out settlement does **not** replace deposit collection workflows.

---

## BR-REFUND — Refund

**Rule:** **Total refund** = refundable deposit after all deposit-bucket deductions **plus** unused rent remaining after notice application. Single payout to resident (UPI at checkout).

**Deposit refundable:** `depositHeld − noticeFromDeposit − tailRent − electricity − other`.

**SSOT:** V2 `depositBucket.refundablePaise`, `notice.unusedRentRemainingPaise`, `refund.totalPaise`.

**Maps to:** `RULE_DEPOSIT_REFUNDABLE`, `RULE_REFUND_TOTAL`.

---

## BR-FIXED-STAY — Fixed-stay / no notice

**Rule:** When `noticeApplies` is false (fixed-stay duration modes), notice charge and missing-notice days are zero; tail/monthly suppression follows product mode in BILLING_ENGINE.

**SSOT:** V2 `noticeApplies`; [`noticeDeductionPolicy`](../src/lib/checkout/noticeDeductionPolicy.ts).

---

## BR-MONTHLY-STAY — Monthly / open-ended stay

**Rule:** Anniversary rent billing, 5-day (or policy) notice, vacating final-period tail, **Workflow A** room electricity on monthly invoices. Move-out settlement uses V2 + BCM as documented above.

**SSOT:** [`BILLING_ENGINE.md`](./BILLING_ENGINE.md) · [`noticeDeductionPolicy`](../src/lib/checkout/noticeDeductionPolicy.ts).

**Contrast:** Fixed-stay uses **BR-FIXED-STAY** (no notice bucket; checkout-only electricity).

---

## BR-INVOICE-SUPPRESS — Final rent invoice suppression

**Rule:** When an **approved** move-out triggers final-period tail collection, the platform **does not generate** the pending anniversary rent invoice for that period; tail is collected in checkout deposit deductions instead.

**SSOT:** [`syncVacatingCheckoutRentBilling`](../src/lib/billing/vacatingCheckoutBilling.ts) · [`generateRentInvoicesForMonth`](../src/services/billingScheduler.ts) · BCM `finalInvoiceSuppression`.

**Preview:** Estimates use `treatAsApprovedForTail: true` so UI matches post-approval behavior without suppressing live invoices for pending requests.

---

## BR-ELECTRICITY — Electricity at settlement

**Rule:** For checkout settlement, electricity owed is computed from room ledger / checkout electricity model and deducted from **deposit** when amounts are locked (not from unused rent bucket). Monthly residents may also have separate electricity invoices during stay (Workflow A).

**SSOT:** [`electricitySettlement.ts`](../src/lib/checkout/electricitySettlement.ts) · [`checkoutSettlement.ts`](../src/services/checkoutSettlement.ts) → V2 `depositBucket.electricityPaise`.

**Estimate mode:** Electricity may show as pending until meter/finalize — not a numeric bug.

---

## BR-DAMAGE — Damage charges

**Rule:** Admin-entered damage (and related checkout damage lines) roll into V2 `depositBucket.otherPaise` (with cleaning/custom), reducing refundable deposit.

**SSOT:** [`computeCheckoutSettlementV2`](../src/lib/checkout/checkoutSettlementEngineV2.ts) · checkout settlement detail inputs.

---

## BR-OTHER — Other deposit deductions

**Rule:** Cleaning fee, custom charges, and non-notice checkout deductions share the **other** deposit bucket line in V2.

**SSOT:** V2 `depositBucket.otherPaise`.

---

## Settlement presentation bundle

All move-out review surfaces must load:

[`loadVacatingBillingPresentation`](../src/lib/vacating/loadVacatingBillingPresentation.ts) → BCM + notice display + V2 waterfall + estimated settlement + explanations.

Do not compute parallel totals in components.

---

---

## BR-FIRST-MONTH — Calendar first month proration (new residents)

**Rule:** New monthly/open-ended residents use `calendar_month_1st` billing policy. First month rent at checkout is prorated by **calendar days** in the check-in month (`floor(monthly × daysActive / daysInMonth)`), not `/30`.

**SSOT:** [`firstMonthRentForCalendarPolicy`](../src/services/billing.ts) · [`checkoutRentProration.ts`](../src/lib/billing/checkoutRentProration.ts).

**Examples:** Join 15 Aug → 17/31 days; next full rent due 1 Sep. Join 1 Aug → full August at checkout; next bill 1 Sep for September.

---

## BR-CALENDAR-CYCLE — 1st-of-month billing policy

**Rule:** `billing_cycle_policy = calendar_month_1st` with `billing_day = 1`. Full calendar month invoices cover `YYYY-MM-01` through month-end. Existing residents remain on `anniversary` until individual admin migration.

**Migration:** [`billingCycleMigration.ts`](../src/services/billingCycleMigration.ts) — preview transition gap, optional adhoc transition invoice, apply without changing check-in or paid historical invoices.

**SSOT:** [`billingPeriodForPolicy`](../src/services/billing.ts) · [`billingCoverageModel.ts`](../src/lib/billing/billingCoverageModel.ts).

---

## BR-MOVEOUT-NOTICE — Original notice vs date-change approval

**Rule:** 5-day notice compliance uses `notice_given_date` vs requested/approved final stay (`diffDays >= 5`). Date-change submission time does **not** reset the notice clock.

**Immutable history:** `original_notice_submitted_at` and `original_vacating_date` set on first notice submit; `notice_given_date` unchanged on date change.

**SSOT:** [`billing.ts`](../src/services/billing.ts) `isNoticeCompliant` · [`noticeDeductionEngine.ts`](../src/lib/vacating/noticeDeductionEngine.ts).

---

## BR-MOVEOUT-DATECHANGE — Pending vs approved final stay

**Rule:** Resident date changes create `vacating_date_change_requests` with `status = pending`. Approved final stay (`vacating_requests.vacating_date`) updates only on admin approval. Financial preview shown before approval via `preview_snapshot` + settlement V2.

**Earlier date:** Unused prepaid rent from day after new final stay (BCM/V2, calendar days in paid period).

**Later date:** Additional rent from waterfall consumed + tail delta; rent sync on apply.

**SSOT:** [`vacatingDateChange.ts`](../src/services/vacatingDateChange.ts) · [`moveOutStateModel.ts`](../src/lib/vacating/moveOutStateModel.ts).

---

## BR-ROOMTRANSFER-PENDING-VERIFICATION — Stuck cross-room transfers

**Rule (owner decision, 23 Dec 2026):** A cross-room transfer whose meter readings are not verified never expires on its own, paid or unpaid. Once the 72-hour window has passed and the scheduled date has arrived, it is flagged for staff, who verify the readings or cancel it. Submitted readings, photos and both rooms' records are kept.

**Rent:** While the accepted transfer stays open, rent keeps following the **scheduled** transfer date, however late staff verify. The verification time is stored separately (`room_transfer_meter_readings.created_at`).

**SSOT:** [`roomTransferIntervention.ts`](../src/lib/roomTransfer/roomTransferIntervention.ts) · [`roomTransferLifecycle.ts`](../src/services/roomTransferLifecycle.ts) · [`rentPricingSsot.ts`](../src/lib/billing/rentPricingSsot.ts).

---

## Change control

- New business behavior → new **BR-*** entry here, invariant in [BILLING_ENGINE_INVARIANTS.md](./BILLING_ENGINE_INVARIANTS.md), regression test, then code.  
- No per-resident SQL to “make pass” — fix SSOT module once per failure **signature**.
