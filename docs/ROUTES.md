# Routes

> All application routes as of **2026-12-25**. Canonical paths marked **bold**.  
> Source: `app/**/page.tsx`, `feature-inventory.md`, `src/lib/admin/navigation.ts`.

Cross-links: [[features]] · [[ARCHITECTURE]] · [[Operations]] · [[Billing]] · [[Vacating]]

---

## Public & customer

### Marketing

| Route | Purpose | Auth |
|-------|---------|------|
| `/` | Home from published Website Studio content | Public |
| `/explore`, `/facilities`, `/services`, `/about`, `/contact` | Visitor pages | Public. `/enquiry` redirects to `/contact`. |
| `/about`, `/guide`, `/enquiry` | Marketing | Public. `/enquiry` sends a WhatsApp visit request. Unpublished PG slugs 404. |
| `/login` | Customer login | Public |
| `/account/home`, `/account/bills`, `/account/wallet` | Resident chrome | Customer session + resident portal access |

### PG discovery

| Route | Purpose |
|-------|---------|
| `/pgs` | Browse all PGs |
| `/pgs/compare` | Compare properties |
| `/pgs/[pgSlug]` | PG detail |
| `/pgs/[pgSlug]/rooms/[roomId]` | Room / bed picker |

### Booking

| Route | Purpose |
|-------|---------|
| **`/booking/new`** | Cart & confirm |
| `/booking/[bookingCode]` | Booking detail |
| `/booking/[bookingCode]/pay` | Razorpay / UPI checkout |
| `/booking/[bookingCode]/payment-success` | Post-payment |
| `/booking/[bookingCode]/extend` | Redirect (retired) |
| `/booking/[bookingCode]/extend/[extensionId]/pay` | Legacy extension pay |
| `/reserve/new` | Bed reserve (page guard) |
| **`/pay/[linkId]`** | [[Payment Links]] public pay |

### Account hub

| Route | Purpose |
|-------|---------|
| **`/account/profile`** | Unified hub — profile, KYC, resident tabs |
| `/account/bookings` | All bookings |
| `/account/favorites` | Saved PGs |
| `/account/change-password`, `/account/set-password` | Password |
| `/account/payments/[paymentId]/receipt` | Receipt |

**Resident tab query:** `?section=resident&tab=home|wallet|payments|requests|room|vacating|notifications|concierge`

### Resident billing & [[Vacating]]

| Route | Purpose |
|-------|---------|
| `/account/resident/request-vacating/[bookingId]` | File move-out notice |
| `/account/resident/history/[bookingId]` | Payment history |
| `/account/resident/pay-rent/[invoiceId]` | Rent UPI proof |
| `/account/resident/pay-electricity/[invoiceId]` | Electricity UPI proof |
| `/account/resident/pay-ps4/[membershipId]` | PS4 payment |
| `/account/resident/ps4/new` | PS4 subscribe |

### Resident chrome (canonical)

| Route | Purpose |
|-------|---------|
| `/account/home` | Stay overview dashboard |
| `/account/bills` | Rent, electricity, invoices, and payment history (wraps `ResidentStaySection` payments) |
| `/account/wallet` | Deposit, dues, refund, and prepaid credit ledger |

Mobile bottom nav: Home, Explore, Bills, Wallet, Profile. Legacy deep links below still resolve.

### Redirect aliases

| Alias | → Canonical |
|-------|-------------|
| `/account/kyc` | `/account/profile?section=identity` |
| `/account/resident?sub=overview`, `?tab=home` | `/account/home` |
| `/account/resident?tab=wallet` | `/account/wallet` |
| `/account/payments` | `/account/resident` (payments sub; same engine as Bills) |
| `/enquiry` | `/contact` |

---

## Admin

