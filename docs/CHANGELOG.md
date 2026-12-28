# Changelog

> Append-only task history for the second brain. Never overwrite entries.  
> Cross-links: [[CURRENT_STATE]] · [[BUGS]] · [[DECISIONS]] · [[HANDOVER]]

---

## 2026-12-28 (FYTECH PG integration: tenant scope + platform bridge)

### Workflow
- Migration `0162_pg_organization_id` on `pgs`; tenant helpers (`organizationScope`), public listing filter by org, FYTECH bridge `/admin/fytech-bridge` with HMAC token. Staging docs for `APG_PLATFORM_ORGANIZATION_ID` and shared `FYTECH_PG_BRIDGE_SECRET`.

---

## 2026-12-28 (Awesome PG: business-management admin foundation on staging)

### Workflow
- Staging **Pg Product Admin** shell: full module navigation (overview, PGs, residents, bookings, billing, finance, website, settings). Business `/admin/*` routes unblocked except production-repair denylist.
- Restyled staging views for Overview, PG management, Residents, Bookings, and Billing entry; property **public listing** controls on listing setup. `/admin` → `/admin/overview`; `/admin/setup` → `/admin/pgs/new`.

---

## 2026-12-25 (Awesome PG: staging foundation corrections)

### Workflow
- **Empty product:** New-product staging uses empty website snapshot fallbacks (no default facilities/services when `website_offerings` is empty); setup progress counts offerings from the database.
- **Website Studio:** Full Studio for Owner/Super Admin on staging new-product host (not slim editor only).
- **Property listings:** `public_listing_status` draft / published / unpublished; new owner properties start as draft; Explore and public list show published + active only. Migration `0161_pg_public_listing_status`.

---

## 2026-12-25 (Awesome PG: Batch 1 — customer experience + owner workspace)

### Workflow
- **Customer (staging host):** Phone-first pages for Home, Explore, Facilities, Services, About, and Contact with empty states, search UI, and owner-configured offerings/contact only.
- **Owner workspace:** Setup wizard (branding, create property, facilities/services), setup progress on Home, Site hub with preview links. Still no legacy APG OS on staging.

---

## 2026-12-25 (Awesome PG: staging product reset — new foundation)

### Workflow
- **staging.awesomepg.in** serves a new phone-first customer shell and owner workspace (not APG OS). Legacy admin and customer operational routes on that host redirect to `/admin` or `/`.
- Staging seed is **empty product** only (`seed-pg-staging-empty.ts`); `pg:staging:wipe` clears legacy synthetic business rows on the isolated staging database. Owner-only demo sign-in until data assembly is authorized.
- Production `main` / `www.awesomepg.in` unchanged.

---

## 2026-12-25 (Awesome PG: Website Studio Batch 2 and admin staging demo)

### Workflow
- Admin sign-in on https://staging.awesomepg.in prioritizes **Choose a staging role** (no password on the default screen); staff credentials remain via manual link. Preview URLs without the staging host show a hint to use staging.awesomepg.in.
- Website Studio adds **overview** (publish status per page), **page settings** (title, sort order, hide from public), **create CMS pages** at `/content/[slug]`, live **draft canvas** (`WebsitePageRenderer`), logo/fonts branding, navigation enable toggles, and editable announcements.
- Public routes call `notFound()` when a page is marked hidden (`nav_visible`). Migration `0160_website_pages_sort_order` adds list ordering. Staging only; production `main` unchanged.

---

## 2026-12-25 (Awesome PG: staging one-click demo sign-in)

### Workflow
- **Login** and **Admin sign-in** on https://staging.awesomepg.in show **Staging demo access** for Owner / Super Admin, PG Manager, Receptionist / Staff, Resident A, and Resident B.
- Demo sign-in creates normal authenticated sessions and keeps role permissions and PG scope. Refused on production and on non-staging deploys.
- Staging seed passwords are optional; omit `STAGING_*_PASSWORD` to rely on demo sign-in only.

---

## 2026-12-25 (Awesome PG: universal customer website and Website Studio)

### Workflow
- Visitors and residents share one customer website. Visitor navigation is Home, Explore, Facilities, Services, About, Contact, and Login.
- Residents with portal access get Home, Explore, Bills, Wallet, and Profile. Wallet still shows deposit, dues, refund, and prepaid credit only.
- Super Admin edits the site in Website Studio (`/admin/website`) with draft, preview, and publish. Drafts do not change the public site.
- Property name, WhatsApp, map, photos, and amenities stay on each PG listing. Unpublished PGs still 404.
- Additive migration `0159_website_studio` only. Staging first. Production `main` is unchanged.
- Facilities and services grids show enabled Website Studio offerings. Visitor header grows when navigation wraps on small screens.

