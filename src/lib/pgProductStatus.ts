export type PgProductAudience = 'Customer' | 'Owner' | 'Admin';
export type PgProductStatus = 'Live' | 'Partial' | 'In progress' | 'Planned';

export type PgProductModule = {
  name: string;
  audience: PgProductAudience;
  status: PgProductStatus;
  summary: string;
  next: string;
};

export const PG_PRODUCT_STATUS: PgProductModule[] = [
  {
    name: 'Find and book a PG bed',
    audience: 'Customer',
    status: 'Live',
    summary: 'Browse properties, review availability, reserve a bed, and complete booking payment.',
    next: 'Keep simplifying the booking journey and property comparison.',
  },
  {
    name: 'Resident stay portal',
    audience: 'Customer',
    status: 'Live',
    summary: 'Residents can view their stay, bills, payments, requests, and move-out journey.',
    next: 'Add clearer electricity history and final-settlement visibility.',
  },
  {
    name: 'Resident notices',
    audience: 'Customer',
    status: 'Planned',
    summary: 'A single place for PG-wide announcements and resident updates.',
    next: 'Build announcements with read status and optional email delivery.',
  },
  {
    name: 'Owner command centre',
    audience: 'Owner',
    status: 'Partial',
    summary: 'A focused property view for occupancy, income, collections, residents, and bed availability.',
    next: 'PG Overview covers part of this today. Build the separate scoped Owner Hub.',
  },
  {
    name: 'Owner income and expenses',
    audience: 'Owner',
    status: 'Planned',
    summary: 'Property-level income, operating expenses, profit, and collection health.',
    next: 'Add the PG operating-expense ledger and owner financial summary.',
  },
  {
    name: 'Electricity and settlement controls',
    audience: 'Owner',
    status: 'Partial',
    summary: 'Room electricity and checkout settlement tools already exist for operations.',
    next: 'Add meter mapping, reading capture, transfer splits, and final-settlement automation.',
  },
  {
    name: 'Property operations',
    audience: 'Admin',
    status: 'Live',
    summary: 'Manage PGs, rooms, beds, residents, KYC, bookings, transfers, and move-outs.',
    next: 'Make the daily workflow smaller and easier for property staff.',
  },
  {
    name: 'Rent, invoices, and collections',
    audience: 'Admin',
    status: 'Live',
    summary: 'Rent invoices, payment review, collection queues, deposits, refunds, and billing controls.',
    next: 'Keep the existing billing engine as the single source of truth.',
  },
  {
    name: 'Room identity and meter registry',
    audience: 'Admin',
    status: 'Planned',
    summary: 'Map on-site room labels and physical meters to the system room record.',
    next: 'Support renamed rooms, meter IDs, photo evidence, and reading history.',
  },
  {
    name: 'Shared electricity allocation',
    audience: 'Admin',
    status: 'In progress',
    summary: 'Electricity invoices exist; complex shared-room and transfer allocation needs a guided workflow.',
    next: 'Allocate by verified occupancy dates, room changes, and checkout readings.',
  },
];

export const PG_PRODUCT_STATUS_ORDER: PgProductAudience[] = ['Customer', 'Owner', 'Admin'];

export function modulesForAudience(audience: PgProductAudience): PgProductModule[] {
  return PG_PRODUCT_STATUS.filter((module) => module.audience === audience);
}
