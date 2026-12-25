/**
 * Synthetic Awesome PG staging seed.
 * Refuses production. Does not copy production resident data.
 *
 *   PG_STAGING_SEED=1 npx tsx scripts/seed-pg-staging.ts
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { loadPgStagingEnv } from './load-pg-staging-env';
import { assertPgStagingDatabaseIsolated } from '@/src/lib/db/pgStagingSafety';
import { hashPassword } from '@/src/lib/auth/crypto';
import { uploadPrivate, isBlobPrivateConfigured } from '@/src/lib/storage/blob';

loadPgStagingEnv();
process.env.PG_STAGING_SEED = '1';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for staging seed`);
  return value;
}

/** When unset, accounts rely on staging demo one-click sign-in only. */
function stagingPasswordEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (value) return value;
  return randomBytes(32).toString('hex');
}

async function storeImage(pathname: string): Promise<string> {
  if (!isBlobPrivateConfigured()) {
    throw new Error('BLOB_READ_WRITE_TOKEN is required so staging documents stay off production storage.');
  }
  const uploaded = await uploadPrivate(pathname, PNG, 'image/png');
  return uploaded.url;
}

async function main() {
  assertPgStagingDatabaseIsolated();

  const { db, closeDb } = await import('@/src/db/client');
  const schema = await import('@/src/db/schema');

  const ownerEmail = required('STAGING_OWNER_EMAIL');
  const managerEmail = required('STAGING_MANAGER_EMAIL');
  const staffEmail = required('STAGING_STAFF_EMAIL');
  const residentEmail = required('STAGING_RESIDENT_EMAIL');
  const residentBEmail = required('STAGING_RESIDENT_B_EMAIL');

  const [existing] = await db
    .select({ id: schema.pgs.id })
    .from(schema.pgs)
    .where(eq(schema.pgs.slug, 'staging-pg-a'))
    .limit(1);
  if (existing) {
    console.log('Staging seed already present. Refreshing account passwords only.');
    await refreshPasswords(db, schema);
    await db
      .update(schema.customers)
      .set({ isTest: false })
      .where(eq(schema.customers.email, residentEmail));
    await db
      .update(schema.customers)
      .set({ isTest: false })
      .where(eq(schema.customers.email, residentBEmail));
    await db.update(schema.bookings).set({ isTest: false }).where(eq(schema.bookings.isTest, true));
    await closeDb();
    return;
  }

  async function upsertAdmin(input: {
    fullName: string;
    email: string;
    password: string;
    role: 'super_admin' | 'pg_manager' | 'receptionist';
    pgScope: string[];
  }) {
    const [row] = await db
      .insert(schema.adminUsers)
      .values({
        fullName: input.fullName,
        email: input.email,
        passwordHash: hashPassword(input.password),
        role: input.role,
        pgScope: input.pgScope,
        isActive: true,
        mustChangePassword: false,
      })
      .returning();
    return row;
  }

  async function createPg(name: string, slug: string, displayOrder: number) {
    const [pg] = await db
      .insert(schema.pgs)
      .values({
        name,
        publicDisplayName: name,
        displayOrder,
        slug,
        addressLine1: `${displayOrder} Staging Street`,
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380015',
        genderPolicy: 'coed',
        description: 'Synthetic staging property. Not a real PG.',
        contactPhone: '9000000000',
        contactEmail: `${slug}@staging.awesomepg.test`,
        hasPaymentEnabled: true,
        isActive: true,
      })
      .returning();
    const [floor] = await db
      .insert(schema.floors)
      .values({ pgId: pg.id, floorNumber: 1, label: 'First' })
      .returning();
    const [roomType] = await db
      .insert(schema.roomTypes)
      .values({
        pgId: pg.id,
        name: 'Double Sharing',
        defaultCapacity: 2,
        hasAc: true,
        hasAttachedBath: true,
      })
      .returning();
    const rooms = [];
    for (const roomNumber of ['101', '102']) {
      const [room] = await db
        .insert(schema.rooms)
        .values({ floorId: floor.id, roomTypeId: roomType.id, roomNumber })
        .returning();
      const beds = [];
      for (const bedCode of ['A', 'B']) {
        const [bed] = await db
          .insert(schema.beds)
          .values({ roomId: room.id, bedCode, status: 'available' })
          .returning();
        await db.insert(schema.bedPrices).values({
          bedId: bed.id,
          dailyRatePaise: 80_000,
          weeklyRatePaise: 4_50_000,
          monthlyRatePaise: 12_00_000,
          securityDepositPaise: 12_00_000,
          monthlySecurityDepositPaise: 12_00_000,
          effectiveFrom: '2026-01-01',
        });
        beds.push(bed);
      }
      rooms.push({ room, beds });
    }
    return { pg, rooms };
  }

  const pgA = await createPg('Staging PG A', 'staging-pg-a', 1);
  const pgB = await createPg('Staging PG B', 'staging-pg-b', 2);

  const owner = await upsertAdmin({
    fullName: 'Staging Owner',
    email: ownerEmail,
    password: stagingPasswordEnv('STAGING_OWNER_PASSWORD'),
    role: 'super_admin',
    pgScope: [],
  });
  await upsertAdmin({
    fullName: 'Staging Manager A',
    email: managerEmail,
    password: stagingPasswordEnv('STAGING_MANAGER_PASSWORD'),
    role: 'pg_manager',
    pgScope: [pgA.pg.id],
  });
  await upsertAdmin({
    fullName: 'Staging Staff A',
    email: staffEmail,
    password: stagingPasswordEnv('STAGING_STAFF_PASSWORD'),
    role: 'receptionist',
    pgScope: [pgA.pg.id],
  });

  async function createResident(
    fullName: string,
    email: string,
    phone: string,
    password: string,
    kycStatus: 'approved' | 'pending' = 'approved',
  ) {
    const [customer] = await db
      .insert(schema.customers)
      .values({
        fullName,
        email,
        phone,
        gender: 'male',
        kycStatus,
        authProvider: 'email',
        passwordHash: hashPassword(password),
        mustSetPassword: false,
        residencyStatus: 'active',
        isTest: false,
      })
      .returning();
    return customer;
  }

  const residentA = await createResident(
    'Staging Resident A',
    residentEmail,
    '9000000001',
    stagingPasswordEnv('STAGING_RESIDENT_PASSWORD'),
  );
  const residentB = await createResident(
    'Staging Resident B',
    residentBEmail,
    '9000000002',
    stagingPasswordEnv('STAGING_RESIDENT_B_PASSWORD'),
    'pending',
  );

  async function occupy(opts: {
    customerId: string;
    bookingCode: string;
    bedId: string;
    pgId: string;
    rentPaise: number;
  }) {
    const [booking] = await db
      .insert(schema.bookings)
      .values({
        bookingCode: opts.bookingCode,
        customerId: opts.customerId,
        status: 'confirmed',
        durationMode: 'open_ended',
        stayType: 'monthly_stay',
        billingAnchorDate: '2026-12-01',
        subtotalPaise: opts.rentPaise,
        totalPaise: opts.rentPaise + 12_00_000,
        depositPaise: 12_00_000,
        depositDuePaise: 0,
        depositCollectionStatus: 'full',
        createdVia: 'admin',
        createdByAdminId: owner.id,
        isTest: false,
        rentReceivedPaise: opts.rentPaise,
        adminDuesStatus: 'cleared',
      })
      .returning();
    await db.insert(schema.bedReservations).values({
      bookingId: booking.id,
      bedId: opts.bedId,
      stayRange: sql`'[2026-12-01,)'::daterange`,
      kind: 'primary',
      status: 'active',
    });
    const [payment] = await db
      .insert(schema.payments)
      .values({
        bookingId: booking.id,
        purpose: 'booking',
        provider: 'mock',
        providerPaymentId: `stg_${opts.bookingCode}`,
        amountPaise: opts.rentPaise + 12_00_000,
        status: 'succeeded',
        paidAt: new Date('2026-12-01T00:00:00Z'),
      })
      .returning();
    await db.insert(schema.depositLedger).values({
      bookingId: booking.id,
      customerId: opts.customerId,
      entryKind: 'collected',
      amountPaise: 12_00_000,
      reason: 'Synthetic staging deposit',
      relatedPaymentId: payment.id,
      createdByAdminId: owner.id,
    });
    const proofUrl = await storeImage(`staging/rent-proof/${opts.bookingCode}.png`);
    await db.insert(schema.rentInvoices).values({
      invoiceNumber: `STG-${opts.bookingCode}`,
      bookingId: booking.id,
      customerId: opts.customerId,
      bedId: opts.bedId,
      pgId: opts.pgId,
      billingMonth: '2026-12-01',
      dueDate: '2026-12-05',
      rentPaise: opts.rentPaise,
      lateFeeBasePaise: opts.rentPaise,
      status: 'pending',
      paymentProofUrl: proofUrl,
      paymentProofTransactionRef: `STGTXN${opts.bookingCode.slice(-4)}`,
    });
    return booking;
  }

  const bookingA = await occupy({
    customerId: residentA.id,
    bookingCode: 'STG-2026-0001',
    bedId: pgA.rooms[0].beds[0].id,
    pgId: pgA.pg.id,
    rentPaise: 12_00_000,
  });
  const bookingB = await occupy({
    customerId: residentB.id,
    bookingCode: 'STG-2026-0002',
    bedId: pgB.rooms[0].beds[0].id,
    pgId: pgB.pg.id,
    rentPaise: 11_00_000,
  });

  const meterUrl = await storeImage('staging/meter/pg-a-101.png');
  const [startLog] = await db
    .insert(schema.meterLogs)
    .values({
      pgId: pgA.pg.id,
      roomId: pgA.rooms[0].room.id,
      bookingId: bookingA.id,
      readingType: 'monthly',
      meterImageUrl: meterUrl,
      units: '100.00',
      recordedBy: 'admin',
      recordedById: owner.id,
      recordedAt: '2026-11-01',
      notes: 'Synthetic opening reading',
    })
    .returning();
  const [endLog] = await db
    .insert(schema.meterLogs)
    .values({
      pgId: pgA.pg.id,
      roomId: pgA.rooms[0].room.id,
      bookingId: bookingA.id,
      readingType: 'monthly',
      meterImageUrl: meterUrl,
      units: '140.00',
      recordedBy: 'admin',
      recordedById: owner.id,
      recordedAt: '2026-12-01',
      notes: 'Synthetic closing reading',
    })
    .returning();
  const [bill] = await db
    .insert(schema.electricityBills)
    .values({
      pgId: pgA.pg.id,
      roomId: pgA.rooms[0].room.id,
      billingMonth: '2026-12-01',
      periodStartDate: '2026-11-01',
      periodEndDate: '2026-12-01',
      previousReadingUnits: '100.00',
      currentReadingUnits: '140.00',
      unitsConsumed: '40.00',
      ratePerUnitPaise: 1_000,
      totalPaise: 40_000,
      monthlyOccupantCount: 1,
      perResidentPaise: 40_000,
      createdByAdminId: owner.id,
      meterImageUrl: meterUrl,
      startMeterLogId: startLog.id,
      endMeterLogId: endLog.id,
      notes: 'Synthetic staging electricity bill',
    })
    .returning();
  await db.insert(schema.electricityInvoices).values({
    invoiceNumber: 'STG-ELEC-0001',
    electricityBillId: bill.id,
    roomId: pgA.rooms[0].room.id,
    bookingId: bookingA.id,
    customerId: residentA.id,
    bedId: pgA.rooms[0].beds[0].id,
    billingMonth: '2026-12-01',
    dueDate: '2026-12-08',
    amountPaise: 40_000,
    status: 'pending',
  });

  await db.insert(schema.roomChangeRequests).values({
    bookingId: bookingA.id,
    customerId: residentA.id,
    fromBedId: pgA.rooms[0].beds[0].id,
    toBedId: pgA.rooms[1].beds[1].id,
    requestedShiftDate: '2026-12-28',
    quoteSnapshot: { synthetic: true, note: 'Staging room transfer' },
    transferMode: 'scheduled',
    status: 'submitted',
  });

  const submissionId = randomUUID();
  const front = await storeImage(`kyc/${residentA.id}/${submissionId}/aadhaar_front.png`);
  const back = await storeImage(`kyc/${residentA.id}/${submissionId}/aadhaar_back.png`);
  const selfie = await storeImage(`kyc/${residentA.id}/${submissionId}/selfie.png`);
  await db.insert(schema.kycSubmissions).values({
    id: submissionId,
    customerId: residentA.id,
    bookingId: bookingA.id,
    aadhaarFrontPath: front,
    aadhaarFrontMime: 'image/png',
    aadhaarBackPath: back,
    aadhaarBackMime: 'image/png',
    selfiePath: selfie,
    selfieMime: 'image/png',
    status: 'approved',
  });

  const submissionB = randomUUID();
  const frontB = await storeImage(`kyc/${residentB.id}/${submissionB}/aadhaar_front.png`);
  const backB = await storeImage(`kyc/${residentB.id}/${submissionB}/aadhaar_back.png`);
  const selfieB = await storeImage(`kyc/${residentB.id}/${submissionB}/selfie.png`);
  await db.insert(schema.kycSubmissions).values({
    id: submissionB,
    customerId: residentB.id,
    bookingId: bookingB.id,
    aadhaarFrontPath: frontB,
    aadhaarFrontMime: 'image/png',
    aadhaarBackPath: backB,
    aadhaarBackMime: 'image/png',
    selfiePath: selfieB,
    selfieMime: 'image/png',
    status: 'pending',
  });

  console.log('Synthetic staging seed complete');
  console.log('  properties: staging-pg-a, staging-pg-b');
  console.log('  occupied beds: 2; vacant beds: 6');
  await closeDb();
}