---

## 2026-12-24 (Awesome PG: public listing publish and contact)

### Workflow
- Unpublished listings (`is_active = false`) no longer open by slug, room URL, or availability API.
- Saving a listing busts the public browse cache so published edits appear without waiting for the 10-minute TTL.
- Public property pages show the owner-managed description, phone, WhatsApp, map link, and enquiry CTA.
- Super Admin can edit homepage and About headings in Settings → Website. Current copy remains the default.
- `/enquiry` collects visit details and opens WhatsApp. No enquiry table was added.
- Staging only. Production `main` is unchanged.

---

## 2026-12-24 (Awesome PG: permanent staging)

### Workflow
- Awesome PG now has a permanent staging path: local work, Git `staging`, https://staging.awesomepg.in, owner inspection, then production `main` only after explicit approval.
- Staging builds fail closed if the PG database is missing or matches production.
- The staging safety gate treats Neon pooler and direct hosts as the same database endpoint.
- Staging deploys use `PG_STAGING_DATABASE_URL` and refuse the production Neon `preview/staging` branch, which contains a copy of production resident rows.
- An admin without `electricity:write` who opens an electricity page now gets a not-found response instead of a server error.
- PG Managers and Staff now see only their assigned properties on Overview, PG listings, Deposits and Invoices. Direct links to another PG's revenue, operations or collections page return not-found.
- Overview estimated revenue no longer collapses to ₹0 because the bed-price lookup passed a JavaScript array where Postgres expected `uuid[]`.
- The invoice financial timeline and daily collection totals now stay inside the signed-in admin's assigned PGs.
- An admin without the matching page permission now gets not-found on Residents, Beds, Pricing, Refunds and related PG setup pages instead of a permission error or a server error.
- Pricing Command Center now lists only the signed-in admin's assigned PGs. A direct link to another PG's pricing returns not-found.
- Collections now loads with an ISO calendar date, so the page no longer crashes with a date-format error.
- Billing Center, the KYC review queue, the KYC archive and Operations KYC items stay inside the signed-in admin's assigned PGs. Staff without KYC rights get not-found. The default Operations queue uses the same KYC scope.
- Payment-review reconciliation no longer writes a missing `payment_links.updated_at` column.
- Billing Center totals, billed-resident counts, proof-approval counts and health overdue counts now stay inside the signed-in admin's assigned PGs.
- Local and staging evidence checks now expect synthetic files. Packaged production screenshots stay unavailable off production.
- Opening another property's PG setup pages now returns not-found instead of a server error.
- Operations rent-due items now stay inside the signed-in admin's assigned PGs. A proof already waiting on another property no longer leaves that property's rent invoice visible as rent due.
- Staging seed now leaves Staging Resident B KYC pending, matching the pending KYC submission.

### Database
- Fresh staging databases can migrate because `0115_payment_approval_allocations`, `0139_admin_resident_impersonations`, `0140_brain_repair_engine` and `0141_electricity_late_fee_waived` are registered in the PG journal.
- Staging seed data is synthetic. Production resident records are not copied.

### Security
- Non-production hosts serve only synthetic `qa-evidence-staging/` files, not packaged production screenshots.

---

## 2026-12-24 (Awesome PG: KYC document request hardening)

### Security
- A KYC document URL with a non-UUID submission id returned HTTP 500 because Postgres rejected the id after the lookup started.
- The document route now checks the kind and UUID first, then requires a signed-in resident or admin, and only then reads the submission. Missing and unauthorized submissions both return 404, so a caller cannot tell whether an id exists. Database errors are not returned to the client.

### Database
- No schema change.

---

## 2026-12-24 (Awesome PG: private resident document access)

### Security
- A signed-in admin could download any resident's KYC selfie or identity document, including a manager from another PG. The document route now requires `kyc:write` and the submission's property.
- Preserved screenshots stay outside `public/`. Signed-in staff open them only through `/api/admin/evidence/...`, which checks the session and the property recorded on the file. Files with no property are Super Admin only.
- Residents still open only their own KYC files and payment proofs.

### Database
- No schema change. No production storage migration.

---

## 2026-12-24 (Awesome PG: coupon and referral payout access confirmed)

