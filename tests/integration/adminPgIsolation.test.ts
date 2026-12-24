/**
 * An admin of one PG must not read or change another PG's records, whatever ids the
 * browser sends. Calls the real Awesome PG server actions and route handlers with a
 * real session. Writes fixtures, so it only runs against a local database:
 * ADMIN_AUTH_DB_TEST=1 DATABASE_URL=postgresql://…@localhost/… npx tsx --test <file>
 */
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { before, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';

const url = process.env.DATABASE_URL ?? '';
const enabled =
  process.env.ADMIN_AUTH_DB_TEST === '1' && /@(localhost|127\.0\.0\.1)[:/]/.test(url);

const DENIED = /Access denied/;
const ALL_PGS = /across all PGs/;

describe('admin PG isolation (database)', { skip: !enabled }, () => {
  let db: typeof import('@/src/db/client').db;
  let s: typeof import('@/src/db/schema');
  let load: Awaited<ReturnType<typeof loadModules>>;

  let token: string | null = null;
  const sessions: Record<string, string> = {};
  /** Everything below belongs to PG B. The `…A` admins only have PG A. */
  const b = {} as {
    pgId: string;
    roomId: string;
    bookingId: string;
    customerId: string;
    electricityInvoiceId: string;
    financialInvoiceId: string;
    paymentRecordId: string;
    settlementId: string;
    membershipId: string;
    kycId: string;
    vacatingRequestId: string;
  };
  let pgAId = '';

  async function loadModules() {
    return {
      payments: await import('@/app/(admin)/admin/payments/actions'),
      pgElectricity: await import('@/app/(admin)/admin/pgs/electricity-actions'),
      settlements: await import('@/app/(admin)/admin/checkout-settlements/actions'),
      rent: await import('@/app/(admin)/admin/rent/actions'),
      billing: await import('@/app/(admin)/admin/billing/actions'),
      advance: await import('@/app/(admin)/admin/deposits/advance/actions'),
      quick: await import('@/app/(admin)/admin/quick-actions/actions'),
      charges: await import('@/app/(admin)/admin/residents/[customerId]/chargeGeneratorActions'),
      custom: await import('@/app/(admin)/admin/residents/[customerId]/customChargeActions'),
      invoices: await import('@/app/(admin)/admin/residents/[customerId]/invoiceActions'),
      resident: await import('@/app/(admin)/admin/residents/[customerId]/actions'),
      paymentLink: await import('@/app/(admin)/admin/residents/paymentActions'),
      playstation: await import('@/app/(admin)/admin/playstation/actions'),
      bills: await import('@/app/(admin)/admin/billing/electricity/generate/actions'),
      newBill: await import('@/app/(admin)/admin/electricity/new/actions'),
      ledger: await import('@/app/(admin)/admin/electricity/ledger/actions'),
      duplicates: await import('@/app/(admin)/admin/electricity/duplicates/actions'),
      health: await import('@/app/(admin)/admin/system/health-report/actions'),
      kyc: await import('@/app/(admin)/admin/residents/kyc/actions'),
      paymentRecordRoute: await import('@/app/api/payment-record/[id]/route'),
      categoriesRoute: await import('@/app/api/pg/[id]/payment-categories/route'),
      kycDocRoute: await import('@/app/api/kyc/documents/[submissionId]/[kind]/route'),
      pdfRoute: await import('@/app/api/invoices/[ref]/pdf/route'),
      vacatingPdfRoute: await import('@/app/api/vacating/[requestId]/settlement-statement/pdf/route'),
      investigationRoute: await import('@/app/api/admin/checkout-investigation/route'),
      stayDateRoute: await import('@/app/api/admin/booking-stay-date-integrity/route'),
      webhook: await import('@/app/api/webhooks/vercel/route'),
    };
  }

  before(async () => {
    // Stand in for the request the framework would provide.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- ESM namespaces cannot be stubbed
    const nextHeaders = require('next/headers');
    nextHeaders.cookies = async () => ({
      get: (name: string) =>
        name === 'apg_admin_session' && token ? { name, value: token } : undefined,
      set: () => {},
      delete: () => {},
    });
    nextHeaders.headers = async () => new Headers({ host: 'localhost' });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('next/cache').revalidatePath = () => {};

    ({ db } = await import('@/src/db/client'));
    s = await import('@/src/db/schema');
    const { sha256 } = await import('@/src/lib/auth/crypto');
    load = await loadModules();

    const tag = randomUUID().slice(0, 8);
    const [roomType] = await db
      .insert(s.roomTypes)
      .values({ name: `Iso type ${tag}`, defaultCapacity: 1 })
      .returning();

    async function property(letter: string) {
      const [pg] = await db
        .insert(s.pgs)
        .values({
          name: `Iso ${letter} ${tag}`,
          slug: `iso-${letter}-${tag}`,
          addressLine1: '1 Test Road',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pincode: '380001',
          genderPolicy: 'coed',
        })
        .returning();
      const [floor] = await db.insert(s.floors).values({ pgId: pg.id, floorNumber: 1 }).returning();
      const [room] = await db
        .insert(s.rooms)
        .values({ floorId: floor.id, roomTypeId: roomType.id, roomNumber: `${letter}-${tag}` })
        .returning();
      const [bed] = await db.insert(s.beds).values({ roomId: room.id, bedCode: 'A' }).returning();
      return { pgId: pg.id, roomId: room.id, bedId: bed.id };
    }

    pgAId = (await property('a')).pgId;
    const other = await property('b');
    b.pgId = other.pgId;
    b.roomId = other.roomId;

    const [customer] = await db
      .insert(s.customers)
      .values({
        fullName: `Resident ${tag}`,
        email: `iso-${tag}@example.test`,
        phone: `8${String(Date.now()).slice(-9)}`,
        gender: 'female',
      })
      .returning();
    b.customerId = customer.id;
    const [booking] = await db
      .insert(s.bookings)
      .values({
        bookingCode: `ISO-${tag}`,
        customerId: customer.id,
        durationMode: 'monthly',
        status: 'confirmed',
      })
      .returning();
    b.bookingId = booking.id;
    await db.insert(s.bedReservations).values({
      bookingId: booking.id,
      bedId: other.bedId,
      stayRange: '[2026-01-01,)',
      kind: 'primary',
      status: 'active',
    });

    const [bill] = await db
      .insert(s.electricityBills)
      .values({
        pgId: b.pgId,
        roomId: b.roomId,
        billingMonth: '2026-11-01',
        previousReadingUnits: '100',
        currentReadingUnits: '110',
        unitsConsumed: '10',
        ratePerUnitPaise: 1000,
        totalPaise: 10_000,
        monthlyOccupantCount: 1,
        perResidentPaise: 10_000,
      })
      .returning();
    const [electricityInvoice] = await db
      .insert(s.electricityInvoices)
      .values({
        invoiceNumber: `EL-${tag}`,
        electricityBillId: bill.id,
        roomId: b.roomId,
        bedId: other.bedId,
        bookingId: booking.id,
        customerId: customer.id,
        billingMonth: '2026-11-01',
        dueDate: '2026-12-01',
        amountPaise: 10_000,
        paymentProofTransactionRef: `TXN-${tag}`,
      })
      .returning();
    b.electricityInvoiceId = electricityInvoice.id;

    const [financialInvoice] = await db
      .insert(s.financialInvoices)
      .values({
        invoiceNumber: `INV-${tag}`,
        invoiceType: 'rent',
        amountPaise: 10_000,
        customerId: customer.id,
        bookingId: booking.id,
        pgId: b.pgId,
      })
      .returning();
    b.financialInvoiceId = financialInvoice.id;

    const [category] = await db
      .insert(s.pgPaymentCategories)
      .values({ pgId: b.pgId, name: 'Rent', qrCodeImageUrl: 'https://example.test/qr.png' })
      .returning();
    const [record] = await db
      .insert(s.pgPaymentRecords)
      .values({
        pgId: b.pgId,
        categoryId: category.id,
        customerId: customer.id,
        bookingId: booking.id,
        amountPaise: 10_000,
      })
      .returning();
    b.paymentRecordId = record.id;

    const [vacating] = await db
      .insert(s.vacatingRequests)
      .values({
        bookingId: booking.id,
        customerId: customer.id,
        noticeGivenDate: '2026-12-01',
        vacatingDate: '2026-12-31',
        noticeCompliant: true,
        monthlyRentPaiseSnapshot: 700_000,
      })
      .returning();
    b.vacatingRequestId = vacating.id;
    const [settlement] = await db
      .insert(s.checkoutSettlements)
      .values({ vacatingRequestId: vacating.id, bookingId: booking.id, customerId: customer.id })
      .returning();
    b.settlementId = settlement.id;

    const [membership] = await db
      .insert(s.playstationMemberships)
      .values({ pgId: b.pgId, customerId: customer.id, plan: 'weekly', amountPaise: 10_000 })
      .returning();
    b.membershipId = membership.id;

    const submissionId = randomUUID();
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const dir = path.join(process.cwd(), 'data', 'kyc', customer.id, submissionId);
    await mkdir(dir, { recursive: true });
    for (const kind of ['aadhaar_front', 'aadhaar_back', 'selfie']) {
      await writeFile(path.join(dir, `${kind}.png`), png);
    }
    const rel = (kind: string) => path.posix.join(customer.id, submissionId, `${kind}.png`);
    const [kyc] = await db
      .insert(s.kycSubmissions)
      .values({
        id: submissionId,
        customerId: customer.id,
        bookingId: booking.id,
        aadhaarFrontPath: rel('aadhaar_front'),
        aadhaarFrontMime: 'image/png',
        aadhaarBackPath: rel('aadhaar_back'),
        aadhaarBackMime: 'image/png',
        selfiePath: rel('selfie'),
        selfieMime: 'image/png',
      })
      .returning();
    b.kycId = kyc.id;

    const admins = [
      ['accountantA', 'accountant', [pgAId]],
      ['managerA', 'pg_manager', [pgAId]],
      ['receptionistA', 'receptionist', [pgAId]],
      ['managerB', 'pg_manager', [b.pgId]],
      ['accountantB', 'accountant', [b.pgId]],
      ['superAdmin', 'super_admin', []],
    ] as const;
    for (const [name, role, pgScope] of admins) {
      const [admin] = await db
        .insert(s.adminUsers)
        .values({
          fullName: name,
          email: `${name}-${tag}@example.test`,
          passwordHash: 'unused',
          role,
          pgScope: [...pgScope],
        })
        .returning();
      sessions[name] = randomUUID();
      await db.insert(s.authSessions).values({
        kind: 'admin',
        subjectId: admin.id,
        tokenHash: sha256(sessions[name]),
        expiresAt: new Date(Date.now() + 7 * 86_400_000),
      });
    }
  });

  const as = (name: string) => {
    token = sessions[name] ?? null;
  };

  /** The call must be refused for the PG, whether it returns a message or throws. */
  async function refused(label: string, run: () => Promise<unknown>, pattern = DENIED) {
    let outcome: string;
    try {
      outcome = JSON.stringify(await run()) ?? 'undefined';
    } catch (err) {
      outcome = err instanceof Error ? err.message : String(err);
    }
    assert.match(outcome, pattern, label);
  }

  const form = (fields: Record<string, string>) => {
    const fd = new FormData();
    for (const [key, value] of Object.entries(fields)) fd.set(key, value);
    return fd;
  };
  const idle = { status: 'idle' } as const;
  const ctx = <T extends object>(params: T) => ({ params: Promise.resolve(params) });

  const rows = async () => ({
    record: (
      await db.select().from(s.pgPaymentRecords).where(eq(s.pgPaymentRecords.id, b.paymentRecordId))
    )[0],
    electricity: (
      await db
        .select()
        .from(s.electricityInvoices)
        .where(eq(s.electricityInvoices.id, b.electricityInvoiceId))
    )[0],
    settlement: (
      await db
        .select()
        .from(s.checkoutSettlements)
        .where(eq(s.checkoutSettlements.id, b.settlementId))
    )[0],
    membership: (
      await db
        .select()
        .from(s.playstationMemberships)
        .where(eq(s.playstationMemberships.id, b.membershipId))
    )[0],
    kyc: (await db.select().from(s.kycSubmissions).where(eq(s.kycSubmissions.id, b.kycId)))[0],
    customer: (await db.select().from(s.customers).where(eq(s.customers.id, b.customerId)))[0],
    categories: await db
      .select()
      .from(s.pgPaymentCategories)
      .where(eq(s.pgPaymentCategories.pgId, b.pgId)),
    ledger: await db
      .select()
      .from(s.depositLedger)
      .where(eq(s.depositLedger.bookingId, b.bookingId)),
    financial: await db
      .select()
      .from(s.financialInvoices)
      .where(eq(s.financialInvoices.customerId, b.customerId)),
  });

  test('payment approval and correction ignore a browser-supplied pgId', async () => {
    const before = await rows();
    as('accountantA');
    const allocation = {
      confirmedReceivedPaise: 10_000,
      rentAllocatedPaise: 10_000,
      depositAllocatedPaise: 0,
      electricityAllocatedPaise: 0,
      otherAllocatedPaise: 0,
      walletCreditPaise: 0,
    } as never;
    for (const [kind, id] of [
      ['qr', b.paymentRecordId],
      ['electricity', b.electricityInvoiceId],
    ] as const) {
      // pgAId is the admin's own PG; the record belongs to PG B.
      await refused(`allocation ${kind}`, () =>
        load.payments.approvePaymentProofWithAllocationAction(kind, id, pgAId, allocation),
      );
    }
    await refused('correction', () =>
      load.payments.savePendingPaymentProofCorrectionAction(b.paymentRecordId, pgAId, allocation),
    );
    await refused('electricity approve', () =>
      load.payments.approveElectricityProofAction(b.electricityInvoiceId, pgAId),
    );
    await refused('electricity approve from PG page', () =>
      load.pgElectricity.approveElectricityProofAction(b.electricityInvoiceId, pgAId),
    );
    await refused('balances', () =>
      load.payments.getBookingMoneyBalancesForReviewAction(b.bookingId),
    );
    assert.deepEqual(await rows(), before);
  });

  test('move-out settlements are limited to the admin’s PGs', async () => {
    const before = await rows();
    as('accountantA');
    const fd = () => form({ settlementId: b.settlementId, confirmText: 'DELETE', refundReference: 'x' });
    const actions = load.settlements;
    for (const [label, run] of [
      ['probe', () => actions.probeCheckoutSettlementCompleteAction(b.settlementId)],
      ['approve', () => actions.approveCheckoutSettlementAction(idle, fd())],
      ['reject', () => actions.rejectCheckoutSettlementSubmissionAction(idle, fd())],
      ['mark paid', () => actions.markCheckoutRefundPaidAction(idle, fd())],
      ['complete', () => actions.completeCheckoutSettlementAction(idle, fd())],
      ['defer', () => actions.deferCheckoutRefundPayoutAction(idle, fd())],
      ['fields', () => actions.updateCheckoutSettlementFieldsAction(idle, fd())],
      ['electricity', () => actions.updateCheckoutElectricityAction(idle, fd())],
      ['delete', () => actions.deleteCheckoutSettlementAction(idle, fd())],
      ['rebuild', () => actions.rebuildCheckoutSettlementAction(idle, fd())],
      ['archive', () => actions.archiveCheckoutSettlementAction(idle, fd())],
    ] as Array<[string, () => Promise<unknown>]>) {
      await refused(label, run);
    }
    assert.deepEqual(await rows(), before);
  });

  test('deposits, invoices, charges and payment links need the resident’s PG', async () => {
    const before = await rows();
    as('accountantA');
    const target = { customerId: b.customerId, bookingId: b.bookingId };
    for (const [label, run] of [
      ['advance', () => load.advance.recordAdvanceDepositAction({ ...target, amountInr: 100 })],
      ['quick advance', () => load.quick.quickAdvanceDepositAction({ ...target, amountInr: 100 })],
      [
        'quick rent invoice',
        () =>
          load.quick.quickCreateRentInvoiceAction({
            ...target,
            billingMonth: '2026-12',
            amountInr: 100,
          }),
      ],
      [
        'express sale',
        () => load.quick.quickExpressSaleAction({ ...target, saleType: 'misc', amountInr: 100 }),
      ],
      ['deposit link', () => load.quick.requestRemainingDepositAction({ ...target, amountInr: 100 })],
      [
        'charge',
        () =>
          load.charges.createResidentChargeAction(
            idle,
            form({ ...target, amountInr: '100', title: 'x' }),
          ),
      ],
      [
        'custom charge',
        () =>
          load.custom.createCustomChargeAction(
            idle,
            form({ ...target, amountInr: '100', title: 'x' }),
          ),
      ],
      [
        'generate invoice',
        () => load.invoices.generateResidentInvoiceAction(idle, form({ ...target })),
      ],
      [
        'payment link claiming own PG',
        () =>
          load.paymentLink.generatePaymentLinkAction(
            form({
              residentId: b.customerId,
              bookingId: b.bookingId,
              pgId: pgAId,
              amountPaise: '10000',
            }),
          ),
      ],
    ] as Array<[string, () => Promise<unknown>]>) {
      await refused(label, run);
    }
    as('managerA');
    await refused('archive resident', () => load.resident.archiveResidentAction(b.customerId));
    assert.deepEqual(await rows(), before);
  });

  test('electricity and PlayStation actions check the room or membership', async () => {
    const before = await rows();
    as('accountantA');
    await refused('record reading', () =>
      load.pgElectricity.recordMonthlyMeterAction(
        pgAId,
        form({ roomId: b.roomId, units: '120', ratePerUnitInr: '10', meterImageUrl: 'x' }),
      ),
    );
    await refused('prepaid credit', () =>
      load.pgElectricity.addRoomElectricityPrepaidAction(
        pgAId,
        form({ roomId: b.roomId, amountInr: '100' }),
      ),
    );
    await refused('preview', () =>
      load.bills.previewPgElectricityRoomGenerationAction({
        roomId: b.roomId,
        billingMonth: '2026-12-01',
        previousReadingUnits: 110,
        currentReadingUnits: 120,
        ratePerUnitPaise: 1000,
      }),
    );
    await refused('generate bills', () =>
      load.bills.generateSelectedElectricityBillsAction({
        pgId: pgAId,
        billingMonth: '2026-12-01',
        rooms: [{ roomId: b.roomId, currentReadingUnits: 120 }],
      }),
    );
    await refused('new bill', () =>
      load.newBill.createElectricityBillAction(
        idle,
        form({
          roomId: b.roomId,
          billingMonth: '2026-12-01',
          previousReadingUnits: '110',
          currentReadingUnits: '120',
          ratePerUnitInr: '10',
        }),
      ),
    );
    const entry = {
      roomId: b.roomId,
      billingMonth: '2026-11-01',
      residentKey: `${b.customerId}|${b.bookingId}`,
      amountInr: 100,
    };
    await refused('historical contribution', () =>
      load.ledger.recordHistoricalElectricityContributionAction(entry),
    );
    await refused('manual credit', () =>
      load.ledger.recordManualElectricityCreditAction({ ...entry, source: 'cash' }),
    );
    await refused('duplicate repair', () =>
      load.duplicates.repairElectricityInvoiceDuplicateAction({
        groupKey: `${b.roomId}:2026-11-01:${b.customerId}`,
        keepInvoiceId: b.electricityInvoiceId,
      }),
    );
    for (const action of [
      load.playstation.adminActivateMembershipAction,
      load.playstation.adminDeactivateMembershipAction,
      load.playstation.adminCancelMembershipAction,
      load.playstation.adminExtendMembershipAction,
    ]) {
      await refused(action.name, () =>
        action(form({ membershipId: b.membershipId, extraDays: '5' })),
      );
    }
    assert.deepEqual(await rows(), before);
  });

  test('runs that touch every PG need access to every PG', async () => {
    as('accountantA');
    const month = form({ billingMonth: '2026-12-01' });
    for (const [label, run] of [
      ['generate bills', () => load.rent.generateRentBillsAction(idle, month)],
      ['generate invoices', () => load.rent.generateInvoicesAction(idle, month)],
      ['generate due', () => load.rent.generateDueInvoicesAction(idle, month)],
      ['cancel pending', () => load.rent.cancelPendingInvoicesAction(idle, month)],
      ['mark overdue', () => load.rent.markOverdueAction(idle, new FormData())],
      ['retry run', () => load.billing.retryBillingRunAction({ ok: false }, form({ runId: 'x' }))],
      ['paid-month duplicates', () => load.duplicates.repairPaidMonthElectricityDuplicatesAction()],
      ['health repair', () => load.health.runBrainIssueRepairAction('x')],
    ] as Array<[string, () => Promise<unknown>]>) {
      await refused(label, run, ALL_PGS);
    }
  });

  test('payment record and QR code routes need the right role and PG', async () => {
    const before = await rows();
    const patch = () =>
      load.paymentRecordRoute.PATCH(
        new Request('http://localhost', {
          method: 'PATCH',
          body: JSON.stringify({ status: 'approved' }),
        }) as never,
        ctx({ id: b.paymentRecordId }),
      );
    as('managerB'); // right PG, no payment right
    assert.equal((await patch()).status, 403);
    as('accountantA'); // payment right, wrong PG
    assert.equal((await patch()).status, 400);

    const post = () =>
      load.categoriesRoute.POST(
        new Request('http://localhost', {
          method: 'POST',
          body: JSON.stringify({ name: 'New QR', qrCodeImageUrl: 'https://example.test/q.png' }),
        }) as never,
        ctx({ id: b.pgId }),
      );
    as('accountantB'); // right PG, cannot change where residents pay
    assert.equal((await post()).status, 403);
    as('managerA'); // may change QR codes, wrong PG
    assert.equal((await post()).status, 400);
    assert.deepEqual(await rows(), before);
  });

  test('identity documents and statements stay inside the PG', async () => {
    const doc = () =>
      load.kycDocRoute.GET(
        new Request('http://localhost'),
        ctx({ submissionId: b.kycId, kind: 'selfie' }),
      );
    const pdf = () =>
      load.pdfRoute.GET(new Request('http://localhost'), ctx({ ref: b.financialInvoiceId }));
    const statement = () =>
      load.vacatingPdfRoute.GET(
        new Request('http://localhost'),
        ctx({ requestId: b.vacatingRequestId }),
      );

    for (const name of ['managerA', 'accountantB', 'receptionistA']) {
      as(name); // wrong PG, or no KYC right
      assert.equal((await doc()).status, 404, name);
    }
    as('managerB');
    assert.equal((await doc()).status, 200);

    as('accountantA');
    assert.equal((await pdf()).status, 403);
    assert.equal((await statement()).status, 403);
    as('accountantB');
    assert.notEqual((await pdf()).status, 403);
    assert.notEqual((await statement()).status, 403);

    as('managerA');
    const review = await load.kyc.approveKycAction(idle, form({ submissionId: b.kycId }));
    assert.match(JSON.stringify(review), DENIED);
    assert.equal((await rows()).kyc.status, 'pending');
  });

  test('all-property reports are Super Admin only', async () => {
    as('managerA');
    assert.equal((await load.investigationRoute.GET()).status, 403);
    assert.equal((await load.stayDateRoute.GET()).status, 403);
  });

  test('the deploy webhook refuses unsigned calls', async () => {
    const body = JSON.stringify({ type: 'ignored', payload: { deployment: { id: 'd' } } });
    const call = (headers: Record<string, string>) =>
      load.webhook.POST(
        new Request('http://localhost', { method: 'POST', body, headers }) as never,
      );
    const previous = process.env.VERCEL_WEBHOOK_SECRET;
    try {
      delete process.env.VERCEL_WEBHOOK_SECRET;
      assert.equal((await call({})).status, 401);
      process.env.VERCEL_WEBHOOK_SECRET = 'test-secret';
      assert.equal((await call({})).status, 401);
      assert.equal((await call({ 'x-vercel-signature': 'wrong' })).status, 401);
      const signature = createHmac('sha1', 'test-secret').update(body).digest('hex');
      assert.equal((await call({ 'x-vercel-signature': signature })).status, 200);
      assert.equal((await call({ authorization: 'Bearer test-secret' })).status, 200);
    } finally {
      if (previous === undefined) delete process.env.VERCEL_WEBHOOK_SECRET;
      else process.env.VERCEL_WEBHOOK_SECRET = previous;
    }
  });

  test('an admin of the right PG, and the Super Admin, are not blocked', async () => {
    as('accountantB');
    const balances = await load.payments.getBookingMoneyBalancesForReviewAction(b.bookingId);
    assert.doesNotMatch(JSON.stringify(balances), DENIED);
    assert.equal(
      (await load.settlements.probeCheckoutSettlementCompleteAction(b.settlementId)).complete,
      false,
    );
    const advance = await load.advance.recordAdvanceDepositAction({
      customerId: b.customerId,
      bookingId: b.bookingId,
      amountInr: 100,
    });
    assert.deepEqual(advance, { ok: true });

    as('superAdmin');
    await load.playstation.adminDeactivateMembershipAction(form({ membershipId: b.membershipId }));
    assert.equal((await rows()).membership.status, 'expired');
  });
});