async function refreshPasswords(
  db: typeof import('@/src/db/client').db,
  schema: typeof import('@/src/db/schema'),
) {
  const pairs: Array<[string, string | undefined, 'admin' | 'customer']> = [
    [required('STAGING_OWNER_EMAIL'), process.env.STAGING_OWNER_PASSWORD?.trim(), 'admin'],
    [required('STAGING_MANAGER_EMAIL'), process.env.STAGING_MANAGER_PASSWORD?.trim(), 'admin'],
    [required('STAGING_STAFF_EMAIL'), process.env.STAGING_STAFF_PASSWORD?.trim(), 'admin'],
    [required('STAGING_RESIDENT_EMAIL'), process.env.STAGING_RESIDENT_PASSWORD?.trim(), 'customer'],
    [required('STAGING_RESIDENT_B_EMAIL'), process.env.STAGING_RESIDENT_B_PASSWORD?.trim(), 'customer'],
  ];
  for (const [email, password, kind] of pairs) {
    const effectivePassword = password || randomBytes(32).toString('hex');
    if (kind === 'admin') {
      await db
        .update(schema.adminUsers)
        .set({
          passwordHash: hashPassword(effectivePassword),
          mustChangePassword: false,
          isActive: true,
        })
        .where(eq(schema.adminUsers.email, email));
    } else {
      await db
        .update(schema.customers)
        .set({ passwordHash: hashPassword(effectivePassword), mustSetPassword: false })
        .where(eq(schema.customers.email, email));
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