### Security
- Creating, pausing or deleting a coupon, and approving, rejecting or marking a referral payout paid, stay Super Admin only.
- An accountant can still open Revenue and the referral withdrawal list to view and reconcile. The payout buttons are hidden for every role except Super Admin.
- No Salon Software files changed.

---

## 2026-12-24 (Awesome PG: screenshot release checked for preserved files)

### Security
- The public-folder check now also confirms the 45 moved files are still in `qa-evidence/`, that no page or route reads them, and that admin pages still require a signed-in session.
- The separate release branch `security/remove-public-resident-screenshots` contains only this screenshot change, based on `origin/main`.

---

## 2026-12-23 (Awesome PG: admins are limited to their own PGs)

### Security
- An admin with rights for one PG could act on another PG by sending its ids: payment-proof approval and correction, move-out settlements, deposits, invoices, charges, payment links, electricity, PlayStation, extensions, leaving-date changes and resident archiving. The PG is now read from the record itself, never from the browser.
- Actions that run across every PG (rent generation and cancellation, billing retries, paid-month duplicate repair, health repairs) now need access to every PG.
- Payment-record review needs payment rights; changing a PG's payment QR needs `pgs:write`.
- KYC documents and decisions need `kyc:write` and, for a placed resident, that PG.
- Invoice pages, invoice PDFs and settlement statements are limited to the PG. The checkout investigation and stay-date reports are Super Admin only.
- A resident could quote a room change against another resident's booking.
- The Vercel deploy webhook accepted any call when no secret was set, and could not verify Vercel's signature when one was. It now needs `VERCEL_WEBHOOK_SECRET`.

### Behaviour changes
- **Set `VERCEL_WEBHOOK_SECRET` before deploying**, or the deploy watchdog will stop running from Vercel.
- An accountant or PG manager scoped to some PGs can no longer start an all-PG run.
- Non-Super admins cannot archive a resident who has never had a booking.

### Tests
`tests/integration/adminPgIsolation.test.ts` (`ADMIN_AUTH_DB_TEST=1`, local database).

---

## 2026-12-23 (Awesome PG: production screenshots removed from the public folder)

### Security
- Screenshots of production admin pages (resident names, emails, phone numbers) and JSON investigation snapshots were committed under `public/`, which the website serves to anyone. Moved, not deleted, to `qa-evidence/`; scripts and e2e tests now write there.
- The screenshots stay reachable on the live site until this is deployed, and all of these files remain in git history.

---

## 2026-12-23 (Awesome PG: resident account takeover and payment-proof script injection)

### Security
- Knowing a resident's email was enough to set or reset their password and sign in as them. Reading or finishing a pending signup needed only the email too. Both now require proof that this browser verified a code sent to that email (`src/lib/auth/emailProof.ts`).
- Knowing a resident's phone number was enough to archive their account. Only an abandoned duplicate (no password and no bookings) can now be archived, and only after a verified code.
- A payment proof could be HTML or SVG that ran in an admin's browser. Proofs are served only as images (PDF as a download), with `nosniff` and a sandbox policy.
- Signing out now drops the email proof.

### Database
- No schema change.

---

## 2026-12-23 (Awesome PG: signing in no longer authorizes admin money and repair actions)

### Security
- Any admin login, including `viewer`, could approve and pay referral withdrawals, create or delete coupons, run repairs, cleanups and recalculations, and (with PG access) change rents. `accountant` could run the full financial clean start.
- Repair tools, recalculation and the financial clean start: Super Admin only, matching Developer Mode.
- Rent pricing adjustments need `pgs:write`, matching the pricing pages.
- Action Center payment links need `payments:write`; reminders need `collections:remind`.

### Changed (fail-closed default, owner to confirm)
- Coupons and referral withdrawals had no defined right. They are now Super Admin only.

### Database
- No schema change.

---

## 2026-12-23 (Tests: outdated expectations brought to current behaviour)

- Seven test files still expected behaviour that earlier commits changed on purpose (staff required at checkout, general-expense listing, payment panel wording, product form parsing, Vendors nav entry, `page:staff`) or passed non-uuid ids to uuid columns. No application code changed.
- The salon test fixture could give two customers the same phone number when created in the same millisecond, which failed tests at random. Numbers are now unique per run.
- Six tests stay failing until the owner decides what receptionist, biller and manager roles may do, and whether customer phone numbers are redacted.

---

## 2026-12-23 (FYHAIR: money actions, salary and attendance permissions)