Sidebar modules: `src/lib/admin/navigation.ts` → [[ARCHITECTURE#Admin modules]]

### Entry & overview

| Route | Purpose |
|-------|---------|
| `/admin` | → `/admin/overview` |
| **`/admin/overview`** | KPI control board, Action Center sync |
| `/admin/dashboard`, `/admin/actions`, `/admin/occupancy` | Legacy → overview |
| `/admin/overview/analytics` | → `/admin/analytics` |
| `/admin/overview/health` | → `/admin/system` |
| `/admin/overview/operations` | → `/admin/operations` |
| `/admin/overview/revenue` | → `/admin/revenue` |

### Revenue & [[Billing]]

| Route | Purpose |
|-------|---------|
| **`/admin/revenue`** | Month-scoped charts |
| **`/admin/revenue/billing`** | **Canonical billing hub** (rent, elec, approvals) |
| `/admin/revenue/pg/[pgId]` | PG financial index |
| `/admin/revenue/pg/[pgId]/resident/[residentId]` | Resident drill-down |
| `/admin/collections` | → billing |
| `/admin/rent` | → billing `?tab=rent` |
| `/admin/payments` | → billing `?tab=approvals` |
| **`/admin/invoices`** | Unified invoice registry |
| `/admin/invoices/[invoiceId]` | Detail + cancel/refund |
| `/admin/invoices/[invoiceId]/print` | Print view |

### [[Deposits]] & checkout

| Route | Purpose |
|-------|---------|
| **`/admin/deposits`** | Deposit invoice table |
| `/admin/deposits/add` | Record offline deposit |
| `/admin/deposits/advance` | Advance deposit |
| `/admin/deposits/collected` | Month report |
| **`/admin/deposits/[bookingId]`** | Ledger + advanced tools |
| **`/admin/checkout-settlements`** | [[Vacating]] refund queue |
| **`/admin/checkout-settlements/[id]`** | Settlement review |

### [[Residents]] & [[KYC]]

| Route | Purpose |
|-------|---------|
| **`/admin/residents`** | Tenant directory |
| **`/admin/residents/[customerId]`** | Financial command center |
| **`/admin/residents/kyc`** | KYC queue |
| `/admin/residents/kyc/[submissionId]` | Single review |
| `/admin/kyc/*` | → `/admin/residents/kyc/*` |
| `/admin/bookings` | All bookings |
| `/admin/bookings/new` | Assign tenant |
| `/admin/bookings/[bookingId]` | Booking ops |
| `/admin/extensions` | → bookings |

### [[Operations]] & [[Vacating]]

| Route | Purpose |
|-------|---------|
| **`/admin/operations`** | **Primary action queue** |
| `/admin/operations/pg/[pgId]` | PG ops drill-down |
| `/admin/operations/pg/[pgId]/resident/[residentId]` | Resident ops |
| **`/admin/vacating`** | Move-out pipeline |
| `/admin/vacating?legacy=1` | Legacy table view |
| `/admin/requests` | **Deprecated** |

### Inventory & [[Bed Assignment]]

| Route | Purpose |
|-------|---------|
| **`/admin/pgs`** | PG list |
| `/admin/pgs/new`, `/admin/pgs/[pgId]/edit` | CRUD |
| `/admin/pgs/[pgId]/listing` | Public listing editor |
| **`/admin/pgs/[pgId]/map`** | Bed map |
| `/admin/pgs/[pgId]/rooms` | Room inventory |
| `/admin/pgs/[pgId]/collections` | PG payment proofs |
| `/admin/electricity/new` | Create room bill |
| `/admin/electricity` | → billing `?tab=electricity` |
| `/admin/pricing` | Bed rate tiers |
| `/admin/rooms`, `/admin/beds`, `/admin/floors` | → pgs |

### System & panel

| Route | Purpose |
|-------|---------|
| `/admin/analytics` | Visitor analytics |
| `/admin/system` | Health, integrations |
| `/admin/system/financial-audit` | Reconciliation |
| `/admin/system/bed-audit` | Bed mismatch repair |
| `/admin/system/health-report` | Full audit |
| `/admin/system/pricing-health` | Pricing consistency |
| `/admin/system/recalculate-financial` | Recalc tool |
| **`/admin/panel`** | Links, coupons, permissions |
| `/admin/monitoring`, `/admin/deployments`, `/admin/emails` | Ops |
| `/admin/playstation` | PS4 admin |
| `/admin/notifications` | Admin inbox |
| `/admin/settings` | Config + repair |
| `/admin/settings/website` | Super Admin homepage and About headings |
| `/admin/guide` | In-app help |
| `/admin/health` | Health probe UI |

### Admin auth

| Route | Purpose |
|-------|---------|
| `/admin/login` | Admin login |
| `/admin/forgot-password`, `/admin/reset-password`, `/admin/change-password` | Password |

---

## API routes

### Auth

`/api/auth/customer/*`, `/api/auth/admin/*`, `/api/auth/logout`

### Payments & proofs

| Route | Purpose |
|-------|---------|
| `/api/webhooks/razorpay` | Payment webhooks |
| `/api/payments/razorpay/verify`, `status` | Client verify |
| `/api/rent-invoice/[id]/payment-proof` | Rent proof upload |
| `/api/payment-record/*` | QR / offline records |

### Admin API

`/api/admin/deposits/*`, `/api/admin/residents/search`, notifications, health, analytics

### Cron (Vercel)

| Route | Schedule | Purpose |
|-------|----------|---------|
| `/api/cron/generate-monthly-rent` | Daily | Rent invoices |
| `/api/cron/automation` | Daily | Action sync + WhatsApp |
| `/api/cron/release-holds` | Daily | Expire holds |
| `/api/cron/expire-bed-reserves` | Daily | Expire reserves |

Full cron list: `feature-inventory.md` §1.4.

---

## Where to act (quick map)

| Task | Route |
|------|-------|
| Daily queue | [[Operations]] `/admin/operations` |
| Approve move-out | [[Vacating]] `/admin/vacating` |
| Refund payout | `/admin/checkout-settlements/[id]` |
| Assign bed | `/admin/pgs/[pgId]/map` |
| Approve UPI proof | [[Billing]] `/admin/revenue/billing` |
| Resident money | [[Residents]] `/admin/residents/[id]` |

See [[DECISIONS#Operations as action hub]].

---

## Related

[[features]] · [[DATABASE]] · [[ARCHITECTURE]] · [[AI_CONTEXT]]

<!-- DOC_SYNC_TOUCH_2026-06-21 -->
> **2026-06-21 21:03:08 UTC** — Code changed in: Routes, Vacating, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-22 -->
> **2026-06-22 00:18:56 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-23 -->
> **2026-06-23 07:25:58 UTC** — Code changed in: Routes, Auth, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-24 -->
> **2026-06-24 07:05:49 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-25 -->
> **2026-06-25 12:10:42 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-26 -->
> **2026-06-26 07:02:31 UTC** — Code changed in: Routes, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-27 -->
> **2026-06-27 07:03:22 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-29 -->
> **2026-06-29 08:55:28 UTC** — Code changed in: Routes, Billing, Vacating, Action Center. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-06-30 -->
> **2026-06-30 06:36:43 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-01 -->
> **2026-07-01 06:24:39 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-02 -->
> **2026-07-02 07:48:57 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-03 -->
> **2026-07-03 07:18:22 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-04 -->
> **2026-07-04 07:42:32 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-05 -->
> **2026-07-05 10:29:21 UTC** — Code changed in: Routes, Database, Billing, Bookings, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-06 -->
> **2026-07-06 16:23:12 UTC** — Code changed in: Routes, Database, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-07 -->
> **2026-07-07 08:41:59 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-08 -->
> **2026-07-08 08:33:09 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-09 -->
> **2026-07-09 08:00:44 UTC** — Code changed in: Routes, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-10 -->
> **2026-07-10 09:34:34 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-11 -->
> **2026-07-11 04:31:31 UTC** — Code changed in: Routes, Auth. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-15 -->
> **2026-07-15 07:05:30 UTC** — Code changed in: Routes, Database. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-21 -->
> **2026-07-21 08:32:20 UTC** — Code changed in: Routes, Bed Assignment, Bookings, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-22 -->
> **2026-07-22 04:46:18 UTC** — Code changed in: Routes, Database, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-23 -->
> **2026-07-23 03:49:01 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-24 -->
> **2026-07-24 04:40:42 UTC** — Code changed in: Routes, Database, Vacating, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-25 -->
> **2026-07-25 08:03:40 UTC** — Code changed in: Routes, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-26 -->
> **2026-07-26 00:36:00 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-27 -->
> **2026-07-27 11:09:13 UTC** — Code changed in: Routes, Database, Billing, Bookings. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-28 -->
> **2026-07-28 05:16:13 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-29 -->
> **2026-07-29 04:28:02 UTC** — Code changed in: Routes, Bookings, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-30 -->
> **2026-07-30 09:04:12 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-07-31 -->
> **2026-07-31 02:33:53 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-01 -->
> **2026-08-01 10:14:30 UTC** — Code changed in: Routes, Billing, Residents, Bookings, Deposits. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-02 -->
> **2026-08-02 07:48:39 UTC** — Code changed in: Routes, Database, Billing, Bookings, Deposits, Electricity, Residents, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-03 -->
> **2026-08-03 05:47:05 UTC** — Code changed in: Routes, Database, Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-04 -->
> **2026-08-04 09:35:45 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-05 -->
> **2026-08-05 01:42:31 UTC** — Code changed in: Routes, Billing, Residents, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-06 -->
> **2026-08-06 03:31:23 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-13 -->
> **2026-08-13 05:02:27 UTC** — Code changed in: Routes, Database. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-14 -->
> **2026-08-14 18:24:18 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-15 -->
> **2026-08-15 00:36:01 UTC** — Code changed in: Routes, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-16 -->
> **2026-08-16 13:14:27 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-17 -->
> **2026-08-17 05:27:10 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-18 -->
> **2026-08-18 09:35:47 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-19 -->
> **2026-08-19 17:04:28 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-20 -->
> **2026-08-20 01:30:34 UTC** — Code changed in: Routes, Auth. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-22 -->
> **2026-08-22 11:06:44 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-23 -->
> **2026-08-23 10:43:24 UTC** — Code changed in: Routes, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-24 -->
> **2026-08-24 08:51:14 UTC** — Code changed in: Routes, Vacating. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-25 -->
> **2026-08-25 08:30:39 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-26 -->
> **2026-08-26 10:49:21 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-27 -->
> **2026-08-27 12:08:16 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-29 -->
> **2026-08-29 05:59:39 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-30 -->
> **2026-08-30 07:30:20 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-08-31 -->
> **2026-08-31 13:39:33 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-01 -->
> **2026-09-01 19:20:47 UTC** — Code changed in: Routes, Billing, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-02 -->
> **2026-09-02 20:43:14 UTC** — Code changed in: Routes, Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-03 -->
> **2026-09-03 06:54:37 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-04 -->
> **2026-09-04 07:23:51 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-06 -->
> **2026-09-06 07:03:54 UTC** — Code changed in: Routes, Billing, Vacating, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-07 -->
> **2026-09-07 06:42:01 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-08 -->
> **2026-09-08 11:17:18 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-09 -->
> **2026-09-09 04:36:48 UTC** — Code changed in: Routes, Residents. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-10 -->
> **2026-09-10 10:23:12 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-11 -->
> **2026-09-11 07:39:25 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-12 -->
> **2026-09-12 06:20:46 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-13 -->
> **2026-09-13 07:23:00 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-14 -->
> **2026-09-14 19:07:57 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-15 -->
> **2026-09-15 12:43:37 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-16 -->
> **2026-09-16 07:52:45 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-18 -->
> **2026-09-18 10:54:06 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-20 -->
> **2026-09-20 04:01:34 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-21 -->
> **2026-09-21 06:34:51 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-25 -->
> **2026-09-25 10:04:44 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-26 -->
> **2026-09-26 17:09:24 UTC** — Code changed in: Routes, Database, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-27 -->
> **2026-09-27 07:59:44 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-28 -->
> **2026-09-28 08:17:21 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-09-30 -->
> **2026-09-30 19:13:31 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-02 -->
> **2026-10-02 14:35:10 UTC** — Code changed in: Routes, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-03 -->
> **2026-10-03 06:20:05 UTC** — Code changed in: Routes, Database, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-04 -->
> **2026-10-04 17:14:52 UTC** — Code changed in: Routes, Billing, Electricity. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-05 -->
> **2026-10-05 06:29:44 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-06 -->
> **2026-10-06 12:41:19 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-07 -->
> **2026-10-07 09:32:37 UTC** — Code changed in: Routes, Database, Electricity, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-08 -->
> **2026-10-08 13:56:13 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-09 -->
> **2026-10-09 12:32:19 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-10-12 -->
> **2026-10-12 06:08:13 UTC** — Code changed in: Routes, Database, Billing. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-12-23 -->
> **2026-12-23 10:00:35 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-12-24 -->
> **2026-12-24 06:29:41 UTC** — Code changed in: Routes. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-12-25 -->
> **2026-12-25 06:00:20 UTC** — Code changed in: Routes, Auth, Database. Manual review recommended.

<!-- DOC_SYNC_TOUCH_2026-12-28 -->
> **2026-12-28 11:46:46 UTC** — Code changed in: Routes, Auth. Manual review recommended.
