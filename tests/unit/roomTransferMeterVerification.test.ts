/**
 * Owner decision (23 Dec 2026): staff record and verify the old-room closing reading
 * on the day of the move; residents may submit; closing and opening are both kept.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import {
  isAllowedMeterPhotoRef,
  validateStaffTransferReadings,
} from '@/src/lib/roomTransfer/roomChangeTransferMeterEvidencePure';

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

const base = {
  todayIst: '2026-12-23',
  scheduledTransferDate: '2026-12-23',
  closingUnits: 500,
  closingBaselineUnits: 450,
  openingUnits: 900,
  openingBaselineUnits: 900,
  hasClosingPhoto: true,
};

describe('staff verification rules', () => {
  test('accepts readings on or after the transfer date', () => {
    assert.equal(validateStaffTransferReadings(base).ok, true);
    assert.equal(validateStaffTransferReadings({ ...base, todayIst: '2026-12-24' }).ok, true);
  });

  test('rejects readings before the transfer date', () => {
    assert.equal(validateStaffTransferReadings({ ...base, todayIst: '2026-12-22' }).ok, false);
  });

  test('rejects readings below either room baseline, missing values and a missing photo', () => {
    for (const bad of [
      { closingUnits: 449 },
      { openingUnits: 899 },
      { openingUnits: Number.NaN },
      { closingUnits: 1e9 },
      { hasClosingPhoto: false },
    ]) {
      assert.equal(validateStaffTransferReadings({ ...base, ...bad }).ok, false, JSON.stringify(bad));
    }
  });

  test('only stored images are accepted as meter photos', () => {
    assert.ok(isAllowedMeterPhotoRef('data:image/jpeg;base64,AAAA'));
    assert.ok(isAllowedMeterPhotoRef('https://abc.private.blob.vercel-storage.com/a.jpg'));
    for (const bad of [
      'data:text/html;base64,AAAA',
      'data:image/svg+xml;base64,AAAA',
      'https://evil.example/a.jpg',
      'https://evil.example/?x=.private.blob.vercel-storage.com/',
      'javascript:alert(1)',
    ]) {
      assert.equal(isAllowedMeterPhotoRef(bad), false, bad);
    }
  });
});

describe('wiring', () => {
  test('a resident submission neither moves them nor writes a billing meter log', () => {
    const src = read('src/lib/roomTransfer/roomChangeTransferMeterEvidence.ts');
    const submit = src.slice(
      src.indexOf('export async function submitRoomChangeTransferMeterEvidence'),
      src.indexOf('export type RoomTransferMeterEvidencePreview'),
    );
    assert.doesNotMatch(submit, /meterLogs|transferMeterLogId: |tryComplete/);
    assert.match(submit, /insert\(roomTransferMeterReadings\)/);
  });

  test('completion and the tenancy move both require staff verification', () => {
    assert.match(read('src/services/roomTransferLifecycle.ts'), /awaiting_meter_verification/);
    assert.match(read('src/services/roomTransferTenancy.ts'), /Staff must verify the old-room meter reading/);
  });

  test('new-room opening is stored outside meter_logs, with audit', () => {
    const src = read('src/services/roomTransferMeterVerification.ts');
    assert.equal(src.match(/insert\(meterLogs\)/g)?.length, 1);
    assert.match(src, /readingKind: 'new_room_opening'/);
    assert.match(src, /action: 'transfer_meter_verified'/);
    assert.match(src, /actualTransferDate: today/);
  });

  test('staff action checks permission and both properties', () => {
    const service = read('src/services/roomTransferMeterVerification.ts');
    assert.match(service, /adminHasPermission\(session\.role, 'bookings:write'\)/);
    assert.match(service, /adminCanAccessPg\(scope, fromPgId\) && adminCanAccessPg\(scope, toPgId\)/);
    assert.match(read('app/(admin)/admin/room-transfers/actions.ts'), /canVerifyRoomTransfers\(session\)/);
  });

  test('migration only adds a table', () => {
    const sql = read('src/db/migrations/0157_room_transfer_meter_readings.sql')
      .split('\n')
      .filter((line) => !line.startsWith('--'))
      .join('\n');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS room_transfer_meter_readings/);
    assert.doesNotMatch(sql, /ALTER TABLE|DROP |DELETE FROM|TRUNCATE|UPDATE /);
    assert.match(read('src/db/migrations/meta/_journal.json'), /0157_room_transfer_meter_readings/);
  });
});
