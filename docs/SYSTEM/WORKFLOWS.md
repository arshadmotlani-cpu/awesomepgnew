# Workflows

> Step-by-step business flows. Cross-ref: [[features]] · [[DATABASE]] · [[ARCHITECTURE]] · [[DECISIONS]] · [[BUGS]] · [[CHANGELOG]]

---

## Resident Onboarding

```mermaid
flowchart LR
  A[Browse PG] --> B[Book bed]
  B --> C[Pay deposit + rent]
  C --> D[KYC upload]
  D --> E[Admin KYC approve]
  E --> F[Assign bed]
  F --> G[Active stay]
```

1. Customer selects PG/room/bed on `/pgs/[pgSlug]`.
2. Checkout at `/booking/new` — `pricingSnapshot` frozen on `bookings` row.
3. Payment via Razorpay or admin offline → `bookings.status = confirmed`.
4. Primary `bed_reservations` row created with `stay_range` `[check_in, end)`.
5. Resident uploads KYC at `/account/profile?section=identity`.
6. Admin approves at [[KYC]] `/admin/residents/kyc/[id]`.
7. Admin assigns bed if not already assigned — [[Bed Assignment]].
8. Monthly rent invoices generated from 1st of month — [[Billing]].

**Key services:** `bookingLifecycle.ts`, `tenantAssignment.ts`, `kyc.ts`

---

## KYC Approval

1. Submission created → `kyc_submissions.status = pending`.
2. Appears in [[Operations]] queue and `/admin/residents/kyc`.
3. Admin reviews documents → `approved` or `rejected`.
4. On approve: `customers.kyc_status = approved` → resident eligible for bed assignment.

**Rules:** Website signups need KYC before "Assign bed" CTA unlocks.

---

## Bed Assignment

1. **Entry points:** `/admin/pgs/[pgId]/map`, `/admin/residents/[id]`, `/admin/bookings/new`.
2. System checks `occupancySsot` — bed available for date range.
3. Create/update `bed_reservations` (`kind=primary`, `status=active`).
4. Revalidate occupancy views (`revalidateOccupancyViews`).
5. Bed map and residents list must agree — same SSOT query (`88a16e8`).

**Rules:** GiST EXCLUDE prevents double-booking. Future assignments only for `monthly` / `open_ended` duration modes in some views.

---

## Billing

### Rent (monthly)

1. Cron or manual generation → `ensureMonthlyRentInvoice` / `generateRentInvoicesForMonth`.
2. Pro-rate if partial month (check-in mid-month).
3. Due date = 5th of billing month (`billing.ts`).
4. Late fee: 1% of original rent per day from 6th.
5. Resident pays via UPI proof or [[Payment Links]].
6. Admin approves proof → `rent_invoices.status = paid`.

### Electricity

1. Admin uploads room meter reading → `electricity_bills`.
2. System splits among active monthly occupants in room.
3. `electricity_invoices` per booking; due 3 days after bill issued.
4. Resident pays + admin approves (same pattern as rent).

**SSOT:** `residentFinancialEngine.ts` — all outstanding figures.

---

## Deposit Collection

1. Required amount on `bookings.deposit_paise`.
2. Collected at checkout and/or offline via `/admin/deposits/add`.
3. Ledger entries in `deposit_ledger` (collected, deducted, refunded).
4. `getDepositSummaryForBooking` → refundable balance.
5. Partial collection tracked via `deposit_due_paise` / `deposit_collection_status`.
6. **Admin allocation** — Operations payment review: admin sets confirmed received + rent/deposit split (`applyAdminPaymentAllocation`); balances via `getBookingMoneyBalances()`.
7. **Checkout** — refund = collected deposit − notice − electricity − outstanding rent − damage; `deposit_due_paise` zeroed when checkout settlement opens.

---

## Vacating

```mermaid
flowchart TD
  A[Resident submits notice] --> B{Notice >= 14 days?}
  B -->|Yes| C[No penalty]
  B -->|No| D[missing-days rent deduction snapshotted]
  C --> E[syncVacatingCheckoutRentBilling]
  D --> E
  E --> F[Admin approves notice]
  F --> G[Shorten stay optional]
  G --> H[Create checkout_settlement]
  H --> I{Vacate date reached?}
  I -->|Yes| J[Resident submits meter + UPI]
  J --> K[Admin reviews settlement]
  K --> L[Refund paid → complete]
```

### Resident submit

1. `/account/resident/request-vacating/[bookingId]`.
2. `submitVacatingRequest` — snapshots deduction, creates `vacating_requests` (`pending`).
3. **`syncVacatingCheckoutRentBilling`** — pro-rates move-out month rent, cancels future months.

