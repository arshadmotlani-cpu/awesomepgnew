# Features

> Complete feature inventory. Status as of **2026-06-21**.  
> Cross-ref: [[ROUTES]] · [[WORKFLOWS]] · [[DATABASE]] · [[ARCHITECTURE]] · [[DECISIONS]] · [[AI_CONTEXT]]

---

## Feature index

[[Residents]] · [[KYC]] · [[Bed Assignment]] · [[Billing]] · [[Deposits]] · [[Vacating]] · [[Checkout Settlements]] · [[Operations]] · [[Action Center]] · [[Payment Links]] · [[Bookings]] · [[Electricity]] · [[Invoices]] · [[Analytics]] · [[PS4 Membership]]

---

## Public & booking

### PG discovery & booking

| Field | Value |
|-------|-------|
| **Purpose** | Browse PGs, select bed, pay deposit + first rent |
| **User** | Prospective resident |
| **Entry** | `/pgs`, `/pgs/[pgSlug]` |
| **Routes** | `/booking/new`, `/booking/[bookingCode]/pay` |
| **Rules** | Pricing snapshotted on booking; half-open stay ranges |
| **Dependencies** | `bookings`, `bed_reservations`, Razorpay |
| **Status** | ✅ Production |

### Payment links (public)

| Field | Value |
|-------|-------|
| **Purpose** | Pay rent/deposit/electricity via shared UPI link |
| **User** | Resident |
| **Entry** | `/pay/[linkId]` |
| **Services** | `paymentLinks.ts` |
| **Status** | ✅ Production |

---

## Resident account

### Resident hub

| Field | Value |
|-------|-------|
| **Purpose** | Home, wallet, payments, requests, room, vacating |
| **User** | Confirmed monthly/open-ended resident |
| **Entry** | `/account/profile?section=resident` |
| **Tabs** | `home`, `wallet`, `payments`, `requests`, `room`, `vacating`, `notifications`, `concierge` |
| **SSOT** | `ResidentAreaSection.tsx`, `residentFinancialEngine.ts` |
| **Status** | ✅ Production |

### Request vacate

| Field | Value |
|-------|-------|
| **Purpose** | File move-out notice with date |
| **User** | Resident |
| **Entry** | `/account/resident/request-vacating/[bookingId]` |
| **Services** | `vacating.ts` → `submitVacatingRequest` |
| **Rules** | 14-day notice policy; triggers checkout-month rent sync |
| **Status** | ✅ Production |

### Deposit refund request

| Field | Value |
|-------|-------|
| **Purpose** | Upload meter photo + UPI for refund |
| **User** | Resident |
| **Entry** | Resident hub → Requests / Vacating tab |
| **Rules** | Locked until [[Vacating]] approved + vacate date reached |
| **Services** | `depositRefundEligibility.ts`, `residentRequests.ts` |
| **Status** | ✅ Production |

### Pay rent / electricity (UPI proof)

| Field | Value |
|-------|-------|
| **Purpose** | Submit UPI screenshot for admin approval |
| **Routes** | `/account/resident/pay-rent/[id]`, `pay-electricity/[id]` |
| **Status** | ✅ Production |

---

## Admin — people

### [[Residents]] directory

| Field | Value |
|-------|-------|
| **Purpose** | Verified tenants, financial command center per resident |
| **User** | Admin |
| **Entry** | `/admin/residents`, `/admin/residents/[customerId]` |
| **Features** | Express collection, invoice history, assign bed link, vacating status |
| **SSOT** | `residentAdmin.ts`, `residentFinancialEngine.ts` |
| **Status** | ✅ Production |

### [[KYC]] review

| Field | Value |
|-------|-------|
| **Purpose** | Approve/reject Aadhaar + selfie |
| **Entry** | `/admin/residents/kyc`, `/admin/residents/kyc/[submissionId]` |
| **Rules** | Required before bed assignment for website signups |
| **Status** | ✅ Production |

### Assign tenant / booking

| Field | Value |
|-------|-------|
| **Purpose** | Admin-created booking + bed assignment |
| **Entry** | `/admin/bookings/new`, `/admin/bookings/[bookingId]` |
| **Status** | ✅ Production |

---

## Admin — inventory

### [[Bed Assignment]] / bed map

| Field | Value |
|-------|-------|
| **Purpose** | Visual occupancy, assign/move/remove tenant |
| **Entry** | `/admin/pgs/[pgId]/map` |
| **SSOT** | `occupancySsot.ts`, `pgBedMap.ts` |
| **Rules** | GiST EXCLUDE prevents overlapping active reservations |
| **Status** | ✅ Production (SSOT aligned `88a16e8`) |