### Security
- Wallet top-up, package sale, membership sale and bridal profile creation needed only a signed-in account. Each now needs an explicit right on the server (`src/hair/lib/auth/customerActionPermissions.ts`), is limited to the caller's salon and writes `wf_audit_log`. Screens offer only what the server allows.
- Unchecking every right for a person gave them the default admin preset (including checkout). They now get nothing.
- Salary figures were sent to non-owners in attendance and performance data. Removed.
- Team attendance actions accepted any employee id. They are now limited to the caller's salon.

### Changed (owner decisions)
- Salary is Owner-only. Staff no longer see their own. Commission figures are treated as pay.
- Managers can view and mark team attendance (once per day, not their own) and see history. Correcting, backdating and approving are Owner-only.

### Database
- No schema change.

---

## 2026-12-23 (Platform: invitations never replace a password)

### Security
- Accepting an invitation for an email that already has an account reset that account's password, so anyone holding the link could take it over. It also reactivated a suspended account. Now the holder must be signed in as that account or enter its current password, and the password is never changed. Attempts are rate-limited.
- A password-less account that belongs to another organization can no longer be claimed through a second organization's invitation.
- Accepting no longer replaces an existing salon login password.

### Changed
- A person with a salon employee record in one organization cannot accept an invitation to a second. Before, acceptance moved their record out of the first salon. Multi-salon employees need a design decision.
- Fixed: a successful acceptance showed the error "NEXT_REDIRECT" instead of opening the sign-in page.

### Test
- `tests/integration/invitationAccountSecurity.test.ts` (`INVITE_DB_TEST=1` with local test databases).

---

## 2026-12-23 (PG: a stuck room transfer is flagged, never expired)

### Changed
- A cross-room transfer without verified meter readings no longer expires. After 72 hours, once the scheduled date has arrived, it is flagged in the admin action queue and on `/admin/room-transfers` for staff to verify or cancel.
- Fixed: after 72 hours an unpaid, still-open transfer stopped supplying the new room's rent. Rent now keeps following the scheduled date until the transfer completes or is cancelled (BR-ROOMTRANSFER-PENDING-VERIFICATION).
- Staff cancellation now requires `bookings:write`, both properties in scope and a reason (before: any signed-in admin). Readings and photos are kept.
- Residents moving between rooms no longer see a 72-hour countdown.

### Database
- No schema change.

### Test
- `tests/integration/roomTransferSafety.test.ts` (set `ROOM_TRANSFER_DB_TEST=1` with a local test `DATABASE_URL`).

---

## 2026-12-23 (PG: room transfers need a staff-verified closing reading)

### Changed
- A cross-room bed change now completes only after staff record and verify the old-room closing reading on or after the scheduled date (`/admin/room-transfers`). The new-room opening reading is recorded at the same time.
- A resident's reading and photo are kept for staff to check; they no longer move the resident or create a billing meter log. Corrections add a new record.
- A request with a resident reading waiting on staff is not expired by the payment window.
- Meter photos for transfers must be stored images (private blob or image data URL).

### Database
- `0157_room_transfer_meter_readings.sql` adds one table. No existing table changes. The production build runs migrations automatically.

### Open
- Occupancy and rent still follow the scheduled date when staff verify later; the actual reading date is recorded in the audit log.

## 2026-12-23 (FYHAIR: permissions and salary are Owner-only)

### Fixed
- Every Workforce Manager session was treated as `super_admin`: `staff.edit` implied `permissions.manage`, and the Hair session bridge promotes anyone holding it. Managers could therefore do anything the Owner could.
- Permission granting and salary viewing/management are now stripped from every non-owner role, including custom overrides and stored templates (`src/workforce/permissions/ownerOnly.ts`).
- Non-owners can no longer change access roles or rights, edit the Owner's profile, or set another person's password or login email. They can create and invite Staff only, and cannot invite an email that already has an account.
- Pay data is no longer sent to non-owners (staff profile props, revenue dashboard staff pay, commission and incentive forms, staff QR route).

### Behaviour change for Managers
- Rights they held only through the super_admin promotion are gone (settings and service pricing, team attendance and corrections, imports). The Owner can re-grant settings and service editing under Additional Rights (Configuration). Team attendance, corrections and imports have no toggle there. Salary toggles shown there have no effect for non-owners.

### Open
- Accepting a platform invitation replaces the password of an existing account. Closed for Manager invites; still present for Owner invites.

## 2026-12-23 (room-change pay-all deposit invoice)

### Fixed
- "Pay all" for a room change recorded the deposit in the ledger but left the deposit invoice open, so the same deposit could be paid and recorded a second time. The deposit invoice is now marked paid. Ledger entries are unchanged.