### Admin approve

1. `/admin/vacating` or [[Operations]] → Approve.
2. `approveVacatingRequest` — status `approved`.
3. May shorten `bed_reservations` to vacating date (future move-outs only).
4. **`createCheckoutSettlementFromVacating`** — settlement row created.

### Admin complete

1. `completeVacatingRequest` — deposit ledger entries, booking `completed`, customer `vacated`.
2. Cancel future rent/electricity invoices.

**Past vacate date (before complete):** Bed stays occupied and not bookable until checkout settlement finishes ([[DECISIONS#Checkout settlements as refund SSOT]]). UI shows “move-out overdue”; daily cron upserts high-priority `vacating_alert` action items (`vacatingPastDue.ts`).

### Cancel / reject / withdraw

- `restoreRentBillingAfterVacatingCancel` — uncancels vacating-cancelled invoices, recalculates amounts.

**See also:** [[Checkout Settlements]], [[DECISIONS#Vacating checkout rent sync]]

---

## Refund Processing

1. Gates: [[Vacating]] approved + vacate date passed (`depositRefundEligibility.ts`).
2. Resident submits deposit refund request (meter photo + UPI/QR).
3. Data flows into `checkout_settlements` (electricity calc, deductions).
4. Admin at `/admin/checkout-settlements/[id]`:
   - Review electricity (meter / average / manual)
   - Approve refund amount
   - Mark refund paid (UPI reference)
5. Ledger: `deposit_ledger` refunded entry; settlement → `refund_paid` / `completed`.

---

## Notifications

### Email

- Vacating status updates (`notifyVacatingUpdate`).
- Billing reminders via automation engine.

### Action Center

1. `syncActionItems()` derives tasks from live DB state.
2. Types: rent_due, electricity_due, kyc_pending, vacating, payment proof, etc.
3. Execute: WhatsApp URL, email, create payment link.
4. Surfaces on [[Operations]] overview and Action Drawer.

### Admin notifications

- Mirror of action items in `/admin/notifications`.

---

## Related

[[features]] · [[Vacating]] · [[Billing]] · [[KYC]] · [[Bed Assignment]] · [[DATABASE]]

<!-- DOC_SYNC_TOUCH_2026-06-21 -->
> **2026-06-21 18:33:10 UTC** — Code changed in: Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-22 -->
> **2026-06-22 00:25:15 UTC** — Code changed in: Routes, Auth, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-23 -->
> **2026-06-23 07:25:58 UTC** — Code changed in: Routes, Auth, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-24 -->
> **2026-06-24 07:11:28 UTC** — Code changed in: Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-25 -->
> **2026-06-25 13:43:37 UTC** — Code changed in: Routes, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-26 -->
> **2026-06-26 07:02:31 UTC** — Code changed in: Routes, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-27 -->
> **2026-06-27 08:37:59 UTC** — Code changed in: Vacating, Action Center, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-29 -->
> **2026-06-29 08:55:28 UTC** — Code changed in: Routes, Billing, Vacating, Action Center. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-30 -->
> **2026-06-30 06:36:43 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-01 -->
> **2026-07-01 06:24:39 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-02 -->
> **2026-07-02 08:18:26 UTC** — Code changed in: Routes, Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-03 -->
> **2026-07-03 08:28:00 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-04 -->
> **2026-07-04 07:48:05 UTC** — Code changed in: Database, Electricity, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-05 -->
> **2026-07-05 10:29:21 UTC** — Code changed in: Routes, Database, Billing, Bookings, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-06 -->
> **2026-07-06 16:23:12 UTC** — Code changed in: Routes, Database, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-07 -->
> **2026-07-07 06:19:57 UTC** — Code changed in: Database, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-08 -->
> **2026-07-08 08:33:09 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-09 -->
> **2026-07-09 08:00:44 UTC** — Code changed in: Routes, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-10 -->
> **2026-07-10 09:24:52 UTC** — Code changed in: Bed Assignment, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-11 -->
> **2026-07-11 06:40:31 UTC** — Code changed in: Bed Assignment. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-21 -->
> **2026-07-21 08:32:20 UTC** — Code changed in: Routes, Bed Assignment, Bookings, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-22 -->
> **2026-07-22 04:46:18 UTC** — Code changed in: Routes, Database, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-23 -->
> **2026-07-23 07:13:33 UTC** — Code changed in: Database, Vacating, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-24 -->
> **2026-07-24 04:40:42 UTC** — Code changed in: Routes, Database, Vacating, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-25 -->
> **2026-07-25 05:14:15 UTC** — Code changed in: Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-27 -->
> **2026-07-27 11:09:13 UTC** — Code changed in: Routes, Database, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-28 -->
> **2026-07-28 05:16:13 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-29 -->
> **2026-07-29 04:28:02 UTC** — Code changed in: Routes, Bookings, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-31 -->
> **2026-07-31 16:43:58 UTC** — Code changed in: Routes, Database, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-01 -->
> **2026-08-01 10:14:30 UTC** — Code changed in: Routes, Billing, Residents, Bookings, Deposits. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-02 -->
> **2026-08-02 07:48:39 UTC** — Code changed in: Routes, Database, Billing, Bookings, Deposits, Electricity, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-03 -->
> **2026-08-03 05:47:05 UTC** — Code changed in: Routes, Database, Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-04 -->
> **2026-08-04 16:59:10 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-05 -->
> **2026-08-05 01:42:31 UTC** — Code changed in: Routes, Billing, Residents, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-06 -->
> **2026-08-06 04:01:32 UTC** — Code changed in: Routes, Database, Bookings, Billing, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-13 -->
> **2026-08-13 06:34:09 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-14 -->
> **2026-08-14 23:54:15 UTC** — Code changed in: Database, Residents, Vacating, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-15 -->
> **2026-08-15 00:14:59 UTC** — Code changed in: Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-16 -->
> **2026-08-16 09:56:08 UTC** — Code changed in: Billing, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-17 -->
> **2026-08-17 06:18:02 UTC** — Code changed in: Routes, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-22 -->
> **2026-08-22 14:18:02 UTC** — Code changed in: Routes, Residents, Vacating, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-23 -->
> **2026-08-23 04:13:23 UTC** — Code changed in: Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-24 -->
> **2026-08-24 08:51:14 UTC** — Code changed in: Routes, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-26 -->
> **2026-08-26 10:49:21 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-27 -->
> **2026-08-27 11:57:18 UTC** — Code changed in: Billing, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-29 -->
> **2026-08-29 06:02:03 UTC** — Code changed in: Routes, Billing, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-31 -->
> **2026-08-31 14:03:49 UTC** — Code changed in: Routes, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-01 -->
> **2026-09-01 08:31:49 UTC** — Code changed in: Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-02 -->
> **2026-09-02 05:57:27 UTC** — Code changed in: Billing, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-03 -->
> **2026-09-03 05:08:08 UTC** — Code changed in: Billing, Bed Assignment. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-04 -->
> **2026-09-04 07:23:51 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-05 -->
> **2026-09-05 17:39:06 UTC** — Code changed in: Billing, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-06 -->
> **2026-09-06 07:03:54 UTC** — Code changed in: Routes, Billing, Vacating, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-07 -->
> **2026-09-07 06:11:48 UTC** — Code changed in: Database, Billing, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-08 -->
> **2026-09-08 18:58:11 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-09 -->
> **2026-09-09 04:36:48 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-10 -->
> **2026-09-10 05:43:05 UTC** — Code changed in: Residents, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-11 -->
> **2026-09-11 07:41:37 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-12 -->
> **2026-09-12 06:24:34 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-13 -->
> **2026-09-13 07:35:27 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-14 -->
> **2026-09-14 17:14:16 UTC** — Code changed in: Billing, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-15 -->
> **2026-09-15 09:18:42 UTC** — Code changed in: Billing, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-19 -->
> **2026-09-19 11:55:21 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-23 -->
> **2026-09-23 07:03:03 UTC** — Code changed in: Billing, Action Center. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-25 -->
> **2026-09-25 16:44:54 UTC** — Code changed in: Routes, Residents, Bed Assignment, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-26 -->
> **2026-09-26 17:09:24 UTC** — Code changed in: Routes, Database, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-27 -->
> **2026-09-27 05:55:10 UTC** — Code changed in: Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-30 -->
> **2026-09-30 06:42:46 UTC** — Code changed in: Residents, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-02 -->
> **2026-10-02 05:04:44 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-03 -->
> **2026-10-03 06:20:05 UTC** — Code changed in: Routes, Database, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-04 -->
> **2026-10-04 16:53:13 UTC** — Code changed in: Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-05 -->
> **2026-10-05 04:47:18 UTC** — Code changed in: Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-06 -->
> **2026-10-06 07:31:17 UTC** — Code changed in: Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-07 -->
> **2026-10-07 09:32:37 UTC** — Code changed in: Routes, Database, Electricity, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-12 -->
> **2026-10-12 06:08:13 UTC** — Code changed in: Routes, Database, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-12-23 -->
> **2026-12-23 13:15:49 UTC** — Code changed in: Routes, Database, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-12-24 -->
> **2026-12-24 07:35:59 UTC** — Code changed in: Routes, KYC. Manual review recommended.