### PG / room / bed CRUD

| Field | Value |
|-------|-------|
| **Entry** | `/admin/pgs`, `/admin/pgs/[pgId]/rooms`, `/admin/pricing` |
| **Status** | ✅ Production |

---

## Admin — money

### [[Billing]] hub

| Field | Value |
|-------|-------|
| **Purpose** | Rent + electricity + payment proof approvals |
| **Entry** | `/admin/revenue/billing` (canonical) |
| **Tabs** | rent, electricity, approvals, etc. |
| **SSOT** | `rentInvoices.ts`, `electricityBilling.ts` |
| **Status** | ✅ Production |

### [[Invoices]] (unified)

| Field | Value |
|-------|-------|
| **Purpose** | All invoice types in one registry |
| **Entry** | `/admin/invoices`, `/admin/invoices/[invoiceId]` |
| **Services** | `unifiedInvoices.ts` |
| **Status** | ✅ Production |

### [[Deposits]]

| Field | Value |
|-------|-------|
| **Purpose** | Wallet, ledger, offline collection, refund |
| **Entry** | `/admin/deposits`, `/admin/deposits/[bookingId]` |
| **SSOT** | `deposits.ts`, `depositOperations.ts` |
| **Status** | ✅ Production |

### [[Electricity]]

| Field | Value |
|-------|-------|
| **Purpose** | Room meter bills, split among occupants |
| **Entry** | `/admin/electricity`, `/admin/electricity/new` |
| **Services** | `meterElectricity.ts`, `electricityBilling.ts` |
| **Status** | ✅ Production |

### Revenue dashboard

| Field | Value |
|-------|-------|
| **Entry** | `/admin/revenue` |
| **Status** | ✅ Production |

---

## Admin — move-out

### [[Vacating]] pipeline

| Field | Value |
|-------|-------|
| **Purpose** | Move-out notice → approve → checkout |
| **Entry** | `/admin/vacating` |
| **Services** | `vacating.ts`, `moveOutPipeline.ts`, `vacatingCheckoutBilling.ts` |
| **Rules** | Checkout-month rent pro-rated on submit/approve |
| **Status** | ✅ Production |

### [[Checkout Settlements]]

| Field | Value |
|-------|-------|
| **Purpose** | Electricity + deductions + deposit refund payout |
| **Entry** | `/admin/checkout-settlements`, `/admin/checkout-settlements/[id]` |
| **Services** | `checkoutSettlement.ts` |
| **Status machine** | `awaiting_resident_details` → … → `refund_paid` / `completed` |
| **Status** | ✅ Production |

---

## Admin — operations

### [[Operations]] center

| Field | Value |
|-------|-------|
| **Purpose** | Single priority queue: rent overdue, KYC, beds, move-outs, refunds |
| **Entry** | `/admin/operations` |
| **Services** | `residentOperationsDashboard.ts` |
| **Status** | ✅ Production |

### [[Action Center]]

| Field | Value |
|-------|-------|
| **Purpose** | Synced task items + WhatsApp/email/payment link execution |
| **Entry** | Overview sync, `/admin/operations`, Action Drawer |
| **Services** | `actionItems.ts`, `actionExecution.ts` |
| **Status** | ✅ Production |

### [[Payment Links]] (admin)

| Field | Value |
|-------|-------|
| **Entry** | `/admin/panel?tab=links` |
| **Status** | ✅ Production |

---

## Add-ons & system

### PS4 membership

| Field | Value |
|-------|-------|
| **Entry** | `/admin/playstation`, resident `/account/resident/ps4/new` |
| **Status** | ✅ Production |

### Analytics

| Field | Value |
|-------|-------|
| **Entry** | `/admin/analytics` |
| **Status** | ✅ Production |

### System health / admin panel

| Field | Value |
|-------|-------|
| **Entry** | `/admin/system`, `/admin/panel` |
| **Status** | ✅ Production |

### Automation cron

| Field | Value |
|-------|-------|
| **Entry** | `app/api/cron/automation/route.ts` |
| **Services** | `automationEngine.ts` |
| **Status** | ✅ Production |

---

## Related

[[WORKFLOWS]] · [[ROUTES]] · [[CURRENT_STATE]] · [[AI_CONTEXT]]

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
> **2026-08-14 18:39:51 UTC** — Code changed in: Routes, Action Center. Manual review recommended.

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