### Tests
- `tests/unit/payAllDepositChildInvoice.test.ts`; behaviour also checked once against a disposable local database.

### Open
- Existing records are not changed. APG-2026-0108 has two deposit collections and needs a bank check before any correction.
- Individual payment links stay "active" after a pay-all settles the same charges.
- A resident who pays a component and then the pay-all is still not credited automatically for rent or fee lines.

---

## 2026-12-23 (upload inputs, room-change meter step, outdated tests)

### Fixed
- Same-day cross-room bed change never showed the old-room meter step (`requiresTransferMeterEvidence` was always false since the meter-evidence change), so the transfer could not complete.
- Removed `capture="environment"` from the room-change meter photo and FYHAIR expense attachment, so gallery and file pickers work again.
- FYHAIR vendor QR input now uses the shared `ImageFileInput`; the chosen file is held until submit.

### Tests
- Updated outdated source assertions to follow deliberate refactors (payment approval, transaction-ref reuse, badge SSOT, fixed-stay transfer, portal tab layout, employee form).

### Open
- Future-dated cross-room changes have no step to submit the meter reading later.
- Manager and Staff role templates receive more access than their tests allow; awaiting owner decision.

---

## 2026-12-23 (duplicate dynamic route folders)

### Fixed
- `next dev` / `next start` returned 500 on every route: FYHAIR `staff/[id]/performance` and `staff/[employeeId]` used two slug names for the same URL position. The performance page now lives under `staff/[employeeId]/performance`; public URLs are unchanged.

### Added
- Regression test: `tests/unit/dynamicRouteSlugConsistency.test.ts`

---

## 2026-12-23 (product status roadmap pages)

### Added
- Public `/software` page: what is Live, Partial, In progress and Planned for residents, owners and PG teams
- Super Admin page `/admin/development-status` ("Product status" in the sidebar), with the next step for each module
- `src/lib/pgProductStatus.ts` — single list behind both pages; statuses are maintained by hand
- "Software" link in the customer site header (hidden on narrow screens)
- Regression test: `tests/unit/adminSidebarRoleVisibility.test.ts`

### Notes
- The sidebar link is shown to Super Admin only, matching the page guard
- No schema, billing or resident-data changes

---

## 2026-09-04 (same-room Change Bed dues on Bills Due)

### Fixed
- Resident Payments → Bills Due omitted `financial_invoices` room-change charges (only rent/electricity/deposit ledger)
- Same-day Change Bed submit always skipped the payment step even when `totalDuePaise > 0`
- Unused prepaid rent credit no longer extinguishes the canonical ₹90 room-change fee

### Added
- `listResidentFinancialInvoiceDueRows` — projects room-change / custom financial invoices into Bills Due (excludes pay-all)
- Regression tests: `tests/unit/sameRoomChangeBedDues.test.ts`

---

## 2026-06-25 (database environment SSOT)

### Added
- `src/lib/db/loadEnv.ts` — single loader for `.env` + `.env.local` (used by migrate, seed, drizzle-kit, CLI)
- `formatDatabaseConfigReport()` — actionable diagnostics when database URL is missing
- `src/lib/db/migrationSafety.ts` — connection banner + localhost guard on production/Vercel builds
- `npm run env:pull` — `vercel env pull .env.local --environment=preview` (Neon `DATABASE_URL`)
- `npm run env:check` — validate local database configuration

### Fixed
- `npm run db:migrate` failed locally because scripts only loaded `.env` (not `.env.local`) and Vercel Development env lacks `DATABASE_URL`
- Empty `DATABASE_URL=""` placeholders from `vercel env pull` overwrote shell env and blocked resolution
- Preview pull injected `VERCEL=1` locally and falsely triggered production migration guards
- Resolver priority aligned: `DATABASE_URL` → `POSTGRES_URL` → `POSTGRES_PRISMA_URL`

