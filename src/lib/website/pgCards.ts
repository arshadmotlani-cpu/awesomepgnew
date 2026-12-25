import type { CustomerPgListRow } from '@/src/db/queries/customer';
import type { PgCardData } from '@/src/components/customer/PgCard';

export function toPgCardData(pg: CustomerPgListRow): PgCardData {
  return {
    id: pg.id,
    slug: pg.slug,
    name: pg.name,
    city: pg.city,
    state: pg.state,
    pincode: pg.pincode,
    genderPolicy: pg.genderPolicy,
    amenities: pg.amenities,
    description: pg.description,
    heroImage: pg.heroImage,
    totalBeds: pg.totalBeds,
    availableBeds: pg.availableBeds,
    occupiedBeds: pg.occupiedBeds,
    reservedBeds: pg.reservedBeds,
    maintenanceBeds: pg.maintenanceBeds,
    futureOpenings: pg.futureOpenings,
    startingFromPaise: pg.startingFromPaise,
    hasPaymentEnabled: pg.hasPaymentEnabled,
  };
}
