/** Pure rules for cross-room transfer meter evidence (no DB). */

export function isCrossRoomBedTransfer(fromRoomId: string, toRoomId: string): boolean {
  return fromRoomId !== toRoomId;
}

export type TransferMeterSubmissionInput = {
  isCrossRoom: boolean;
  readingUnits: number | null | undefined;
  meterImageUrl: string | null | undefined;
};

export function validateTransferMeterSubmission(
  input: TransferMeterSubmissionInput,
): { ok: true } | { ok: false; message: string } {
  if (!input.isCrossRoom) {
    return { ok: true };
  }
  if (input.readingUnits == null || !Number.isFinite(input.readingUnits)) {
    return { ok: false, message: 'Old room meter reading is required before changing rooms.' };
  }
  if (input.readingUnits < 0) {
    return { ok: false, message: 'Meter reading cannot be negative.' };
  }
  const photo = input.meterImageUrl?.trim();
  if (!photo) {
    return { ok: false, message: 'Meter photo is required before changing rooms.' };
  }
  return { ok: true };
}

export function validateTransferReadingAgainstBaseline(input: {
  readingUnits: number;
  baselineUnits: number;
}): { ok: true } | { ok: false; message: string } {
  if (!Number.isFinite(input.readingUnits) || input.readingUnits < 0) {
    return { ok: false, message: 'Meter reading cannot be negative.' };
  }
  if (input.readingUnits < input.baselineUnits) {
    return {
      ok: false,
      message: `Meter reading must be at least ${input.baselineUnits} (last finalized room reading).`,
    };
  }
  return { ok: true };
}

export const ROOM_TRANSFER_METER_NOTE_PREFIX = 'room_transfer:';

export function buildRoomTransferMeterLogNote(requestId: string): string {
  return `${ROOM_TRANSFER_METER_NOTE_PREFIX}${requestId}`;
}

export function adminMeterLogImageUrl(meterLogId: string): string {
  return `/api/admin/meter-log/${meterLogId}/image`;
}

/** Only images we stored ourselves — the admin proxy serves whatever type a data URL declares. */
export function isAllowedMeterPhotoRef(value: string): boolean {
  const v = value.trim();
  if (/^data:image\/(jpeg|png|webp);base64,/.test(v)) return true;
  return /^https:\/\/[a-z0-9-]+\.private\.blob\.vercel-storage\.com\//i.test(v);
}

export function validateStaffTransferReadings(input: {
  todayIst: string;
  scheduledTransferDate: string;
  closingUnits: number;
  closingBaselineUnits: number;
  openingUnits: number;
  openingBaselineUnits: number;
  hasClosingPhoto: boolean;
}): { ok: true } | { ok: false; message: string } {
  if (input.todayIst < input.scheduledTransferDate) {
    return {
      ok: false,
      message: `Readings are recorded on the transfer date (${input.scheduledTransferDate}) — it has not arrived yet.`,
    };
  }
  for (const [label, units, baseline] of [
    ['Old room closing', input.closingUnits, input.closingBaselineUnits],
    ['New room opening', input.openingUnits, input.openingBaselineUnits],
  ] as const) {
    if (!Number.isFinite(units) || units < 0 || units >= 100_000_000) {
      return { ok: false, message: `${label} reading is not a valid number.` };
    }
    if (units < baseline) {
      return {
        ok: false,
        message: `${label} reading must be at least ${baseline} (last finalized room reading).`,
      };
    }
  }
  if (!input.hasClosingPhoto) {
    return { ok: false, message: 'A photo of the old room meter is required.' };
  }
  return { ok: true };
}