### Docs
- [[START_HERE#Local development setup]] · [[DATABASE#Environment & migrations]]

---

## 2026-06-24 (URL consistency SSOT)

### Added
- `src/lib/url.ts` — `getAppUrl()`, `appAbsoluteUrl()`, `clientAppBaseUrl()` (production → `https://www.awesomepg.in`, preview → Vercel URL, dev → localhost)

### Fixed
- Invoice share, payment link, WhatsApp, KYC, referral, and password-reset links no longer fall back to `localhost:3000` or unset `NEXT_PUBLIC_APP_URL` on Vercel production

---

## 2026-06-24 (invoice + booking financial consistency)

### Added
- **Booking payment summary on rent invoices** — full checkout allocation (rent, deposit transfer, deposit collected, prior balance) + current deposit held from SSOT
- `bookingPaymentFinancialProjection.ts` — shared financial story for invoice, verification, and surfaces
- `invoiceFinancialSurfaceVerification.ts` — multi-surface deposit/allocation consistency checks for APG-0035/0036
- Invoice detail cross-links: booking, resident, deposit, payment
- `invoiceDueDate.ts` + `repairRentInvoiceDueDatesBeforeIssue()` — due date never before issue date

### Fixed
- Fixed-stay rent invoices created with `dueDate < issuedAt` when payment landed after check-in

---

## 2026-06-24 (bulk PG pricing management)

### Added
- **PG Pricing tab** — `/admin/pgs/[pgId]/pricing` bulk rent/deposit % updates with preview + `UPDATE` confirmation
- `bulkPgPricing.ts` — preview/apply, `pg_price_revisions` audit history, financial fingerprint safety check
- `pgInventoryPricing.writeBedPriceVersion()` — time-versioned `bed_prices` writes without touching bookings
- `pgPricingSafetyAudit.ts` — SHA256 fingerprints for bookings, invoices, deposit ledger, checkout settlements
- Migration `0069_pg_price_revisions.sql`
- Unit tests `bulkPgPricing.test.ts`; script `verify-pg-pricing-safety.ts`

### Fixed
- **Pricing propagation** — `updateRoomBedPricing` no longer retroactively mutates active tenant bookings/invoices by default (`propagatePricingChangeForBeds` opt-in only via `affectExistingTenants: true`)
- **Pricing Center** — copy updated: future bookings only; removed resident deposit auto-notify on room rate change

---

## 2026-06-23 (fixed-stay expiry + refund unlock)

### Fixed
- **FIXED-STAY-EXPIRE-01** — Confirmed fixed-stay/daily/weekly bookings stayed `confirmed` past checkout; no cron completed them at 11 AM IST [[BUGS#FIXED-STAY-EXPIRE-01]]

### Added
- `fixedStayAutoExpiry.ts` — IST checkout boundary, batch expiry, checkout settlement + bed release
- Hourly cron `/api/cron/expire-fixed-stays` + `scripts/expire-fixed-stays-now.ts`
- `depositRefundUnlock.ts` — unified locked/unlocked/submitted/approved/paid/rejected states
- Action item types `fixed_stay_checkout_due`, `refund_request_submitted`; overview top-5 oldest pending
- `pgs.average_electricity_bill_paise` for checkout average fallback
- Unit tests: `fixedStayAutoExpiry`, `depositRefundUnlock`, `actionItemPersistence`

---

## 2026-06-23 (financial audit)

### Added
- **Financial audit engine** — 8-check customer scan (`financialIntegrityAudit.ts`), CLI scripts `audit-financials.ts` / `repair-financials.ts`
- **Daily reconciliation cron** — `/api/cron/financial-reconciliation` at 06:30 UTC; `audit_log` + action items for manual review
- **Admin health** — smoke check for last reconciliation run + issue counts
- **Resident outstanding** — "All paid up" when zero; live query via `getLiveOutstandingBalance()`
- `AUDIT_REPORT.md`, unit tests for audit/repair/reconciliation

---

## 2026-06-23 (continued)

### Fixed
- **BOOK-TOTAL-01** — Booking checkout showed rent as “Total to pay today” without deposit: `breakdownBookingPayment` derived rent from `totalPaise − deposit` instead of `subtotalPaise`; UI now uses `computeNewBookingCheckoutTotals` SSOT [[BUGS#BOOK-TOTAL-01]]
- **BOOK-HYBRID-01** — Fixed-stay hybrid pricing (week + remainder days) hidden in booking UI; rent line items now shown on plan/dates/review and pay screens [[BUGS#BOOK-HYBRID-01]]
- **BOOK-OUTST-01** — Prior stay outstanding balance (deposit due, unpaid invoices) now included in new booking checkout total and collected on payment [[BUGS#BOOK-OUTST-01]]

### Added
- `src/lib/billing/bookingCheckoutTotals.ts` — rent + deposit − credit + prior outstanding SSOT
- `src/services/bookingPriorOutstanding.ts`, `BookingPriceBreakdown` component
- `tests/unit/bookingCheckoutTotals.test.ts` (3/7/10/14-day pricing + outstanding cases)

---

## 2026-06-23

### Fixed
- **BOOK-DATE-01** — Mobile bed booking: Edit on `StayDateRangePicker` appeared dead because calendar portal rendered behind `MobileBottomSheet` (z-index 99999). Shared `LAYER_Z` constants nest picker at 100000+ [[BUGS#BOOK-DATE-01]]

### Changed
- `BedBookingPanel` — 3-step wizard (plan → dates → review); `CustomerBedDetailSheet` green “Available now” + single **Reserve this bed** CTA
- `StayDateRangePicker` — separate 44×44px Edit touch target; nested modal uses `LAYER_Z`

### Added
- `tests/unit/layerZIndex.test.ts`, `tests/integration/criticalJourneys.test.ts`, Playwright smoke (`npm run test:e2e`)
- Admin health page `/admin/health` + `GET /api/admin/smoke-checks`
- CI workflow `.github/workflows/ci.yml`, root `DEPLOYMENT_CHECKLIST.md`

---

## 2026-06-22 (continued)

### Added
- Professional Tax Invoice redesign: `InvoiceDocument`, `invoiceDocumentModel`, resident `/account/resident/invoices/[id]`
- Invoice numbering `INV-{YEAR}-{PG}-{SEQ}` via `invoiceNumbering.ts` for new financial inserts
- WhatsApp send abstraction `sendInvoiceOnWhatsApp.ts` with resident invoice page link
- Unit tests: `invoiceNumbering`, `invoiceDocumentModel`, `invoiceRoutes`; extended `invoiceVoid.test.ts`

### Changed
- Admin invoice detail: Cancel + WhatsApp only; express void moved to Advanced collapsible
- Admin invoice list: entire row clickable
- Invoice links in ResidentEntityPanel, ResidentFinancialSummaryCard, InvoiceListModule

---

## 2026-06-22

### Fixed
- **BROWSE-OVERLAP-01** — Browse PG cards stacked/overlapped on mobile: removed parallax/float transforms from listing grid [[BUGS#BROWSE-OVERLAP-01]]
- **VAC-PASTDUE-01** — Past-due vacating notices now show overdue bed labels + daily admin action items via cron [[BUGS#VAC-PASTDUE-01]]
- **VAC-CRASH-02** — Move-outs advanced tools: serialize `Map`/`Date` props before client boundary [[BUGS#VAC-CRASH-02]]
- **VAC-DATE-01** — Vacating date pickers: `tryDiffDays` guards + default to today / `expected_checkout_date` [[BUGS#VAC-DATE-01]]
- **EXP-INV-01** — Express walk-in invoice mirror for rent + deposit-only sales via `finalizeExpressWalkInFinancialInvoice` [[BUGS#EXP-INV-01]]
- **SEARCH-01** — Admin resident substring search (2-char / 2-digit phone) [[BUGS#SEARCH-01]]

### Changed
- Vacating forms default checkout/vacate date to today or booking `expected_checkout_date` when set
- Express walk-in check-in defaults to today; fixed-stay checkout auto-fills +30 nights

### Added
- Unit tests: `moveOutPipeline.test.ts`, `adminResidentSearch.test.ts`, `expressWalkInInvoice.test.ts`, `pgBrowseLayout.test.ts`, `vacatingPastDue.test.ts`

---

## 2026-06-21

### Added
- Autonomous second brain documentation system in `/docs` ([[README]], [[START_HERE]], [[AI_CONTEXT]], [[HANDOVER]], etc.)
- Obsidian domain hub pages: [[Residents]], [[Billing]], [[Vacating]], [[Deposits]], [[KYC]], [[Rooms]], [[Beds]], [[Notifications]], [[Operations]], and linked hubs
- Pre-commit doc sync (`.githooks/pre-commit`, `scripts/sync-docs-pre-commit.ts`) + `npm run docs:links` link verifier
- `vacatingCheckoutBilling.ts` — auto pro-rate checkout-month rent on vacating submit/approve ([[DECISIONS#Vacating checkout rent sync]])
- Electricity checkout placeholder in `residentFinancialEngine` for open vacating requests
- `ScrollToHash` component for Operations lifecycle timeline
- Vacating-specific error boundary (`app/(admin)/admin/vacating/error.tsx`)
- Move-out pipeline: full date formatting, approval preview dialog, urgency colors, stage timestamps
- Deposit revenue + PG collection breakdown on Revenue page

### Changed
- [[Operations]] move-out queue: `customerId` from vacating records; primary href → checkout settlement when approved
- [[Vacating]] resident timeline: cap stage before vacate date (meter/refund locked)
- Bed assignment SSOT aligned between map and admin UI (`occupancySsot.ts`)
- Admin error boundary message: generic "This page could not load"
- Split vacate request from deposit refund flow (resident gating)

### Fixed
- **`d4c01c6`** — `/admin/vacating` crash (Date serialization to client components) [[BUGS#VAC-CRASH-01]]
- **`d4c01c6`** — Operations lifecycle timeline links + resident map
- **`369bddb`** — Checkout-month rent not generated on vacating notice [[BUGS#VAC-RENT-01]]
- **`88a16e8`** — Bed map vs "Assign bed" state mismatch [[BUGS#BED-SSOT-01]]
- **`fbad857`** — Vacating pipeline UX (dates, preview, sorting)
- **`90928ea`** — Deposit collection sorting + rent billing visibility
- **`783d25e`** — Deposit payment links forbidden for admins
- **`49cf712`** — Duplicate deposit ledger + reconcile tool
- **`e4a7c67`** — Deposit collection status audit
- **`a9ae005`** — Revenue page SQL crash
- **`14a94bd`** — Express walk-in partial success
- **`200824e`** — Admin finance reliability

### Removed
- (none this date)

---

## 2026-06-20

### Added
- Express Sale structured admin booking console
- Date-locked deposit refund eligibility (`depositRefundEligibility.ts`)
- Ledger-driven financials restoration

### Changed
- Resident cancel booking → Request Vacate flow
- Admin panel sync for vacate/refund lifecycle

### Fixed
- Express Booking search + fixed-stay rent calculation
- Deposit visibility / heuristic deduction display
- Bed-centric PG booking modal focus

---

## 2026-06-17 and earlier

See [[AWESOME_PG_MASTER_DOCUMENTATION_V2#Appendix A — Post-v1 commit changelog]] for Action Center, payment links, express collection, fixed-stay picker, security hardening (commits through `b8a1fe2`).

See [[AWESOME_PG_MASTER_DOCUMENTATION]] for Phase 1–5.5 baseline (schema, billing engine, vacating workflow introduction).

---

## Commit index (recent)

| Commit | Summary |
|--------|---------|
| `d4c01c6` | Vacating page crash + ops links |
| `369bddb` | Checkout-month rent on vacating |
| `88a16e8` | Bed assignment SSOT |
| `fbad857` | Vacating pipeline UX |
| `90928ea` | Deposit collection + rent visibility |
| `783d25e` | Deposit payment link admin access |
| `49cf712` | Deposit ledger reconcile |
| `5ef3bc2` | Split vacate vs deposit refund |
| `f69e672` | Request Vacate flow |

---

## 2026-06-23 (post-deploy ops)

### Added
- `scripts/post-deploy-ops.ts` — trigger expire-fixed-stays + financial-reconciliation crons; optional `--with-db`
- `DEPLOYMENT_CHECKLIST.md` — production DB ops (Neon env pull caveat, backfill expire, audit/repair)

---

## 2026-06-23 (Vercel deploy fix)

### Fixed
- **DEPLOY-BLOCK-01** — Production deploys failed silently after `d0a0e13`: hourly cron `0 * * * *` is not allowed on Vercel Hobby (daily only). Removed from `vercel.json`; fixed-stay expiry now runs inside daily `/api/cron/automation` (06:00 UTC). Manual `/api/cron/expire-fixed-stays` retained for backfill.

---

## Related

[[CURRENT_STATE]] · [[BUGS]] · [[DECISIONS]] · [[AI_CONTEXT]]

<!-- DOC_SYNC_PENDING_START -->
### Pending pre-commit sync · 2026-12-28 13:24:26 UTC

**Areas touched:** [[ROUTES]], [[DATABASE]]

**Docs flagged for review:**
- `CHANGELOG.md` — review for accuracy
- `DATABASE.md` — review for accuracy
- `ROUTES.md` — review for accuracy
- `SYSTEM/CURRENT_STATE.md` — review for accuracy

**Staged code files (4):**
- `app/(admin)/admin/fytech-bridge/route.ts`
- `src/db/migrations/0162_pg_organization_id.sql`
- `src/db/migrations/meta/_journal.json`
- `src/db/schema/pgs.ts`

**Changed:**
- _(auto)_ Pre-commit doc sync — expand FEATURES/WORKFLOWS/DATABASE sections if behavior changed

**Fixed:**
- _(none — fill in if this commit fixes a bug)_

**Added:**
- _(none — fill in if this commit adds a feature)_

**Removed:**
- _(none)_
<!-- DOC_SYNC_PENDING_END -->
